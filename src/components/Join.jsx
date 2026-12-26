import { useEffect, useState } from 'react';
import { declineInvite } from '../lib/contacts.js';
import { MAX_PEOPLE } from '../lib/names.js';
import { newId } from '../lib/store.js';
import { Key, Screws, Waiting, useApp } from './ui.jsx';
import { useContacts } from './useContacts.js';

export default function Join({ gid, mid: invited, cid }) {
  const { store, user, say, fail } = useApp();
  const { docs, invites } = useContacts();
  const [group, setGroup] = useState(undefined);
  const [busy, setBusy] = useState(false);
  const [tried, setTried] = useState(false);

  useEffect(() => store.watchGroup(gid, setGroup, (err) => {
    if (err.code === 'permission-denied') setGroup(null); // removed from the group
    fail(err);
  }), [store, gid, fail]);
  const already = group?.memberUids.includes(user.uid);
  // Once they press join, this device shows them as in before the server agrees, so that doesn't count.
  useEffect(() => { if (already && !tried) location.replace(`#/g/${gid}`); }, [already, tried, gid]);

  const join = async (mid, name) => {
    setBusy(true);
    setTried(true);
    try {
      await store.joinGroup(gid, mid, { name, uid: user.uid, at: group.members[mid]?.at ?? (mid in group.members ? null : Date.now()) });
      if (cid) store.updateContact(cid, { [`groups.${gid}`]: null }).catch(fail);
      location.replace(`#/g/${gid}`);
    } catch (err) {
      fail(err, 'Someone else has just taken that name. Pick another, or ask who has it.');
      setBusy(false);
    }
  };

  if (group === undefined) return <Waiting>Loading invite…</Waiting>;
  if (!group) return <Missing />;
  const open = Object.entries(group.members).filter(([, m]) => !m.uid && !m.removed);
  const invite = invites.find((i) => i.gid === gid);
  const decline = () => {
    declineInvite(store, docs, user.uid, gid).catch(fail);
    say(`${invite.from} can see that you said no to ${group.name}.`);
    location.hash = '#/';
  };
  const mine = open.find(([mid]) => mid === invited)?.[1];

  return (
    <section className="machine narrow">
      <Screws />
      <h1 className="engraved">Join {group.name}</h1>
      {mine && (
        <>
          <p className="panel-text">You're in this group as {mine.name}. Joining takes over that name and its expenses.</p>
          <Key primary wide disabled={busy} onClick={() => join(invited, mine.name)}>Join as {mine.name}</Key>
          <Key wide onClick={() => { location.hash = `#/join/${gid}`; }}>That's not me</Key>
        </>
      )}
      {!mine && open.length > 0 && (
        <>
          <p className="panel-text">Is one of these you? Pick your name to take over its expenses.</p>
          <div className="stack">
            {open.map(([mid, m]) => <Key key={mid} wide disabled={busy} onClick={() => join(mid, m.name)}>{m.name}</Key>)}
          </div>
        </>
      )}
      {!mine && (Object.keys(group.members).length >= MAX_PEOPLE ? (
        <>
          <p className="panel-text">This group is full, so nobody new can join. It can hold {MAX_PEOPLE} people.</p>
          <Key wide onClick={() => { location.hash = '#/'; }}>Go to your groups</Key>
        </>
      ) : (
        <Key primary wide disabled={busy} onClick={() => join(newId(), user.name)}>
          {open.length ? `None of these, join as ${user.name}` : `Join as ${user.name}`}
        </Key>
      ))}
      {invite && <Key wide disabled={busy} onClick={decline}>No thanks</Key>}
    </section>
  );
}

export const Missing = () => (
  <section className="machine narrow">
    <Screws />
    <h1 className="engraved">Group not found</h1>
    <p className="panel-text">It may have been deleted, you may have left it or been removed, or the link is incomplete.</p>
    <Key primary wide onClick={() => { location.hash = '#/'; }}>Go to your groups</Key>
  </section>
);
