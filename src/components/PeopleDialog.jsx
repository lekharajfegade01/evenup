import { useState } from 'react';
import { money } from '../lib/format.js';
import { isSelf } from '../lib/names.js';
import { isDemo, newId } from '../lib/store.js';
import { Dialog, Field, Key, useApp } from './ui.jsx';
import DeleteKey from './DeleteKey.jsx';

export default function PeopleDialog({ group, me, name, bal, entries, onClose }) {
  const { store, user, say, fail } = useApp();
  const [newName, setNewName] = useState('');
  const self = isSelf(newName, user.name, group.members[me].name);
  const used = new Set(entries.flatMap((e) => [e.paidBy, ...Object.keys(e.splits)]));
  const everyone = Object.entries(group.members);
  // Nobody can join a demo group, so there it stays one list.
  const lists = isDemo ? [['People', everyone]] : [
    ['Joined', everyone.filter(([, m]) => m.uid)],
    ['Not joined yet', everyone.filter(([, m]) => !m.uid)],
  ];
  const link = `${location.href.split('#')[0]}#/join/${group.id}`;

  const add = (e) => {
    e.preventDefault();
    if (self) return;
    store.setMember(group.id, newId(), { name: newName.trim(), uid: null }).catch(fail);
    setNewName('');
  };
  const copy = () => navigator.clipboard.writeText(link)
    .then(() => say('Invite link copied. Send it only to people you want in this group.'))
    .catch(() => say("Couldn't copy. Select the link and copy it yourself."));
  const message = `Join "${group.name}" on EvenUp to see our shared expenses:`;
  const whatsapp = () => window.open(`https://wa.me/?text=${encodeURIComponent(`${message} ${link}`)}`, '_blank', 'noopener');
  // The device's own share menu: Instagram, Messages, mail and so on.
  const share = () => navigator.share({ title: 'EvenUp', text: message, url: link })
    .catch((err) => { if (err.name !== 'AbortError') fail(err); });
  const remove = async () => {
    try {
      await store.deleteGroup(group.id);
      location.hash = '#/';
    } catch (err) {
      fail(err);
    }
  };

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
                  <b>{bal[id] > 0 ? 'gets ' : bal[id] < 0 ? 'owes ' : ''}{bal[id] ? money(Math.abs(bal[id]), group.currency) : 'settled'}</b>
                  {!m.uid && !used.has(id) && (
                    <Key small aria-label={`Remove ${m.name}`} onClick={() => store.setMember(group.id, id, null).catch(fail)}>Remove</Key>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </section>
      ))}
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
      {group.createdBy === user.uid && <DeleteKey what="group and all its expenses" onDelete={remove} />}
    </Dialog>
  );
}
