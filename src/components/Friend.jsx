import { useEffect, useState } from 'react';
import { Key, Screws, useApp } from './ui.jsx';

/** Where a contact's personal invite link leads. */
export default function Friend({ cid }) {
  const { store, user, say, fail } = useApp();
  const [contact, setContact] = useState(undefined);
  const [busy, setBusy] = useState(false);
  useEffect(() => store.watchContact(cid, setContact, (err) => {
    setContact(null); // someone else has used it
    if (err.code !== 'permission-denied') fail(err);
  }), [store, cid, fail]);

  const mine = contact?.by === user.uid;
  const connected = contact?.uids.length === 2; // only these two can see it, so one of them is this user
  // While connecting, this device shows them as connected before the server agrees.
  useEffect(() => { if (connected && !busy) location.replace('#/'); }, [connected, busy]);

  const connect = async () => {
    setBusy(true);
    try {
      await store.connectContact(cid, user.uid);
      say(`You and ${contact.byName} are connected.`);
      location.replace('#/');
    } catch (err) {
      if (err.code === 'permission-denied') setContact(null); // someone else was faster
      else fail(err);
      setBusy(false);
    }
  };

  if (contact === undefined || (connected && !busy)) return <p className="waiting" role="status">Loading invite…</p>;
  const [title, text] = !contact ? ['This invite no longer works', 'It has been used or taken back, or the link is incomplete. Ask your friend for a new one.']
    : mine ? [`This link is for ${contact.name}`, "It's your own invite, so there's nothing to do here. Send it to them."]
      : [`${contact.byName} invited you`, `Connect to split costs together. ${contact.byName} can then add you to groups without sending a link each time.`];
  return (
    <section className="machine narrow">
      <Screws />
      <h1 className="engraved">{title}</h1>
      <p className="panel-text">{text}</p>
      {contact && !mine
        ? <Key primary wide disabled={busy} onClick={connect}>{busy ? 'Connecting…' : `Connect with ${contact.byName}`}</Key>
        : <Key primary wide onClick={() => { location.hash = '#/'; }}>Go to your groups</Key>}
    </section>
  );
}
