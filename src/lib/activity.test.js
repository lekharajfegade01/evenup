import { expect, it } from 'vitest';
import { describe as inWords, isSame, markOf, namesFor, timeline } from './activity.js';

const group = {
  name: 'Goa', createdBy: 'u1', createdAt: 100,
  members: { a: { name: 'Asha', uid: 'u1' }, b: { name: 'Bala', uid: 'u2' }, c: { name: 'Cy', uid: null, removed: 'u3' } },
};
const rent = { type: 'expense', desc: 'Rent', amount: 30000, paidBy: 'a', mode: 'equal', splits: { a: 15000, b: 15000 }, date: '2026-12-20', createdAt: 200, createdBy: 'u1' };
const paid = { ...rent, type: 'payment', desc: '', amount: 15000, mode: 'exact', paidBy: 'b', splits: { a: 15000 } };
const cash = (v) => `₹${v / 100}`;
const say = (l, log = [], uid = 'u1') => {
  const { title, details } = inWords(l, { ...namesFor(group, log, uid), cash });
  return [title, ...details.map((d) => (d.now === undefined ? d : `${d.label ? `${d.label}: ` : ''}${d.was} → ${d.now}`))];
};

it('fills in what happened before the log existed', () => {
  const bigger = { ...rent, amount: 40000 };
  const log = [
    { id: '1', kind: 'edited', eid: 'e', was: rent, entry: bigger, by: 'u2', at: 300 },
    { id: '2', kind: 'renamed', was: 'Trip', name: 'Goa', by: 'u1', at: 400 },
    { id: '3', kind: 'deleted', eid: 'f', was: { ...rent, createdAt: 250 }, by: 'u1', at: 500 },
  ];
  const all = timeline(group, [{ id: 'e', ...bigger }], log);
  expect(all.map((l) => l.kind)).toEqual(['deleted', 'renamed', 'edited', 'added', 'added', 'created']);
  expect(all.at(-1)).toMatchObject({ name: 'Trip', by: 'u1' });
  expect(all.find((l) => l.kind === 'added' && l.eid === 'e').entry.amount).toBe(30000); // as it was first saved
});

it('lists nothing twice once everything is logged', () => {
  const log = [
    { id: '1', kind: 'created', name: 'Goa', names: ['Bala'], by: 'u1', at: 100 },
    { id: '2', kind: 'added', eid: 'e', entry: rent, by: 'u1', at: 200 },
  ];
  expect(timeline(group, [{ id: 'e', ...rent }], log).map((l) => l.id)).toEqual(['2', '1']);
});

it('says who changed what', () => {
  expect(say({ kind: 'edited', by: 'u2', was: rent, entry: { ...rent, amount: 40000, paidBy: 'b', splits: { a: 20000, b: 20000 } } }))
    .toEqual(['Bala edited "Rent"', 'Amount: ₹300 → ₹400', 'Paid by: Asha (you) → Bala']);
  expect(say({ kind: 'edited', by: 'u1', was: rent, entry: { ...rent, mode: 'percent', pct: { a: 2500, b: 7500 } } }))
    .toEqual(['Asha (you) edited "Rent"', 'Split: equally between Asha (you) and Bala → Asha (you) 25%, Bala 75%']);
  const both = { ...rent, payers: { a: 20000, b: 10000 }, mode: 'shares', shares: { a: 200, b: 100 }, category: 'bills' };
  expect(say({ kind: 'edited', by: 'u1', was: rent, entry: both })).toEqual(['Asha (you) edited "Rent"', 'Category: Rent and stay → Bills',
    'Paid by: Asha (you) → Asha (you) ₹200, Bala ₹100', 'Split: equally between Asha (you) and Bala → Asha (you) 2 shares, Bala 1 share']);
  expect(say({ kind: 'deleted', by: 'u1', was: both })[1]).toBe('₹300, paid by Asha (you) ₹200, Bala ₹100');
  expect(say({ kind: 'added', by: 'u2', entry: paid })).toEqual(['Bala recorded a payment', 'Bala paid Asha (you) ₹150']);
  expect(say({ kind: 'deleted', by: 'u1', was: rent })).toEqual(['Asha (you) deleted "Rent"', '₹300, paid by Asha (you)', 'Split: equally between Asha (you) and Bala']);
  expect(say({ kind: 'scene', was: 'auto', name: 'city', by: 'u2' })).toEqual(['Bala changed the scene', 'Match the name → City']);
  expect(say({ kind: 'person-renamed', mid: 'b', was: 'Bal', name: 'Bala', by: 'u2' })).toEqual(['Bala changed their name', 'Bal → Bala']);
  expect(say({ kind: 'created', name: 'Goa', names: ['Bala', 'Cy', 'Dev'], by: 'u1' })).toEqual(['Asha (you) made the group "Goa"', 'With Bala, Cy and Dev']);
});

it('still names people who are no longer in the group', () => {
  expect(say({ kind: 'added', by: 'u3', entry: paid })[0]).toBe('Cy recorded a payment');
  const log = [{ kind: 'joined', mid: 'z', name: 'Zed', by: 'u9' }];
  expect(say({ kind: 'added', by: 'u9', entry: { ...rent, paidBy: 'z' } }, log).slice(0, 2)).toEqual(['Zed added "Rent"', '₹300, paid by Zed']);
  expect(say({ kind: 'joined', by: 'u8' })[0]).toBe('Former member joined the group');
});

it('marks what each line is about', () => {
  expect(markOf({ kind: 'added', eid: 'e', entry: rent })).toEqual({ topic: 'expense', icon: '🏠', tone: 'new' });
  expect(markOf({ kind: 'deleted', eid: 'e', was: paid })).toEqual({ topic: 'payment', icon: '🤝', tone: 'gone' });
  expect(markOf({ kind: 'renamed', was: 'Trip', name: 'Goa' })).toMatchObject({ topic: 'group', tone: 'edit' });
  expect(markOf({ kind: 'photos', name: '2' }).topic).toBe('expense');
});

it('ignores a save that changed nothing', () => {
  expect(isSame(rent, { ...rent, splits: { b: 15000, a: 15000 } })).toBe(true);
  expect(isSame(rent, { ...rent, splits: { a: 30000 } })).toBe(false);
  expect(isSame(rent, { ...rent, category: 'stay' })).toBe(true); // what it was already taken for
  const two = { ...rent, payers: { a: 10000, b: 20000 } };
  expect(isSame(two, { ...two, payers: { b: 20000, a: 10000 } })).toBe(true);
  expect(isSame(two, { ...two, payers: { a: 20000, b: 10000 } })).toBe(false);
  expect(isSame(two, rent)).toBe(false);
  expect(isSame(paid, { ...paid, splits: { c: 15000 } })).toBe(false);
});

it('tells who left, who took over and who came back', () => {
  const log = [
    { id: '1', kind: 'left', mid: 'c', name: 'Cy', by: 'u3', at: 300 },
    { id: '2', kind: 'left', mid: 'a', name: 'Asha', names: ['Bala'], by: 'u1', at: 400 },
    { id: '3', kind: 'restored', mid: 'c', name: 'Cy', was: 'left', by: 'u2', at: 500 },
  ];
  expect(say(log[0], log, 'u2')).toEqual(['Cy left the group']);
  expect(say(log[1], log, 'u2')).toEqual(['Asha left the group', 'Bala is in charge of the group now']);
  expect(say(log[2], log, 'u2')).toEqual(['Bala (you) let Cy back in']);
  // Handing the group over doesn't change who made it, even where that was never logged.
  expect(timeline({ ...group, createdBy: 'u2' }, [], log).at(-1)).toMatchObject({ kind: 'created', by: 'u1' });
  // Someone let back in who hasn't joined again is no longer tied to their account in the group itself.
  const waiting = { ...group, members: { ...group.members, a: { name: 'Asha', uid: null } } };
  expect(namesFor(waiting, log, 'u2').who('u1')).toBe('Asha');
});

it('tells when a bill photo was added, changed, removed or cleared', () => {
  const edit = (was, entry) => ({ id: '1', kind: 'edited', eid: 'e', was: { ...rent, ...was }, entry: { ...rent, ...entry }, by: 'u1', at: 500 });
  const last = (l) => say(l, [l], 'u1').at(-1);
  expect(last(edit({}, { photo: 1 }))).toBe('Bill photo added');
  expect(last(edit({ photo: 1 }, { photo: 2 }))).toBe('Bill photo changed');
  expect(last(edit({ photo: 1 }, {}))).toBe('Bill photo removed');
  expect(isSame({ ...rent, photo: 1 }, { ...rent, photo: 1 })).toBe(true);
  expect(isSame(rent, { ...rent, photo: 1 })).toBe(false);
  expect(say({ id: '2', kind: 'photos', name: '3', by: 'u1', at: 600 }, [], 'u1')).toEqual(['3 bill photos were deleted', 'Everyone is settled up']);
});

it('calls someone who is no longer in the group by their newest name, whatever order the log comes in', () => {
  const log = [
    { id: '1', kind: 'person-renamed', mid: 'd', name: 'Devika', was: 'Dev', by: 'u1', at: 400 },
    { id: '2', kind: 'person-added', mid: 'd', name: 'Dev', by: 'u1', at: 300 },
  ];
  expect(namesFor(group, log, 'u1').name('d')).toBe('Devika');
});
