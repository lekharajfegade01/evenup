import { useEffect, useState } from 'react';
import { describe, markOf, namesFor, timeline } from '../lib/activity.js';
import { Dialog, KeyBank, useApp } from './ui.jsx';

const dayOf = (at) => new Date(at).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
const timeOf = (at) => new Date(at).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });

const DAY = 24 * 60 * 60 * 1000;
const dayName = (day) => (day === dayOf(Date.now()) ? 'Today' : day === dayOf(Date.now() - DAY) ? 'Yesterday' : day);

export default function ActivityDialog({ group, entries, cash, topic = 'all', onClose }) {
  const { store, user } = useApp();
  const [log, setLog] = useState(null);
  const [about, setAbout] = useState(topic);
  const [failed, setFailed] = useState(false);
  useEffect(() => store.watchLog(group.id, setLog, () => setFailed(true)), [store, group.id]);

  const words = { ...namesFor(group, log ?? [], user.uid), cash };
  const days = new Map();
  for (const l of log ? timeline(group, entries, log) : []) {
    const mark = markOf(l);
    if (about !== 'all' && about !== mark.topic) continue;
    const day = dayOf(l.at);
    days.set(day, [...(days.get(day) ?? []), { ...l, ...mark, ...describe(l, words) }]);
  }

  return (
    <Dialog title="Activity" onClose={onClose}>
      <p className="panel-text">Everything anyone added, changed or deleted, newest first.</p>
      <KeyBank label="Show" name="about" value={about} onChange={setAbout}
        options={[['all', 'All'], ['expense', 'Expenses'], ['payment', 'Payments'], ['group', 'Group']]} />
      {!log && (
        <p className="panel-text" role="status">
          {failed ? "Couldn't load the activity. Check your connection, then close this and open it again." : 'Loading activity…'}
        </p>
      )}
      {[...days].map(([day, lines]) => (
        <section key={day} aria-label={day}>
          <h3 className="list-head">{dayName(day)}</h3>
          <ul className="log">
            {lines.map((l) => (
              <li key={l.id}>
                <span className={`mark ${l.tone}`} aria-hidden="true">{l.icon}</span>
                <b>{l.title}</b>
                <time dateTime={new Date(l.at).toISOString()}>{timeOf(l.at)}</time>
                {l.details.map((d, i) => <p key={i}>{d.now === undefined ? d : <>{d.label && `${d.label}: `}<s>{d.was}</s> → <strong>{d.now}</strong></>}</p>)}
              </li>
            ))}
          </ul>
        </section>
      ))}
      {log && !days.size && <p className="panel-text">{about === 'payment' ? 'No payments yet.' : 'No expenses yet.'}</p>}
      {log && !log.some((l) => l.kind === 'created') && (
        <p className="hint note">This group is older than the activity log. Edits and removals from before it aren't listed.</p>
      )}
    </Dialog>
  );
}
