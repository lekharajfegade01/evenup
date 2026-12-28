import { useState } from 'react';
import { inviteContact, nameField } from '../lib/contacts.js';
import { dayOf, shortDate } from '../lib/format.js';
import { isSelf, tidy } from '../lib/names.js';
import { isDemo } from '../lib/store.js';
import { Dialog, Field, Key, useApp } from './ui.jsx';
import DeleteKey from './DeleteKey.jsx';
import { GoogleMark } from './GoogleMark.jsx';
import InviteLink from './InviteLink.jsx';

const added = (at) => Number.isFinite(at) && at ? `added ${shortDate(dayOf(at))}` : '';
const line = (...parts) => parts.filter(Boolean).join(' · ');

/** The only place where names are typed in. `onSaved` gets the id of a contact saved here, and the key it had before, if any. */
export default function ContactsDialog({ contacts, onSaved, onClose }) {
  const { store, user, fail } = useApp();
  const [newName, setNewName] = useState('');
  const [open, setOpen] = useState({}); // which row is open, and for what
  const self = isSelf(newName, user.name);
  const known = contacts.some((c) => tidy(c.name) === tidy(newName));

  const toggle = (key, what) => setOpen(open.key === key && open.what === what ? {} : { key, what });
  const add = (e) => {
    e.preventDefault();
    if (self || known) return;
    const { id, saved } = inviteContact(store, user, { name: newName.trim() }, []);
    saved.catch(fail);
    setNewName('');
    onSaved?.(id);
    if (!isDemo) setOpen({ key: id, what: 'invite' });
  };
  const invite = (c) => {
    if (open.key === c.key && open.what === 'invite') return setOpen({});
    // The invite carries every group where their name is still waiting for them.
    const { id, saved } = inviteContact(store, user, c, c.waiting.filter((g) => c.places[g.id] !== g.mid));
    saved.catch(fail);
    if (!c.id) onSaved?.(id, c.key);
    setOpen({ key: id, what: 'invite' });
  };
  const rename = (c, name) => {
    // Keeps hold of the places that so far were matched by name only.
    const places = c.uid ? [] : c.waiting.map((g) => [`groups.${g.id}`, { name: g.name, mid: g.mid, by: user.uid }]);
    if (name !== c.name) store.updateContact(c.id, { [nameField(c.doc, user.uid)]: name, ...Object.fromEntries(places) }).catch(fail);
    setOpen({});
  };

  return (
    <Dialog title="Contacts" onClose={onClose}>
      <p className="panel-text">Add people here once, then pick them for any group. Only you can see this list.</p>
      {contacts.length > 0 && (
        <ul className="shares">
          {contacts.map((c) => (
            <li key={c.key}>
              <div>
                {!isDemo && <GoogleMark on={!!c.uid} />}
                <span>
                  <button type="button" className="who" aria-expanded={open.key === c.key} onClick={() => setOpen(open.key === c.key ? {} : { key: c.key })}>
                    {c.name} <span aria-hidden="true">{open.key === c.key ? '▾' : '▸'}</span>
                  </button>
                </span>
                {!c.uid && !isDemo && (
                  <Key small aria-label={`Invite ${c.name}`} aria-expanded={open.key === c.key && open.what === 'invite'} onClick={() => invite(c)}>Invite</Key>
                )}
                {c.id && (
                  <Key small aria-label={`Edit ${c.name}`} aria-expanded={open.key === c.key && open.what === 'edit'} onClick={() => toggle(c.key, 'edit')}>Edit</Key>
                )}
              </div>
              {open.key === c.key && <div className="about">
                {added(c.at) && <p className="since">{added(c.at)}</p>}
                {c.groups.length > 0 ? (
                  <ul aria-label={`Groups with ${c.name}`}>
                    {c.groups.map((g) => <li key={g.id}>{line(g.name, added(g.at), !isDemo && !g.joined && (g.declined ? 'said no' : 'not joined yet'))}</li>)}
                  </ul>
                ) : <p>No groups yet</p>}
              </div>}
              {open.key === c.key && open.what === 'invite' && !c.uid && c.id && (
                <div className="row-form">
                  <InviteLink link={`${location.href.split('#')[0]}#/friend/${c.id}`}
                    message="Join me on EvenUp to split our costs:" copied={`Invite link copied. Send it only to ${c.name}.`}>
                    This link is only for {c.name} and works once. After that, you can add them to any group without a link.
                  </InviteLink>
                </div>
              )}
              {open.key === c.key && open.what === 'edit' && (
                <EditContact contact={c} onSave={(name) => rename(c, name)}
                  onRemove={() => { c.ids.forEach((id) => store.deleteContact(id).catch(fail)); setOpen({}); }} />
              )}
            </li>
          ))}
        </ul>
      )}
      <form className="inline" onSubmit={add}>
        <Field label="Add a contact">
          <input value={newName} onChange={(e) => setNewName(e.target.value)} maxLength={40} required pattern=".*\S.*" placeholder="Name" />
        </Field>
        <Key type="submit" disabled={self || known}>Add</Key>
      </form>
      {(self || known) && (
        <p className="hint note" role="status">{self ? "That's you." : 'This name is already on your list.'} For someone else with the same name, add a last name.</p>
      )}
    </Dialog>
  );
}

function EditContact({ contact, onSave, onRemove }) {
  const [text, setText] = useState(contact.name);
  return (
    <form className="row-form" onSubmit={(e) => { e.preventDefault(); onSave(text.trim()); }}>
      <div className="inline">
        <Field label="Name on your list">
          <input value={text} onChange={(e) => setText(e.target.value)} maxLength={40} required pattern=".*\S.*" autoFocus />
        </Field>
        <Key type="submit">Save</Key>
      </div>
      {contact.groups.length > 0
        ? <p className="hint note">You can't remove {contact.name} from this list while you share a group.</p>
        : <DeleteKey label={`Remove ${contact.name}`} confirm={`Press again to remove ${contact.name}`} onDelete={onRemove} />}
    </form>
  );
}
