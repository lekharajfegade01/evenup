// Checks firestore.rules in a local emulator, never the live database. Run with: npm run test:rules
// The writes here have the same shape as those in src/lib/firebaseStore.js.
import { after, beforeEach, test } from 'node:test';
import { readFileSync } from 'node:fs';
import { assertFails, assertSucceeds, initializeTestEnvironment } from '@firebase/rules-unit-testing';
import { arrayRemove, arrayUnion, deleteField, doc, getDoc, setDoc, updateDoc } from 'firebase/firestore';

const env = await initializeTestEnvironment({
  projectId: 'demo-evenup',
  firestore: { rules: readFileSync(new URL('../firestore.rules', import.meta.url), 'utf8') },
});
after(() => env.cleanup());

const as = (uid) => env.authenticatedContext(uid).firestore();
const group = (uid) => doc(as(uid), 'groups/g');
const expense = (uid, id = 'n') => doc(as(uid), `groups/g/entries/${id}`);
const bill = (more) => ({
  type: 'expense', desc: 'Dinner', amount: 100, paidBy: 'a', mode: 'equal', splits: { a: 50, c: 50 },
  date: '2026-12-28', createdAt: 1, createdBy: 'mem', ...more,
});

// own is in charge; mem and vic have joined; d is a name nobody has claimed.
beforeEach(async () => {
  await env.clearFirestore();
  await env.withSecurityRulesDisabled((c) => setDoc(doc(c.firestore(), 'groups/g'), {
    name: 'Trip', currency: 'INR', createdBy: 'own', memberUids: ['own', 'mem', 'vic'],
    members: {
      a: { name: 'Own', uid: 'own' }, b: { name: 'Mem', uid: 'mem' },
      c: { name: 'Vic', uid: 'vic', at: 1 }, d: { name: 'Dev', uid: null, at: 2 },
    },
  }));
});

const ok = (name, ...steps) => test(name, async () => { for (const s of steps) await assertSucceeds(s()); });
const no = (name, step) => test(name, () => assertFails(step()));

no('an outsider cannot read an expense', () => getDoc(expense('out')));

// Settings: each person's own
const prefs = (uid, id = uid) => doc(as(uid), `users/${id}`);
ok('a person saves and reads their theme',
  () => getDoc(prefs('mem')),
  () => setDoc(prefs('mem'), { theme: 'soft' }, { merge: true }),
  () => setDoc(prefs('mem'), { colors: { custom: { desk: '#000000' } } }, { merge: true }),
  () => getDoc(prefs('mem')));
no('nobody reads another person’s settings', () => getDoc(prefs('vic', 'mem')));
no('nobody changes another person’s settings', () => setDoc(prefs('vic', 'mem'), { theme: 'soft' }));
no('settings hold nothing else', () => setDoc(prefs('mem'), { theme: 'soft', extra: 1 }));

// People: what the app does
ok('a member adds a name', () => updateDoc(group('mem'), { 'members.e': { name: 'Eve', uid: null, at: 3 } }));
ok('a member renames an unclaimed name', () => updateDoc(group('mem'), { 'members.d': { name: 'Devi', uid: null, at: 2 } }));
ok('a member renames themselves', () => updateDoc(group('mem'), { 'members.b': { name: 'Memo', uid: 'mem' } }));
ok('the person in charge renames someone', () => updateDoc(group('own'), { 'members.c': { name: 'Vik', uid: 'vic', at: 1 } }));
ok('a member deletes an unclaimed name', () => updateDoc(group('mem'), { 'members.d': deleteField() }));
ok('a member removes and restores an unclaimed name',
  () => updateDoc(group('mem'), { 'members.d': { name: 'Dev', uid: null, at: 2, removed: true } }),
  () => updateDoc(group('mem'), { 'members.d': { name: 'Dev', uid: null, at: 2 } }));
ok('the person in charge removes someone and lets them back',
  () => updateDoc(group('own'), {
    'members.c': { name: 'Vic', uid: null, at: 1, removed: 'vic' },
    memberUids: arrayRemove('vic'), removedUids: arrayUnion('vic'),
  }),
  () => updateDoc(group('own'), { 'members.c': { name: 'Vic', uid: null, at: 1 }, removedUids: arrayRemove('vic') }),
  () => updateDoc(group('vic'), { memberUids: arrayUnion('vic'), 'members.c': { name: 'Vic', uid: 'vic', at: 1 }, lastJoin: 'c' }));
ok('someone joins under a new name', () => updateDoc(group('new'), {
  memberUids: arrayUnion('new'), 'members.e': { name: 'New', uid: 'new', at: 3 }, lastJoin: 'e',
}));
ok('someone joins by claiming a name', () => updateDoc(group('new'), {
  memberUids: arrayUnion('new'), 'members.d': { name: 'Dev', uid: 'new', at: 2 }, lastJoin: 'd',
}));
ok('a member leaves', () => updateDoc(group('mem'), {
  'members.b': { name: 'Mem', uid: null, at: null, removed: 'mem', left: true },
  memberUids: arrayRemove('mem'), removedUids: arrayUnion('mem'), lastLeft: 'b',
}));
ok('a member renames the group and changes its scene',
  () => updateDoc(group('mem'), { name: 'Goa' }), () => updateDoc(group('mem'), { scene: 'none' }));

// Settling together
ok('a member sets and changes who settles together',
  () => updateDoc(group('mem'), { units: { a: 'u', b: 'u' } }), () => updateDoc(group('mem'), { units: {} }),
  () => setDoc(doc(as('mem'), 'groups/g/log/u'), { kind: 'units', names: ['Own and Mem'], by: 'mem', at: 1 }));
no('an outsider cannot set who settles together', () => updateDoc(group('out'), { units: { a: 'u' } }));
no('who settles together must be a map', () => updateDoc(group('mem'), { units: 'all' }));

// A flat's monthly bills
ok('a member sets the monthly bills',
  () => updateDoc(group('mem'), { bills: { r: { name: 'Rent', amount: 100 } } }),
  () => setDoc(doc(as('mem'), 'groups/g/log/m'), { kind: 'bills', names: ['Rent 1.00'], by: 'mem', at: 1 }));
no('an outsider cannot set the monthly bills', () => updateDoc(group('out'), { bills: {} }));
no('monthly bills must be a map', () => updateDoc(group('mem'), { bills: 'rent' }));
no('monthly bills stop at 20', () => updateDoc(group('mem'), { bills: Object.fromEntries(Array.from({ length: 21 }, (_, i) => [`b${i}`, {}])) }));

// Trip or flat
ok('a member sets what the group is for',
  () => updateDoc(group('mem'), { kind: 'flat' }),
  () => setDoc(doc(as('mem'), 'groups/g/log/k'), { kind: 'type', name: 'flat', was: 'trip', by: 'mem', at: 1 }));
no('an outsider cannot set what the group is for', () => updateDoc(group('out'), { kind: 'flat' }));
no('a group is only a trip or a flat', () => updateDoc(group('mem'), { kind: 'club' }));

// People: what must be refused
for (const who of ['mem', 'own']) {
  no(`${who} cannot take over a name`, () => updateDoc(group(who), { 'members.c.uid': who }));
  no(`${who} cannot wipe the list`, () => updateDoc(group(who), { members: {} }));
  no(`${who} cannot unlink someone's account`, () => updateDoc(group(who), { 'members.c.uid': null }));
}
no('a member cannot delete a joined person', () => updateDoc(group('mem'), { 'members.c': deleteField() }));
no('a member cannot rename another joined person', () => updateDoc(group('mem'), { 'members.c.name': 'X' }));
no('a member cannot remove a joined person', () => updateDoc(group('mem'), {
  'members.c': { name: 'Vic', uid: null, at: 1, removed: 'vic' },
  memberUids: arrayRemove('vic'), removedUids: arrayUnion('vic'),
}));
no('a new name cannot carry an account', () => updateDoc(group('mem'), { 'members.e': { name: 'Eve', uid: 'vic' } }));
no('two names cannot change at once', () => updateDoc(group('mem'), { 'members.d': deleteField(), 'members.b.name': 'X' }));
no('joining cannot rename the claimed name', () => updateDoc(group('new'), {
  memberUids: arrayUnion('new'), 'members.d': { name: 'Boss', uid: 'new', at: 2 }, lastJoin: 'd',
}));

// Expenses
ok('a bill that adds up', () => setDoc(expense('mem'), bill()));
ok('a bill with several payers', () => setDoc(expense('mem'), bill({ payers: { a: 60, b: 40 } })));
ok('a payment', () => setDoc(expense('mem'), bill({ type: 'payment', desc: '', mode: 'exact', splits: { c: 100 } })));
no('shares above the amount', () => setDoc(expense('mem'), bill({ splits: { c: 999 } })));
no('shares below the amount', () => setDoc(expense('mem'), bill({ splits: { a: 10, c: 10 } })));
no('a negative share', () => setDoc(expense('mem'), bill({ splits: { a: -5, c: 105 } })));
no('a text share', () => setDoc(expense('mem'), bill({ splits: { a: 50, c: 'x' } })));
no('a fraction of a paisa', () => setDoc(expense('mem'), bill({ splits: { a: 50.5, c: 49.5 } })));
no('payers that do not add up', () => setDoc(expense('mem'), bill({ payers: { a: 60, b: 60 } })));

// The largest group there can be, to stay inside what rules are allowed to work out.
test('a negative share is refused for up to 20 people', async () => {
  const ids = Array.from({ length: 20 }, (_, i) => `p${i}`);
  await env.withSecurityRulesDisabled((c) => updateDoc(doc(c.firestore(), 'groups/g'), {
    members: Object.fromEntries(ids.map((id) => [id, { name: id, uid: null }])),
  }));
  const splits = { ...Object.fromEntries(ids.map((id) => [id, 5])), p19: -5, p18: 15 };
  await assertFails(setDoc(expense('mem'), bill({ paidBy: 'p0', splits })));
});

for (const n of [10, 11, 20, 21, 49, 50]) {
  test(`a bill shared and paid by ${n} people saves`, async () => {
    const ids = Array.from({ length: n }, (_, i) => `p${i}`);
    await env.withSecurityRulesDisabled((c) => updateDoc(doc(c.firestore(), 'groups/g'), {
      members: Object.fromEntries(ids.map((id) => [id, { name: id, uid: null }])),
    }));
    const all = Object.fromEntries(ids.map((id) => [id, 2]));
    const big = bill({ amount: 2 * n, paidBy: 'p0', splits: all, payers: all, shares: all, payersPct: all, category: 'food', photo: 1 });
    await assertSucceeds(setDoc(expense('mem'), big));
    await assertSucceeds(updateDoc(expense('mem'), { desc: 'Lunch' }));
    await assertFails(setDoc(expense('mem', 'm'), { ...big, amount: 2 * n + 1 }));
  });
}
