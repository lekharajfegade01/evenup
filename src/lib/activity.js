import { CATEGORIES, categoryOf } from './categories.js';
import { shortDate } from './format.js';
import { toInput } from './money.js';
import { asYou, listNames } from './names.js';
import { sceneLabel } from './scenes.js';

const receiver = (e) => Object.keys(e.splits)[0];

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

const sorted = (values) => Object.keys(values).sort().map((id) => [id, values[id]]);
const amounts = (values, { name, cash }) => Object.entries(values).map(([id, v]) => `${name(id)} ${cash(v)}`).join(', ');

const payersText = (e, words) => (e.payers ? amounts(e.payers, words) : words.name(e.paidBy));

// What was typed for each person, and how it reads.
const TYPED = {
  exact: (e) => e.splits,
  percent: (e) => e.pct,
  shares: (e) => e.shares,
};
const splitText = (e, words) => {
  if (e.mode === 'equal') return `equally between ${listNames(Object.keys(e.splits).map((id) => words.name(id)))}`;
  const show = { exact: words.cash, percent: (v) => `${toInput(v)}%`, shares: (v) => `${toInput(v)} ${v === 100 ? 'share' : 'shares'}` };
  return amounts(TYPED[e.mode](e), { ...words, cash: show[e.mode] });
};
const splitKey = (e) => JSON.stringify([e.mode, e.mode === 'equal' ? Object.keys(e.splits).sort() : sorted(TYPED[e.mode](e))]);

// label, what to compare, how to show it
const EXPENSE = [
  ['Name', (e) => e.desc, (e) => e.desc],
  ['Amount', (e) => e.amount, (e, { cash }) => cash(e.amount)],
  ['Category', categoryOf, (e) => CATEGORIES[categoryOf(e)][0]],
  ['Paid by', (e) => JSON.stringify(sorted(e.payers ?? { [e.paidBy]: 0 })), payersText],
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
    : [`${cash(e.amount)}, paid by ${payersText(e, words)}`, `Split: ${splitText(e, words)}`]);
  switch (l.kind) {
    case 'created': return { title: `${by} made the group "${l.name}"`, details: l.names.length ? [`With ${listNames(l.names)}`] : [] };
    case 'renamed': return { title: `${by} renamed the group`, details: [`${l.was} → ${l.name}`] };
    case 'scene': return { title: `${by} changed the scene`, details: [`${sceneLabel(l.was)} → ${sceneLabel(l.name)}`] };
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
