import { describe, expect, it } from 'vitest';
import { balances } from './money.js';
import { samePerson } from './samePerson.js';

const bill = (more) => ({ id: 'x', type: 'expense', mode: 'equal', amount: 900, paidBy: 'a', splits: { a: 300, old: 300, b: 300 }, ...more });

describe('one person under two names', () => {
  it('moves what the old name paid and owes', () => {
    const [[, after]] = samePerson([bill({ paidBy: 'old', splits: { a: 450, old: 450 } })], 'old', 'new');
    expect(after).toMatchObject({ paidBy: 'new', mode: 'equal', splits: { a: 450, new: 450 } });
  });
  it('adds the two parts together when both were on it, and leaves others as they were', () => {
    const [[, after]] = samePerson([bill()], 'old', 'b');
    expect(after.splits).toEqual({ a: 300, b: 600 });
    expect(after.mode).toBe('exact');
  });
  it('makes two payers into one', () => {
    const [[, after]] = samePerson([bill({ paidBy: 'old', payers: { old: 500, b: 400 } })], 'old', 'b');
    expect(after.paidBy).toBe('b');
    expect(after.payers).toBeUndefined();
  });
  it('drops a payment between the two and skips what names neither', () => {
    const pay = { id: 'p', type: 'payment', mode: 'exact', amount: 100, paidBy: 'old', splits: { b: 100 } };
    expect(samePerson([pay], 'old', 'b')).toEqual([[pay, null]]);
    expect(samePerson([bill({ splits: { a: 900 } })], 'old', 'b')).toEqual([]);
  });
  it('keeps everyone else’s balance', () => {
    const rows = [bill(), bill({ paidBy: 'old' }), { type: 'payment', amount: 100, paidBy: 'b', splits: { old: 100 } }];
    const changes = new Map(samePerson(rows, 'old', 'b'));
    const next = rows.map((e) => (changes.has(e) ? changes.get(e) : e)).filter(Boolean);
    const was = balances(['a', 'b', 'old'], rows);
    expect(balances(['a', 'b'], next)).toEqual({ a: was.a, b: was.b + was.old });
  });
});
