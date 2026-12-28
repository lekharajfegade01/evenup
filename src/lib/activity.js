import { CATEGORIES, categoryOf, emojiFor } from './categories.js';
import { shortDate } from './format.js';
import { toInput } from './money.js';
import { asYou, listNames } from './names.js';
import { TYPES, sceneLabel } from './scenes.js';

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
    // `createdBy` changes hands when the person in charge leaves; the first to hand it over made the group.
    const by = oldestFirst.find((l) => l.kind === 'left' && l.names)?.by ?? group.createdBy;
    items.push({ id: 'created', kind: 'created', by, at: group.createdAt, name, names: [] });
  }
  const original = new Map(); // each entry as it was first saved
  for (const l of oldestFirst) if (l.eid && !original.has(l.eid)) original.set(l.eid, l.was ?? l.entry);
  for (const { id, ...e } of entries) if (!original.has(id)) original.set(id, e);
  const logged = new Set(log.filter((l) => l.kind === 'added').map((l) => l.eid));
  for (const [eid, entry] of original) {
    if (!logged.has(eid)) items.push({ id: `added-${eid}`, kind: 'added', eid, entry, by: entry.createdBy, at: entry.createdAt });
  }
  // Photos go in the same moment as the payment that settled everyone up, so that line is listed after it.
  return items.sort((a, b) => b.at - a.at || (b.kind === 'photos') - (a.kind === 'photos'));
}

/** Looks up names by account and by member id, including people who are no longer in the group. */
export function namesFor(group, log, uid) {
  const byId = {};
  const idOf = {};
  for (const l of [...log].sort((a, b) => a.at - b.at)) { // so the newest name of each person stays
    if (l.mid) byId[l.mid] = l.name;
    if (l.kind === 'joined' || l.kind === 'left') idOf[l.by] = l.mid;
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

// A photo is marked by when it was added, so a new one has another number.
const photoText = (was, now) => (was.photo === now.photo ? null : !now.photo ? 'Bill photo removed' : was.photo ? 'Bill photo changed' : 'Bill photo added');

export const isSame = (was, now) => !changed(was, now).length && !photoText(was, now);

const KINDS = { // picture, and whether something is new, changed or gone
  created: ['🎉', 'new'], renamed: ['🏷️', 'edit'], scene: ['🖼️', 'edit'],
  'person-added': ['👤', 'new'], 'person-renamed': ['👤', 'edit'], joined: ['👋', 'new'], restored: ['👤', 'new'],
  removed: ['👤', 'gone'], left: ['🚪', 'gone'], photos: ['📷', 'gone'],
  units: ['🤝', 'edit'], bills: ['🧾', 'edit'], type: ['🔁', 'edit'], added: [null, 'new'], edited: [null, 'edit'], deleted: [null, 'gone'],
};

/** What a line is about ('expense', 'payment' or 'group'), with a picture and a tone for it. */
export function markOf(l) {
  const e = l.eid ? l.entry ?? l.was : null;
  const [icon, tone] = KINDS[l.kind] ?? ['✏️', 'edit'];
  return { topic: e?.type ?? (l.kind === 'photos' ? 'expense' : 'group'), icon: icon ?? (e?.type === 'payment' ? '🤝' : emojiFor(e)), tone };
}

/** One line of the log in words: a title, then what it was about, or what changed as { label, was, now }. */
export function describe(l, words) {
  const { name, who, idOf, cash } = words;
  const by = who(l.by);
  const e = l.entry ?? l.was;
  const payment = e?.type === 'payment';
  const summary = () => (payment
    ? [`${name(e.paidBy)} paid ${name(receiver(e))} ${cash(e.amount)}`]
    : [`${cash(e.amount)}, paid by ${payersText(e, words)}`, `Split: ${splitText(e, words)}`, ...(e.photo ? ['With a bill photo'] : [])]);
  switch (l.kind) {
    case 'created': return { title: `${by} made the group "${l.name}"`, details: l.names.length ? [`With ${listNames(l.names)}`] : [] };
    case 'renamed': return { title: `${by} renamed the group`, details: [{ was: l.was, now: l.name }] };
    case 'scene': return { title: `${by} changed the scene`, details: [{ was: sceneLabel(l.was), now: sceneLabel(l.name) }] };
    case 'person-added': return { title: `${by} added ${l.name}`, details: [] };
    case 'person-renamed': return {
      title: idOf(l.by) === l.mid ? `${by} changed their name` : `${by} renamed a person`,
      details: [{ was: l.was, now: l.name }],
    };
    case 'units': return {
      title: `${by} changed who settles together`,
      details: l.names.length ? l.names : ['Everyone settles on their own'],
    };
    case 'bills': return { title: `${by} changed the recurring bills`, details: l.names.length ? l.names : ['No recurring bills now'] };
    case 'type': {
      const label = (id) => TYPES.find(([t]) => t === id)?.[1] ?? id;
      return { title: `${by} changed what the group is for`, details: [{ was: label(l.was), now: label(l.name) }] };
    }
    case 'joined': return { title: `${by} joined the group`, details: [] };
    case 'removed': return { title: `${by} removed ${l.name}`, details: [] };
    case 'left': return { title: `${by} left the group`, details: l.names ? [`${l.names[0]} is in charge of the group now`] : [] };
    case 'restored': return { title: l.was === 'left' ? `${by} let ${l.name} back in` : `${by} undid removing ${l.name}`, details: [] };
    case 'added': return { title: payment ? `${by} recorded a payment` : `${by} added "${e.desc}"`, details: summary() };
    case 'edited': return {
      title: payment ? `${by} edited a payment` : `${by} edited "${l.was.desc}"`,
      details: [
        ...(payment ? summary() : []),
        ...changed(l.was, e).map(([label, , show]) => ({ label, was: show(l.was, words), now: show(e, words) })),
        ...[photoText(l.was, e)].filter(Boolean),
      ],
    };
    case 'photos': return { title: l.name === '1' ? 'The bill photo was deleted' : `${l.name} bill photos were deleted`, details: ['Everyone is settled up'] };
    case 'deleted': return { title: payment ? `${by} deleted a payment` : `${by} deleted "${e.desc}"`, details: summary() };
    default: return { title: `${by} changed something`, details: [] };
  }
}
