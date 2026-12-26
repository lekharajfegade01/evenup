import { useState } from 'react';
import { SCENES, sceneLabel, sceneOf } from '../lib/scenes.js';
import { Dialog, Field, Key, Pictures, useApp } from './ui.jsx';
import DeleteKey from './DeleteKey.jsx';
import { Backdrop } from './Scene.jsx';
import { useContacts } from './useContacts.js';

export default function GroupDialog({ group, onClose }) {
  const { store, user, fail } = useApp();
  const { docs } = useContacts();
  const [newName, setNewName] = useState(group.name);
  const was = group.scene ?? 'auto';
  const [scene, setScene] = useState(was);

  const save = (e) => {
    e.preventDefault();
    const name = newName.trim();
    if (name !== group.name) store.renameGroup(group.id, name, group.name).catch(fail);
    if (scene !== was) store.setScene(group.id, scene, was).catch(fail);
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

  return (
    <Dialog title="Edit group" onClose={onClose}>
      <form onSubmit={save}>
        <Field label="Group name">
          <input value={newName} onChange={(e) => setNewName(e.target.value)} maxLength={60} required pattern=".*\S.*" />
        </Field>
        <Pictures label="Scene inside this group" name="scene" value={scene} onChange={setScene}
          options={['auto', 'none', ...Object.keys(SCENES)].map((id) => [id, sceneLabel(id), (
            <Backdrop scene={sceneOf({ scene: id, name: newName })} />
          )])} />
        <p className="hint note">Everyone in this group sees the same scene.</p>
        <Key type="submit" primary wide>Save</Key>
      </form>
      {group.createdBy === user.uid
        ? <DeleteKey what="group and all its expenses" onDelete={remove} />
        : <p className="hint note">Only the person who made this group can delete it.</p>}
    </Dialog>
  );
}
