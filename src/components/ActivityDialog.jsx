import { useEffect, useState } from 'react';
import { describe, namesFor, timeline } from '../lib/activity.js';
import { Dialog, useApp } from './ui.jsx';

const dayOf = (at) => new Date(at).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
const timeOf = (at) => new Date(at).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });

export default function ActivityDialog({ group, entries, cash, onClose }) {
  const { store, user } = useApp();
  const [log, setLog] = useState(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => store.watchLog(group.id, setLog, () => setFailed(true)), [store, group.id]);

  const words = { ...namesFor(group, log ?? [], user.uid), cash };
  const days = new Map();
  for (const l of log ? timeline(group, entries, log) : []) {
    const day = dayOf(l.at);
    days.set(day, [...(days.get(day) ?? []), { ...l, ...describe(l, words) }]);
  }

  return (
    <Dialog title="Activity" onClose={onClose}>
      {!log && (
        <p className="panel-text" role="status">
          {failed ? "Couldn't load the activity. Check your connection, then close this and open it again." : 'Loading activity…'}
        </p>
      )}
      {[...days].map(([day, lines]) => (
        <section key={day} aria-label={day}>
          <h3 className="list-head">{day === dayOf(Date.now()) ? 'Today' : day}</h3>
          <ul className="log">
            {lines.map((l) => (
              <li key={l.id}>
                <b>{l.title}</b>
                <time dateTime={new Date(l.at).toISOString()}>{timeOf(l.at)}</time>
                {l.details.map((text) => <p key={text}>{text}</p>)}
              </li>
            ))}
          </ul>
        </section>
      ))}
      {log && !log.some((l) => l.kind === 'created') && (
        <p className="hint note">This group is older than the activity log. Edits and removals from before it aren't listed.</p>
      )}
    </Dialog>
  );
}
