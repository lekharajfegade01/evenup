import { describe, expect, it } from 'vitest';
import { clearInvites, declineInvite, inviteContact, listContacts, listInvites } from './contacts.js';

const me = { name: 'Me', uid: 'me' };
const group = (id, createdAt, members) => ({ id, name: id, createdAt, members: { m0: me, ...members } });
const person = (name, uid = null) => ({ name, uid });
const doc = (id, o) => ({ id, by: 'me', byName: 'Me', uids: ['me'], groups: {}, createdAt: 1, ...o });
const show = (list) => list.map((c) => `${c.name}: ${c.groups.map((g) => g.name).join(', ')}`);

describe('contacts', () => {
  it('lists 10 people from 3 overlapping groups once each', () => {
    const p = (n) => person(`P${n}`, n % 2 ? `u${n}` : null);
    const pick = (...ns) => Object.fromEntries(ns.map((n) => [`x${n}`, p(n)]));
    const list = listContacts([], [group('A', 1, pick(0, 1, 2, 3)), group('B', 2, pick(2, 3, 4, 5, 6)), group('C', 3, pick(3, 6, 7, 8, 9))], 'me');
    expect(list).toHaveLength(10);
    expect(show(list).slice(2, 4)).toEqual(['P2: B, A', 'P3: C, B, A']);
  });

  it('knows when someone was added, and to which group they have not come yet', () => {
    const at = (name, uid, when) => ({ name, uid, at: when });
    const [c] = listContacts([doc('c1', { name: 'Ravi', createdAt: 50, groups: { A: { name: 'A', mid: 'm1', by: 'me' } } })],
      [group('A', 1, { m1: at('Ravi', 'r1', 70) }), group('B', 2, { m1: at('Ravi', null, 90) }), group('C', 3, { m1: person('Ravi') })], 'me');
    expect(c.at).toBe(50);
    expect(c.groups).toMatchObject([
      { id: 'C', name: 'C', joined: false, at: null }, { id: 'B', name: 'B', joined: false, at: 90 }, { id: 'A', name: 'A', joined: true, at: 70 }]);
  });

  it('does not take a joined stranger for a saved contact with the same name', () => {
    const list = listContacts([doc('c1', { name: 'Ravi' })], [group('A', 1, { m1: person('Ravi', 'r1') })], 'me');
    expect(list.map((c) => [c.id, c.uid])).toEqual([['c1', null], [null, 'r1']]);
  });

  it('shows someone once when both added each other, and knows both records', () => {
    const list = listContacts([
      doc('c1', { name: 'Ravi', uids: ['me', 'r1'] }),
      doc('c2', { name: 'Mee', by: 'r1', byName: 'Ravi K', uids: ['r1', 'me'], createdAt: 2 }),
    ], [], 'me');
    expect(list.map((c) => [c.name, c.id, c.ids])).toEqual([['Ravi', 'c1', ['c1', 'c2']]]);
  });

  it('leaves out the user and removed people', () => {
    expect(listContacts([], [group('A', 1, { m1: { name: 'Gone', uid: null, removed: true } })], 'me')).toEqual([]);
  });

  it('keeps two people with the same name apart when they share a group or are ambiguous', () => {
    const a = group('A', 1, { m1: person('Ravi', 'r1'), m2: person('Ravi', 'r2') });
    const b = group('B', 2, { m1: person('ravi') });
    expect(show(listContacts([], [a, b], 'me')).sort()).toEqual(['Ravi: A', 'Ravi: A', 'ravi: B']);
  });

  it('recognises a contact who joined through a group link under another name', () => {
    const saved = doc('c1', { name: 'Ravi', groups: { A: { name: 'A', mid: 'm1', by: 'me' } } });
    const [c, ...rest] = listContacts([saved], [group('A', 1, { m1: person('Ravi K', 'r1') })], 'me');
    expect(rest).toEqual([]);
    expect(c).toMatchObject({ id: 'c1', name: 'Ravi', uid: 'r1', linked: false, via: 'A' });
  });

  it('merges two records of the same person, preferring the shared one', () => {
    const list = listContacts([
      doc('c1', { name: 'Ravi', groups: { A: { name: 'A', mid: 'm1', by: 'me' } } }),
      doc('c2', { by: 'r1', byName: 'Ravi K', name: 'Me', uids: ['r1', 'me'], createdAt: 5 }),
    ], [group('A', 1, { m1: person('Ravi', 'r1') })], 'me');
    expect(list).toHaveLength(1);
    expect(list[0]).toMatchObject({ id: 'c2', name: 'Ravi K', linked: true });
  });

  it('shows invitations from others only, and only to groups the user is not in', () => {
    const docs = [doc('c1', { by: 'r1', byName: 'Ravi', name: 'Me', uids: ['r1', 'me'], groups: {
      A: { name: 'Goa', mid: 'm1', by: 'r1' }, B: { name: 'Flat', mid: 'm2', by: 'r1' }, C: { name: 'Mine', mid: 'm3', by: 'me' } } })];
    expect(listInvites(docs, [group('B', 1, {})], 'me')).toEqual([{ cid: 'c1', gid: 'A', mid: 'm1', group: 'Goa', from: 'Ravi' }]);
  });

  it('keeps a no to an invite where the sender can see it, and lets them ask again', () => {
    let docs = [doc('c1', { by: 'r1', byName: 'Ravi', name: 'Me', uids: ['r1', 'me'], groups: {
      A: { name: 'Goa', mid: 'm1', by: 'r1' }, C: { name: 'Mine', mid: 'm3', by: 'me' } } })];
    const store = { updateContact: async (id, patch) => {
      docs = docs.map((d) => {
        if (d.id !== id) return d;
        const groups = { ...d.groups };
        for (const [path, v] of Object.entries(patch)) {
          if (v) groups[path.slice(7)] = v;
          else delete groups[path.slice(7)];
        }
        return { ...d, groups };
      });
    } };
    const ravis = { ...group('A', 1, { m1: person('Me') }), members: { m0: { name: 'Ravi', uid: 'r1' }, m1: person('Me') } };
    const seenByRavi = () => listContacts(docs, [ravis], 'r1')[0].groups[0].declined;
    expect(seenByRavi()).toBe(false);
    declineInvite(store, docs, 'me', 'A');
    expect(listInvites(docs, [], 'me')).toEqual([]);
    expect(seenByRavi()).toBe(true);
    inviteContact(store, { name: 'Ravi', uid: 'r1' }, { id: 'c1', uid: 'me', linked: true }, [{ id: 'A', name: 'Goa', mid: 'm1' }]);
    expect(listInvites(docs, [], 'me')).toHaveLength(1);
    expect(seenByRavi()).toBe(false);
    clearInvites(store, docs, 'me', 'A');
    clearInvites(store, docs, 'me', 'C'); // the user's own invites to others stay
    expect(Object.keys(docs[0].groups)).toEqual(['C']);
  });

  it('makes, links or updates the shared record as needed', () => {
    const calls = [];
    const store = { addContact: (d) => calls.push(['add', d]), updateContact: (id, p) => calls.push([id, p]) };
    const place = [{ id: 'B', name: 'Flat', mid: 'm5' }];
    const entry = { name: 'Flat', mid: 'm5', by: 'me' };
    inviteContact(store, me, { id: null, uid: 'r1', linked: false, via: 'A', name: 'Ravi' }, place);
    inviteContact(store, me, { id: 'c1', uid: 'r1', linked: false, via: 'A', name: 'Ravi' }, place);
    inviteContact(store, me, { id: 'c1', uid: 'r1', linked: true, via: 'A', name: 'Ravi' }, place);
    expect(calls[0][1]).toMatchObject({ uids: ['me', 'r1'], via: 'A', groups: { B: entry }, byName: 'Me' });
    expect(calls[1]).toEqual(['c1', { 'groups.B': entry, uids: ['me', 'r1'], via: 'A' }]);
    expect(calls[2]).toEqual(['c1', { 'groups.B': entry }]);
  });
});
