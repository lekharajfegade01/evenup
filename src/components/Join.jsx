import { useEffect, useState } from 'react';
import { newId } from '../lib/store.js';
import { Key, Screws, useApp } from './ui.jsx';

export default function Join({ gid }) {
  const { store, user, fail } = useApp();
  const [group, setGroup] = useState(undefined);
  const [busy, setBusy] = useState(false);

  useEffect(() => store.watchGroup(gid, setGroup, (err) => {
    if (err.code === 'permission-denied') setGroup(null); // removed from the group
    fail(err);
  }), [store, gid, fail]);
  const already = group?.memberUids.includes(user.uid);
  useEffect(() => { if (already && !busy) location.replace(`#/g/${gid}`); }, [already, busy, gid]);

  const join = async (mid, name) => {
    setBusy(true);
    try {
      await store.joinGroup(gid, mid, { name, uid: user.uid });
    } catch (err) {
      fail(err);
    }
    setBusy(false);
  };

  if (group === undefined) return <p className="waiting" role="status">Loading invite…</p>;
  if (!group) return <Missing />;
  const open = Object.entries(group.members).filter(([, m]) => !m.uid && !m.removed);

  return (
    <section className="machine narrow">
      <Screws />
      <h1 className="engraved">Join {group.name}</h1>
      {open.length > 0 && (
        <>
          <p className="panel-text">Is one of these you? Pick your name to take over its expenses.</p>
          <div className="stack">
            {open.map(([mid, m]) => <Key key={mid} wide disabled={busy} onClick={() => join(mid, m.name)}>{m.name}</Key>)}
          </div>
        </>
      )}
      <Key primary wide disabled={busy} onClick={() => join(newId(), user.name)}>
        {open.length ? `None of these, join as ${user.name}` : `Join as ${user.name}`}
      </Key>
    </section>
  );
}

export const Missing = () => (
  <section className="machine narrow">
    <Screws />
    <h1 className="engraved">Group not found</h1>
    <p className="panel-text">It may have been deleted, you may have been removed from it, or the link is incomplete.</p>
    <Key primary wide onClick={() => { location.hash = '#/'; }}>Go to your groups</Key>
  </section>
);
