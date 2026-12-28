import { useState } from 'react';
import { inviteContact, saidNo } from '../lib/contacts.js';
import { money } from '../lib/format.js';
import { payersOf } from '../lib/money.js';
import { MAX_PEOPLE, listNames, tidy } from '../lib/names.js';
import { isDemo, newId } from '../lib/store.js';
import { samePerson } from '../lib/samePerson.js';
import { shareOut } from '../lib/shareOut.js';
import { splitUnit, unitList } from '../lib/units.js';
import { Dialog, Field, Key, useApp } from './ui.jsx';
import ContactsDialog from './ContactsDialog.jsx';
import DeleteKey from './DeleteKey.jsx';
import { GoogleMark } from './GoogleMark.jsx';
import InviteLink from './InviteLink.jsx';
import Together, { unitNames } from './Together.jsx';
import { useContacts } from './useContacts.js';

export default function PeopleDialog({ group, me, name, bal, entries, together, net, onClose }) {
  const { store, user, say, fail } = useApp();
  const { contacts, docs } = useContacts();
  const [listing, setListing] = useState(false);
  const [editing, setEditing] = useState(null);
  const [sharing, setSharing] = useState(null);
  const used = new Set(entries.flatMap((e) => [...Object.keys(payersOf(e)), ...Object.keys(e.splits)]));
  const everyone = Object.entries(group.members);
  const active = everyone.filter(([, m]) => !m.removed);
  const removed = everyone.filter(([, m]) => m.removed);
  // Nobody can join a demo group, so there it stays one list.
  const lists = isDemo ? [['People', active]] : [
    ['Joined', active.filter(([, m]) => m.uid)],
    ['Not joined yet', active.filter(([, m]) => !m.uid)],
  ];
  const link = `${location.href.split('#')[0]}#/join/${group.id}`;
  // Letting people in and out is up to whoever made the group. Names nobody has claimed are open to all.
  const owner = group.createdBy === user.uid;

  const others = contacts.filter((c) => !c.groups.some((g) => g.id === group.id)
    && !removed.some(([, m]) => (c.uid && m.removed === c.uid) || tidy(m.name) === tidy(c.name)));

  const invite = (contact, mid) => inviteContact(store, user, contact, [{ id: group.id, name: group.name, mid }]).saved.catch(fail);
  const add = (contact) => {
    const mid = newId();
    store.setMember(group.id, mid, { name: contact.name, uid: null, at: Date.now() }, { kind: 'person-added', name: contact.name }).catch(fail);
    if (contact.uid || contact.id) invite(contact, mid);
  };
  const restore = (id, m) => {
    store.restoreMember(group.id, id, m).catch(fail);
    // Joining again needs a new invite: in the app for a connected contact, by link for anyone else.
    const contact = contacts.find((c) => c.linked && (m.removed === true ? tidy(c.name) === tidy(m.name) : c.uid === m.removed));
    if (contact) invite(contact, id);
    else if (m.removed !== true) say(`${m.name} is back on the list. Send them the invite link to join again.`);
  };
  const refused = (id) => saidNo(docs ?? [], user.uid, group.id, id);
  const askAgain = (id, m) => {
    const contact = contacts.find((c) => c.places[group.id] === id);
    if (contact) invite(contact, id);
    say(`${m.name} has a new invite.`);
    setEditing(null);
  };
  const rename = (id, m, to) => {
    if (to !== m.name) {
      store.setMember(group.id, id, { ...m, name: to }, { kind: 'person-renamed', name: to, was: m.name }).catch(fail);
    }
    setEditing(null);
  };
  const remove = (id, m) => {
    // Someone on an expense keeps their name in the group, or the sums would stop adding up.
    const gone = m.uid || used.has(id) ? store.removeMember(group.id, id, m)
      : store.setMember(group.id, id, null, { kind: 'removed', name: m.name });
    gone.catch(fail);
    for (const d of docs ?? []) {
      if (d.groups[group.id]?.mid === id) store.updateContact(d.id, { [`groups.${group.id}`]: null }).catch(fail);
    }
    setEditing(null);
  };

  // The old name's expenses move across first: it is only taken out once nothing names it.
  const join = async (from, m, to) => {
    try {
      await Promise.all(samePerson(entries, from, to).map(([was, after]) => {
        if (!after) return store.deleteEntry(group.id, was);
        const { id, ...entry } = after;
        return store.editEntry(group.id, was, entry);
      }));
      await store.setMember(group.id, from, null, { kind: 'removed', name: m.name });
      for (const d of docs ?? []) {
        if (d.groups[group.id]?.mid === from) store.updateContact(d.id, { [`groups.${group.id}`]: null }).catch(fail);
      }
      say(`${m.name} and ${group.members[to].name} are now one.`);
      setEditing(null);
    } catch (err) {
      fail(err);
    }
  };

  const share = async (id, m, changes) => {
    try {
      await Promise.all(changes.map(([was, after]) => {
        const { id: _, ...entry } = after;
        return store.editEntry(group.id, was, entry);
      }));
      say(`${m.name}'s part is now shared among the others.`);
      setSharing(null);
    } catch (err) {
      fail(err);
    }
  };

  const units = unitList(together);
  const stands = (v) => <b>{v > 0 ? 'gets ' : v < 0 ? 'owes ' : ''}{v ? money(Math.abs(v), group.currency) : 'settled'}</b>;
  const separate = (unit) => {
    const next = splitUnit(group.units, unit);
    store.setUnits(group.id, next, unitNames(group, next)).catch(fail);
  };

  // Someone counted as one with others has no balance of their own: the total is on the line above them.
  const row = ([id, m]) => (
    <li key={id}>
      <div>
        <span>{name(id)}{!together[id] ? stands(bal[id]) : !isDemo && !m.uid && <b>not joined yet</b>}</span>
        {(owner || id === me || !m.uid) && (
          <Key small aria-label={`Edit ${name(id)}`} aria-expanded={editing === id}
            onClick={() => setEditing(editing === id ? null : id)}>Edit</Key>
        )}
      </div>
      {!m.uid && refused(id) && <p className="hint note">Said no to the invite.</p>}
      {editing === id && (
        <EditPerson member={m} onSave={(to) => rename(id, m, to)}
          onAskAgain={!m.uid && refused(id) ? () => askAgain(id, m) : null}
          onRemove={id === me ? null : () => remove(id, m)}
          others={m.uid || id === me ? [] : active.filter(([other]) => other !== id).map(([other]) => [other, name(other)])}
          onJoin={(to) => join(id, m, to)} />
      )}
    </li>
  );

  return (
    <>
      <Dialog title="People" onClose={onClose}>
        {units.map((unit) => (
          <section key={unit[0]} className="as-one" aria-label={listNames(unit.map(name))}>
            <h3 className="list-head">{listNames(unit.map(name))}</h3>
            <p className="as-one-sum">
              <span>Counted as one: {stands(net[unit[0]])}</span>
              <Key small aria-label={`Separate ${listNames(unit.map(name))}`} onClick={() => separate(unit)}>Separate</Key>
            </p>
            <ul className="shares">{unit.map((id) => row([id, group.members[id]]))}</ul>
          </section>
        ))}
        {lists.map(([heading, members]) => {
          const own = members.filter(([id]) => !together[id]);
          return own.length > 0 && (
            <section key={heading} aria-label={heading}>
              {!isDemo && <h3 className="list-head">{heading} <small>{own.length}</small></h3>}
              <ul className="shares">{own.map(row)}</ul>
            </section>
          );
        })}
        {removed.length > 0 && (
          <section aria-label="Left or removed">
            <h3 className="list-head">Left or removed <small>{removed.length}</small></h3>
            <ul className="shares">
              {removed.map(([id, m]) => {
                const { changes, extra } = shareOut(entries, id, active.map(([other]) => other));
                const may = (owner || m.removed === true) && changes.length > 0;
                return (
                <li key={id}>
                  <div>
                    <span>{m.name}{stands(bal[id])}</span>
                    {(owner || m.removed === true) && (
                      <Key small aria-label={m.left ? `Let ${m.name} back in` : `Undo removing ${m.name}`}
                        onClick={() => restore(id, m)}>{m.left ? 'Let back in' : 'Undo'}</Key>
                    )}
                  </div>
                  {may && (
                    <Key wide aria-expanded={sharing === id} onClick={() => setSharing(sharing === id ? null : id)}>Share {m.name}'s part among the others</Key>
                  )}
                  {may && sharing === id && (
                    <>
                      <p className="panel-text">
                        {m.name} comes off {changes.length} expense{changes.length === 1 ? '' : 's'}. Shares go up by:{' '}
                        {Object.entries(extra).map(([other, v]) => `${name(other)} ${money(v, group.currency)}`).join(', ')}.
                      </p>
                      <p className="hint note">What {m.name} paid, and payments made, stay. This can't be undone in one step.</p>
                      <DeleteKey label={`Share it now`} confirm="Press again to share it" busyText="Sharing…" onDelete={() => share(id, m, changes)} />
                    </>
                  )}
                </li>
                );
              })}
            </ul>
          </section>
        )}
        {active.length > 1 && <Together group={group} name={name} together={together} ids={active.map(([id]) => id)} />}
        <section aria-label="Add from contacts">
          <h3 className="list-head">Add from contacts</h3>
          {everyone.length >= MAX_PEOPLE ? (
            <p className="hint note">This group is full. It can hold {MAX_PEOPLE} people, and anyone who left or was removed keeps their place.</p>
          ) : (
            <>
              {others.length > 0 && (
                <div className="chips">
                  {others.map((c) => <Key small key={c.key} aria-label={`Add ${c.name}`} onClick={() => add(c)}>+ {c.name}{!isDemo && <GoogleMark on={!!c.uid} />}</Key>)}
                </div>
              )}
              {contacts.length > 0 && others.length === 0 && <p className="hint note">Everyone on your contact list is already here.</p>}
              <Key wide onClick={() => setListing(true)}>Add a new contact</Key>
            </>
          )}
        </section>
        {isDemo ? (
          <p className="panel-text">Invite links work once Firebase is connected.</p>
        ) : (
          <InviteLink link={link} message={`Join "${group.name}" on EvenUp to see our shared expenses:`}
            copied="Invite link copied. Send it only to people you want in this group.">
            Anyone with this link can join, and can see the group's name and who is in it.
          </InviteLink>
        )}
      </Dialog>
      {listing && <ContactsDialog contacts={contacts} onClose={() => setListing(false)} />}
    </>
  );
}

function EditPerson({ member, onSave, onAskAgain, onRemove, others, onJoin }) {
  const [text, setText] = useState(member.name);
  const [same, setSame] = useState('');
  const other = others.find(([id]) => id === same);
  return (
    <form className="row-form" onSubmit={(e) => { e.preventDefault(); onSave(text.trim()); }}>
      <div className="inline">
        <Field label="Name in this group">
          <input value={text} onChange={(e) => setText(e.target.value)} maxLength={40} required pattern=".*\S.*" autoFocus />
        </Field>
        <Key type="submit">Save</Key>
      </div>
      {onAskAgain && <Key wide onClick={onAskAgain}>Invite {member.name} again</Key>}
      {others.length > 0 && (
        <>
          <Field label="Is this the same person as another name?">
            <select value={same} onChange={(e) => setSame(e.target.value)}>
              <option value="">No</option>
              {others.map(([id, text]) => <option key={id} value={id}>{text}</option>)}
            </select>
          </Field>
          {other && (
            <>
              <DeleteKey key={same} label={`Join ${member.name} into ${other[1]}`} confirm="Press again to join them" busyText="Joining…" onDelete={() => onJoin(same)} />
              <p className="hint note">Expenses and payments of {member.name} move to {other[1]}, and {member.name} goes. Nobody else's money changes. This can't be undone.</p>
            </>
          )}
        </>
      )}
      {onRemove && (
        <>
          <DeleteKey label={`Remove ${member.name}`} confirm={`Press again to remove ${member.name}`} onDelete={onRemove} />
          <p className="hint note">
            {member.uid && 'They lose access and the invite link stops working for them. '}Expenses they're part of stay.
          </p>
        </>
      )}
    </form>
  );
}
