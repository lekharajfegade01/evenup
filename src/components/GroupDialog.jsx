import { useEffect, useRef, useState } from 'react';
import { clearInvites } from '../lib/contacts.js';
import { money } from '../lib/format.js';
import { SCENES, TYPES, sceneLabel, sceneOf, typeOf } from '../lib/scenes.js';
import { Dialog, Field, Key, KeyBank, Pictures, useApp } from './ui.jsx';
import DeleteKey from './DeleteKey.jsx';
import { Backdrop } from './Scene.jsx';
import { useContacts } from './useContacts.js';

export default function GroupDialog({ group, me, bal, onClose }) {
  const { store, user, say, fail } = useApp();
  const { docs } = useContacts();
  const was = group.scene ?? 'auto';
  // As they were when this opened: saving one mustn't undo what someone else has changed about the other since.
  const [first] = useState({ name: group.name, scene: was, kind: typeOf(group) });
  const [kind, setKind] = useState(first.kind);
  const [newName, setNewName] = useState(first.name);
  const [scene, setScene] = useState(first.scene);

  const save = (e) => {
    e.preventDefault();
    const name = newName.trim();
    if (name !== first.name && name !== group.name) store.renameGroup(group.id, name, group.name).catch(fail);
    if (scene !== first.scene && scene !== was) store.setScene(group.id, scene, was).catch(fail);
    if (kind !== first.kind && kind !== typeOf(group)) store.setKind(group.id, kind, typeOf(group)).catch(fail);
    onClose();
  };
  const remove = async () => {
    try {
      await store.deleteGroup(group.id);
      // Takes back the invites that friends haven't answered yet.
      for (const d of docs ?? []) {
        if (d.groups[group.id]) store.updateContact(d.id, { [`groups.${group.id}`]: null }).catch(fail);
      }
      location.hash = '#/';
    } catch (err) {
      fail(err);
    }
  };

  const owner = group.createdBy === user.uid;
  const inCharge = Object.values(group.members).find((m) => m.uid === group.createdBy)?.name ?? 'the person in charge';
  const others = Object.values(group.members).filter((m) => m.uid && m.uid !== user.uid);
  const leave = (heir) => {
    location.hash = '#/';
    store.leaveGroup(group.id, me, group.members[me], heir && [heir.uid, heir.name])
      .catch((err) => fail(err, `You're still in ${group.name}: someone changed the group just then. Try again.`));
    clearInvites(store, docs ?? [], user.uid, group.id).catch(fail);
    say(`You left ${group.name}.`);
  };

  return (
    <Dialog title="Edit group" onClose={onClose}>
      <form onSubmit={save}>
        <Field label="Group name">
          <input value={newName} onChange={(e) => setNewName(e.target.value)} maxLength={60} required pattern=".*\S.*" />
        </Field>
        <KeyBank label="What is it for?" name="kind" options={TYPES} value={kind} onChange={setKind} />
        <Pictures label="Scene inside this group" name="scene" value={scene} onChange={setScene}
          options={['auto', 'none', ...Object.keys(SCENES)].map((id) => [id, sceneLabel(id), (
            <Backdrop scene={sceneOf({ scene: id, name: newName })} />
          )])} />
        <p className="hint note">Everyone in this group sees the same scene.</p>
        <Key type="submit" primary wide>Save</Key>
      </form>
      {others.length > 0 && (
        <Leave owed={bal[me] ?? 0} cash={(v) => money(v, group.currency)} heirs={owner ? others : null} inCharge={inCharge} onLeave={leave} />
      )}
      {owner
        ? <DeleteKey what="group and all its expenses" onDelete={remove} />
        : <p className="hint note">Only {inCharge} can delete this group.</p>}
    </Dialog>
  );
}

/** `heirs` are the people who can take over the group, when the one leaving is in charge of it. */
function Leave({ owed, cash, heirs, inCharge, onLeave }) {
  const [open, setOpen] = useState(false);
  const [uid, setUid] = useState('');
  const form = useRef(null);
  // It opens below the edge of the dialog on a phone.
  useEffect(() => { if (open) form.current.scrollIntoView({ block: 'nearest' }); }, [open]);
  const heir = heirs?.find((m) => m.uid === uid);
  return (
    <>
      <Key wide aria-expanded={open} onClick={() => setOpen(!open)}>Leave group</Key>
      {open && (
        <form ref={form} className="row-form" onSubmit={(e) => { e.preventDefault(); onLeave(heir); }}>
          {owed !== 0 && (
            <p className="panel-text">
              <b>{owed < 0 ? `You still owe ${cash(-owed)} here.` : `You are still owed ${cash(owed)} here.`}</b>{' '}
              Leaving doesn't clear it, so settle up first if you can.
            </p>
          )}
          <p className="hint note">
            You won't see this group any more. Your name and your expenses stay for the others. Only {heirs ? heir?.name ?? 'the person in charge' : inCharge} can let you back in.
          </p>
          {heirs && (
            <Field label="Who's in charge after you">
              <select value={uid} onChange={(e) => setUid(e.target.value)} required>
                <option value="">Pick a person</option>
                {heirs.map((m) => <option key={m.uid} value={m.uid}>{m.name}</option>)}
              </select>
            </Field>
          )}
          <Key type="submit" danger wide>Leave now</Key>
        </form>
      )}
    </>
  );
}
