import { useEffect, useState } from 'react';
import { balances } from '../lib/money.js';
import { settle, unitsOf } from '../lib/units.js';
import { TYPES, byScene, sceneFor, typeOf } from '../lib/scenes.js';
import { CURRENCIES, dayOf, defaultCurrency, money, shortDate } from '../lib/format.js';
import { declineInvite, inviteContact } from '../lib/contacts.js';
import { MAX_PEOPLE, tidy } from '../lib/names.js';
import { isDemo, newId } from '../lib/store.js';
import { Dialog, Field, Key, KeyBank, Screws, Waiting, useApp } from './ui.jsx';
import TabBar from './TabBar.jsx';
import ContactsDialog from './ContactsDialog.jsx';
import { GoogleMark } from './GoogleMark.jsx';
import { useContacts } from './useContacts.js';

export default function Groups() {
  const { store, user, say, fail, soft } = useApp();
  const { groups, known, docs, contacts, ready, invites } = useContacts();
  const [creating, setCreating] = useState(false);
  const [listing, setListing] = useState(false);
  const decline = (i) => {
    declineInvite(store, docs, user.uid, i.gid).catch(fail);
    say(`${i.from} can see that you said no to ${i.group}.`);
  };
  const sorted = [...(groups ?? [])].sort((a, b) => b.createdAt - a.createdAt);

  return (
    <section className="machine cabinet">
      <Screws />
      <div className="cabinet-head">
        <h1 className="engraved">Your groups</h1>
        <div className="head-keys">
          {!soft && groups?.length > 0 && <Key onClick={() => { location.hash = '#/analysis'; }}>Analysis</Key>}
          {!soft && <Key onClick={() => setListing(true)}>Contacts</Key>}
          <Key primary onClick={() => setCreating(true)}>New group</Key>
        </div>
      </div>
      {invites.length > 0 && (
        <section className="invites" aria-label="Invites">
          <h2 className="list-head">Invites <small>{invites.length}</small></h2>
          <ul className="shares">
            {invites.map((i) => (
              <li key={i.gid}>
                <div>
                  <span>{i.group}<b>From {i.from}</b></span>
                  <div className="row-keys">
                    <Key small aria-label={`No thanks, ${i.group}`} onClick={() => decline(i)}>No thanks</Key>
                    <Key small primary aria-label={`Open ${i.group}`} onClick={() => { location.hash = `#/join/${i.gid}/${i.mid}/${i.cid}`; }}>Open</Key>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}
      {!groups?.length && !known && <Waiting className="panel-text">Loading groups…</Waiting>}
      {groups?.length === 0 && known && (
        <p className="panel-text">No groups yet. Make one for a trip, a flat or a dinner, then add what each person paid.</p>
      )}
      {/* One kind of group needs no heading. */}
      {byScene(sorted).map(([label, list], _, all) => (
        <section key={label} aria-label={label}>
          {all.length > 1 && <h2 className="list-head">{label} <small>{list.length}</small></h2>}
          <ul className="drawers">
            {list.map((g) => <Drawer key={g.id} group={g} />)}
          </ul>
        </section>
      ))}
      {soft && <TabBar addLabel="New group" onAdd={() => setCreating(true)} onContacts={() => setListing(true)} />}
      {listing && <ContactsDialog contacts={contacts} onClose={() => setListing(false)} />}
      {creating && <NewGroup contacts={contacts} ready={ready} names={sorted.map((g) => g.name)} onClose={() => setCreating(false)} />}
    </section>
  );
}

function Drawer({ group }) {
  const { store, user, fail } = useApp();
  const [entries, setEntries] = useState(null);
  useEffect(() => store.watchEntries(group.id, setEntries, fail), [store, group.id, fail]);

  const me = Object.keys(group.members).find((id) => group.members[id].uid === user.uid);
  const mine = entries ? settle(balances(Object.keys(group.members), entries), unitsOf(group)).net[me] ?? 0 : null;
  const count = Object.values(group.members).filter((m) => !m.removed).length;

  return (
    <li>
      <a className="drawer" href={`#/g/${group.id}`}>
        <span className="card">
          <strong>{group.name}</strong>
          <small>{count} {count === 1 ? 'person' : 'people'}{group.createdAt > 0 && ` · since ${shortDate(dayOf(group.createdAt))}`}</small>
        </span>
        <span className="pull" aria-hidden="true" />
        <span className={`tag ${mine > 0 ? 'plus' : mine < 0 ? 'minus' : ''}`}>
          {mine === null ? '…' : mine === 0 ? 'Settled' : (
            <><small>{mine > 0 ? 'You are owed' : 'You owe'}</small>{money(Math.abs(mine), group.currency)}</>
          )}
        </span>
      </a>
    </li>
  );
}

/** Waits for the contacts to load, or people added here a moment ago would be left out of the group. */
function NewGroup({ contacts, ready, names, onClose }) {
  const { store, user, fail } = useApp();
  const [name, setName] = useState('');
  const [currency, setCurrency] = useState(defaultCurrency);
  const [picked, setPicked] = useState([]);
  const [listing, setListing] = useState(false);
  const [chosen, setChosen] = useState(null); // until then, the type follows the name
  const kind = chosen ?? typeOf({ name });

  const taken = names.some((n) => tidy(n) === tidy(name));

  const create = (e) => {
    e.preventDefault();
    const people = contacts.filter((c) => picked.includes(c.key)).map((contact) => ({ contact, mid: newId() }));
    const at = Date.now();
    const members = Object.fromEntries([
      [newId(), { name: user.name, uid: user.uid, at }],
      ...people.map(({ contact, mid }) => [mid, { name: contact.name, uid: null, at }]),
    ]);
    const scene = sceneFor(kind, name);
    // Not awaited: it works at once on this device and syncs in the background.
    const { id, saved } = store.createGroup({
      name: name.trim(), currency, members, memberUids: [user.uid], createdBy: user.uid, createdAt: at, kind, ...(scene && { scene }),
    }, { kind: 'created', name: name.trim(), names: people.map((p) => p.contact.name) });
    saved.catch(fail);
    for (const { contact, mid } of people) {
      // People with neither an account nor a saved contact have nowhere to see an invite.
      if (contact.uid || contact.id) inviteContact(store, user, contact, [{ id, name: name.trim(), mid }]).saved.catch(fail);
    }
    location.hash = `#/g/${id}`;
  };

  return (
    <>
      <Dialog title="New group" onClose={onClose}>
        <form onSubmit={create}>
          <Field label="Group name">
            <input value={name} onChange={(e) => setName(e.target.value)} maxLength={60} required pattern=".*\S.*" placeholder="Goa trip" autoFocus />
          </Field>
          {taken && <p className="hint note">You already have a group with this name. Add a month or who it's with, such as "Goa family", to tell them apart.</p>}
          <KeyBank label="What is it for?" name="kind" options={TYPES} value={kind} onChange={setChosen} />
          <fieldset className="picks">
            <legend>Who's in it</legend>
            {contacts.length > 0 && (
              <div>
                {contacts.map((c) => (
                  <label key={c.key}>
                    <input type="checkbox" className="peg" aria-label={c.name} aria-describedby={isDemo ? undefined : `google-${c.key}`} checked={picked.includes(c.key)}
                      disabled={picked.length >= MAX_PEOPLE - 1 && !picked.includes(c.key)}
                      onChange={(e) => setPicked(e.target.checked ? [...picked, c.key] : picked.filter((k) => k !== c.key))} />
                    {!isDemo && <GoogleMark on={!!c.uid} id={`google-${c.key}`} />}
                    <span>{c.name}</span>
                  </label>
                ))}
              </div>
            )}
            <p className="hint note">
              {!ready ? 'Loading your contacts…' : contacts.length === 0 ? "You're added automatically. Add your friends to your contacts first, then pick them here."
                : `You're added automatically.${isDemo ? '' : " Friends who are signed in get an invite in the app. Send the others the group's link."}`}
            </p>
            <Key wide onClick={() => setListing(true)}>Add a new contact</Key>
          </fieldset>
          <Field label="Currency">
            <select value={currency} onChange={(e) => setCurrency(e.target.value)}>
              {Object.entries(CURRENCIES).map(([code, sign]) => (
                <option key={code} value={code}>{code === sign ? code : `${code} (${sign})`}</option>
              ))}
            </select>
          </Field>
          <Key type="submit" primary wide disabled={!ready}>Create group</Key>
        </form>
      </Dialog>
      {listing && (
        <ContactsDialog contacts={contacts} onClose={() => setListing(false)}
          onSaved={(id, was) => setPicked((p) => (was ? p.map((k) => (k === was ? id : k)) : [...p, id]))} />
      )}
    </>
  );
}
