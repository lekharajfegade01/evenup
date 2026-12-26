import { shortDate } from './format.js';
import { toInput } from './money.js';
import { asYou } from './names.js';

const receiver = (e) => Object.keys(e.splits)[0];
const list = (names) => (names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names.at(-1)}` : names[0]);

/**
 * Everything that happened in a group, newest first. Groups and expenses made before the log
 * existed have no record of their own, but still know who made them and when.
 */
export function timeline(group, entries, log) {
  const oldestFirst = [...log].sort((a, b) => a.at - b.at);
  const items = [...oldestFirst];
  if (!log.some((l) => l.kind === 'created')) {
    const name = oldestFirst.find((l) => l.kind === 'renamed')?.was ?? group.name;
    items.push({ id: 'created', kind: 'created', by: group.createdBy, at: group.createdAt, name, names: [] });
  }
  const original = new Map(); // each entry as it was first saved
  for (const l of oldestFirst) if (l.eid && !original.has(l.eid)) original.set(l.eid, l.was ?? l.entry);
  for (const { id, ...e } of entries) if (!original.has(id)) original.set(id, e);
  const logged = new Set(log.filter((l) => l.kind === 'added').map((l) => l.eid));
  for (const [eid, entry] of original) {
    if (!logged.has(eid)) items.push({ id: `added-${eid}`, kind: 'added', eid, entry, by: entry.createdBy, at: entry.createdAt });
  }
  return items.sort((a, b) => b.at - a.at);
}

/** Looks up names by account and by member id, including people who are no longer in the group. */
export function namesFor(group, log, uid) {
  const byId = {};
  const idOf = {};
  for (const l of log) {
    if (l.mid) byId[l.mid] = l.name;
    if (l.kind === 'joined') idOf[l.by] = l.mid;
  }
  for (const [id, m] of Object.entries(group.members)) {
    byId[id] = m.name;
    if (m.uid || m.removed) idOf[m.uid ?? m.removed] = id;
  }
  if (idOf[uid]) byId[idOf[uid]] = asYou(byId[idOf[uid]]);
  const name = (id) => byId[id] ?? 'Former member';
  return { name, who: (by) => name(idOf[by]), idOf: (by) => idOf[by] };
}

const splitText = (e, { name, cash }) => {
  if (e.mode === 'equal') return `equally between ${list(Object.keys(e.splits).map((id) => name(id)))}`;
  const [values, show] = e.mode === 'percent' ? [e.pct, (v) => `${toInput(v)}%`] : [e.splits, cash];
  return Object.entries(values).map(([id, v]) => `${name(id)} ${show(v)}`).join(', ');
};
const splitKey = (e) => {
  const values = e.mode === 'percent' ? e.pct : e.splits;
  return JSON.stringify([e.mode, Object.keys(values).sort().map((id) => [id, e.mode === 'equal' || values[id]])]);
};

// label, what to compare, how to show it
const EXPENSE = [
  ['Name', (e) => e.desc, (e) => e.desc],
  ['Amount', (e) => e.amount, (e, { cash }) => cash(e.amount)],
  ['Paid by', (e) => e.paidBy, (e, { name }) => name(e.paidBy)],
  ['Date', (e) => e.date, (e) => shortDate(e.date)],
  ['Split', splitKey, splitText],
];
const PAYMENT = [
  ['Amount', (e) => e.amount, (e, { cash }) => cash(e.amount)],
  ['Who paid', (e) => e.paidBy, (e, { name }) => name(e.paidBy)],
  ['Who received', receiver, (e, { name }) => name(receiver(e))],
  ['Date', (e) => e.date, (e) => shortDate(e.date)],
];
const changed = (was, now) => (now.type === 'payment' ? PAYMENT : EXPENSE).filter(([, key]) => key(was) !== key(now));

export const isSame = (was, now) => changed(was, now).length === 0;

/** One line of the log in words: a title, then what it was about or what changed. */
export function describe(l, words) {
  const { name, who, idOf, cash } = words;
  const by = who(l.by);
  const e = l.entry ?? l.was;
  const payment = e?.type === 'payment';
  const summary = () => (payment
    ? [`${name(e.paidBy)} paid ${name(receiver(e))} ${cash(e.amount)}`]
    : [`${cash(e.amount)}, paid by ${name(e.paidBy)}`, `Split: ${splitText(e, words)}`]);
  switch (l.kind) {
    case 'created': return { title: `${by} made the group "${l.name}"`, details: l.names.length ? [`With ${list(l.names)}`] : [] };
    case 'renamed': return { title: `${by} renamed the group`, details: [`${l.was} → ${l.name}`] };
    case 'person-added': return { title: `${by} added ${l.name}`, details: [] };
    case 'person-renamed': return {
      title: idOf(l.by) === l.mid ? `${by} changed their name` : `${by} renamed a person`,
      details: [`${l.was} → ${l.name}`],
    };
    case 'joined': return { title: `${by} joined the group`, details: [] };
    case 'removed': return { title: `${by} removed ${l.name}`, details: [] };
    case 'restored': return { title: `${by} undid removing ${l.name}`, details: [] };
    case 'added': return { title: payment ? `${by} recorded a payment` : `${by} added "${e.desc}"`, details: summary() };
    case 'edited': return {
      title: payment ? `${by} edited a payment` : `${by} edited "${l.was.desc}"`,
      details: [
        ...(payment ? summary() : []),
        ...changed(l.was, e).map(([label, , show]) => `${label}: ${show(l.was, words)} → ${show(e, words)}`),
      ],
    };
    case 'deleted': return { title: payment ? `${by} deleted a payment` : `${by} deleted "${e.desc}"`, details: summary() };
    default: return { title: `${by} changed something`, details: [] };
  }
}
