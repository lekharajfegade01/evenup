import { useState } from 'react';
import { money } from '../lib/format.js';
import { isSelf } from '../lib/names.js';
import { isDemo, newId } from '../lib/store.js';
import { Dialog, Field, Key, useApp } from './ui.jsx';
import DeleteKey from './DeleteKey.jsx';

export default function PeopleDialog({ group, me, name, bal, entries, onClose }) {
  const { store, user, say, fail } = useApp();
  const [newName, setNewName] = useState('');
  const [editing, setEditing] = useState(null);
  const self = isSelf(newName, user.name, group.members[me].name);
  const used = new Set(entries.flatMap((e) => [e.paidBy, ...Object.keys(e.splits)]));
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

  const add = (e) => {
    e.preventDefault();
    if (self) return;
    store.setMember(group.id, newId(), { name: newName.trim(), uid: null }).catch(fail);
    setNewName('');
  };
  const rename = (id, m, to) => {
    store.setMember(group.id, id, { ...m, name: to }).catch(fail);
    setEditing(null);
  };
  const remove = (id, m) => {
    // Someone on an expense keeps their name in the group, or the sums would stop adding up.
    const gone = m.uid || used.has(id) ? store.removeMember(group.id, id, m) : store.setMember(group.id, id, null);
    gone.catch(fail);
    setEditing(null);
  };
  const copy = () => navigator.clipboard.writeText(link)
    .then(() => say('Invite link copied. Send it only to people you want in this group.'))
    .catch(() => say("Couldn't copy. Select the link and copy it yourself."));
  const message = `Join "${group.name}" on EvenUp to see our shared expenses:`;
  const whatsapp = () => window.open(`https://wa.me/?text=${encodeURIComponent(`${message} ${link}`)}`, '_blank', 'noopener');
  // The device's own share menu: Instagram, Messages, mail and so on.
  const share = () => navigator.share({ title: 'EvenUp', text: message, url: link })
    .catch((err) => { if (err.name !== 'AbortError') fail(err); });

  const balance = (id) => (
    <b>{bal[id] > 0 ? 'gets ' : bal[id] < 0 ? 'owes ' : ''}{bal[id] ? money(Math.abs(bal[id]), group.currency) : 'settled'}</b>
  );

  return (
    <Dialog title="People" onClose={onClose}>
      {lists.map(([heading, members]) => members.length > 0 && (
        <section key={heading} aria-label={heading}>
          {!isDemo && <h3 className="list-head">{heading} <small>{members.length}</small></h3>}
          <ul className="shares">
            {members.map(([id, m]) => (
              <li key={id}>
                <div>
                  <span>{name(id)}</span>
                  {balance(id)}
                  {(owner || id === me || !m.uid) && (
                    <Key small aria-label={`Edit ${name(id)}`} aria-expanded={editing === id}
                      onClick={() => setEditing(editing === id ? null : id)}>Edit</Key>
                  )}
                </div>
                {editing === id && (
                  <EditPerson member={m} onSave={(to) => rename(id, m, to)}
                    onRemove={id === me ? null : () => remove(id, m)} />
                )}
              </li>
            ))}
          </ul>
        </section>
      ))}
      {removed.length > 0 && (
        <section aria-label="Removed">
          <h3 className="list-head">Removed <small>{removed.length}</small></h3>
          <ul className="shares">
            {removed.map(([id, m]) => (
              <li key={id}>
                <div>
                  <span>{m.name}</span>
                  {balance(id)}
                  {(owner || m.removed === true) && (
                    <Key small aria-label={`Undo removing ${m.name}`}
                      onClick={() => store.restoreMember(group.id, id, m).catch(fail)}>Undo</Key>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}
      <form className="inline" onSubmit={add}>
        <Field label="Add someone">
          <input value={newName} onChange={(e) => setNewName(e.target.value)} maxLength={40} required pattern=".*\S.*" placeholder="Name" />
        </Field>
        <Key type="submit" disabled={self}>Add</Key>
      </form>
      {self && <p className="hint note" role="status">That's you, and you're already in this group. For a friend with the same name, add a last name.</p>}
      {isDemo ? (
        <p className="panel-text">Invite links work once Firebase is connected.</p>
      ) : (
        <>
          <div className="inline">
            <Field label="Invite link"><input readOnly value={link} onFocus={(e) => e.target.select()} /></Field>
            <Key onClick={copy}>Copy</Key>
          </div>
          <p className="hint note">Anyone with this link can join, and can see the group's name and who is in it.</p>
          <div className="share-keys">
            <Key className="whatsapp" onClick={whatsapp}>WhatsApp</Key>
            {navigator.share && <Key onClick={share}>Share…</Key>}
          </div>
        </>
      )}
    </Dialog>
  );
}

function EditPerson({ member, onSave, onRemove }) {
  const [text, setText] = useState(member.name);
  return (
    <form className="edit-person" onSubmit={(e) => { e.preventDefault(); onSave(text.trim()); }}>
      <div className="inline">
        <Field label="Name in this group">
          <input value={text} onChange={(e) => setText(e.target.value)} maxLength={40} required pattern=".*\S.*" autoFocus />
        </Field>
        <Key type="submit">Save</Key>
      </div>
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
