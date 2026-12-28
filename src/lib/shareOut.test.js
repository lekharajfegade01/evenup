import { describe, expect, it } from 'vitest';
import { balances } from './money.js';
import { shareOut } from './shareOut.js';

const five = ['a', 'b', 'c', 'd', 'e'];
const dinner = { type: 'expense', mode: 'equal', amount: 1000000, paidBy: 'a', splits: { a: 200000, b: 200000, c: 200000, d: 200000, e: 200000 } };
const apply = (rows, changes) => rows.map((e) => new Map(changes).get(e) ?? e);

describe('sharing out the part of someone who left', () => {
  it('splits it equally among the rest', () => {
    const { changes, extra } = shareOut([dinner], 'e', ['a', 'b', 'c', 'd']);
    expect(changes[0][1]).toMatchObject({ mode: 'equal', splits: { a: 250000, b: 250000, c: 250000, d: 250000 } });
    expect(extra).toEqual({ a: 50000, b: 50000, c: 50000, d: 50000 });
  });
  it('ends up equal when two left, one after the other', () => {
    const first = apply([dinner], shareOut([dinner], 'e', ['a', 'b', 'c']).changes);
    expect(first[0].splits.d).toBe(200000);
    const last = apply(first, shareOut(first, 'd', ['a', 'b', 'c']).changes);
    const bal = balances(['a', 'b', 'c'], last);
    expect(Object.values(last[0].splits).reduce((x, y) => x + y)).toBe(1000000);
    expect(Math.abs(bal.b - bal.c)).toBeLessThanOrEqual(1);
    expect(Math.abs(bal.b + 333333)).toBeLessThanOrEqual(1);
  });
  it('keeps the proportion of shares', () => {
    const bill = { type: 'expense', mode: 'shares', amount: 400, paidBy: 'a', splits: { a: 200, b: 100, e: 100 }, shares: { a: 200, b: 100, e: 100 } };
    const [[, after]] = shareOut([bill], 'e', five.slice(0, 4)).changes;
    expect(after.splits).toEqual({ a: 267, b: 133 });
    expect(after.mode).toBe('exact');
    expect(after.shares).toBeUndefined();
  });
  it('leaves payments, and expenses that are theirs alone', () => {
    const pay = { type: 'payment', mode: 'exact', amount: 100, paidBy: 'a', splits: { e: 100 } };
    const own = { type: 'expense', mode: 'equal', amount: 100, paidBy: 'a', splits: { e: 100 } };
    expect(shareOut([pay, own], 'e', ['a']).changes).toEqual([]);
  });
});
