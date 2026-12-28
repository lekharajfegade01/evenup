import { describe, expect, it } from 'vitest';
import { balances, splitEqual } from './money.js';
import { joinUnit, settle, splitUnit, oddShares } from './units.js';

const four = ['me', 'wife', 'friend', 'other'];
const bill = (paidBy, amount) => ({ type: 'expense', paidBy, amount, splits: splitEqual(amount, four) });
const trip = [bill('me', 6000), bill('friend', 1000)];
const units = { me: 'u', wife: 'u', friend: 'v', other: 'v' };
const pay = (p) => ({ type: 'payment', paidBy: p.from, amount: p.amount, splits: { [p.to]: p.amount } });

describe('settling together', () => {
  it('two couples need one payment', () => {
    const { plan, net } = settle(balances(four, trip), units);
    expect(plan).toEqual([{ from: 'other', to: 'me', amount: 2500 }]);
    expect(net).toEqual({ me: 2500, wife: 2500, friend: -2500, other: -2500 });
  });

  it('is settled once that payment is recorded', () => {
    const { plan } = settle(balances(four, trip), units);
    const after = settle(balances(four, [...trip, ...plan.map(pay)]), units);
    expect(after.plan).toEqual([]);
    expect(Object.values(after.net)).toEqual([0, 0, 0, 0]);
  });

  it('without units is settled person by person', () => {
    expect(settle(balances(four, trip)).plan).toHaveLength(3);
  });

  it('takes units of any size beside people on their own', () => {
    const ids = Array.from({ length: 10 }, (_, i) => `p${i}`);
    const entries = [{ type: 'expense', paidBy: 'p9', amount: 1000, splits: splitEqual(1000, ids) }];
    const { plan, together } = settle(balances(ids, entries), { p0: 'a', p1: 'a', p2: 'a', p3: 'b', p4: 'b' });
    expect(together.p0).toEqual(['p0', 'p1', 'p2']);
    expect(plan.map((p) => p.amount).sort((a, b) => a - b)).toEqual([100, 100, 100, 100, 200, 300]);
  });

  it('ignores a unit with only one person left in it', () => {
    expect(settle({ a: 5, b: -5 }, { a: 'u', gone: 'u' }).together).toEqual({});
  });

  it('can be changed', () => {
    expect(joinUnit({ a: 'u', b: 'u' }, ['b', 'c'], 'v')).toEqual({ b: 'v', c: 'v' });
    expect(splitUnit({ a: 'u', b: 'u', c: 'v', d: 'v' }, ['a', 'b'])).toEqual({ c: 'v', d: 'v' });
  });
});

it('points out shares that look like a mistake', () => {
  const units = { a: 'u', b: 'u' };
  expect(oddShares({ a: 200, b: 100, c: 100 }, units)).toEqual({ couple: ['a', 'b'] });
  expect(oddShares({ a: 200, c: 100 }, units)).toEqual({}); // listed as one name
  expect(oddShares({ a: 100, b: 100, c: 100 }, units)).toEqual({ same: true });
  expect(oddShares({ a: 300, b: 300 })).toEqual({ same: true });
  expect(oddShares({ a: 200, b: 100 })).toEqual({});
  expect(oddShares({ a: 100 })).toEqual({});
});
