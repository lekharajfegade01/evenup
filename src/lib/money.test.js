import { describe, expect, it } from 'vitest';
import { balances, isEven, parseAmount, personTotals, settlePlan, splitEqual, splitParts, sum, toInput, typedAmount } from './money.js';

const apply = (bal, plan) => {
  const out = { ...bal };
  for (const p of plan) {
    out[p.from] += p.amount;
    out[p.to] -= p.amount;
  }
  return out;
};

describe('parseAmount', () => {
  it.each([['12', 1200], ['1,234.5', 123450], ['0.07', 7], ['.5', 50], ['19.99', 1999], ['5.', 500]])(
    '%s', (text, cents) => expect(parseAmount(text)).toBe(cents));
  it.each([['12,50', 1250], ['12,5', 1250], [',50', 50], ['1.234,50', 123450], ['1.234.567,8', 123456780], ['12,', 1200]])(
    '%s, with a comma as the decimal mark', (text, cents) => expect(parseAmount(text)).toBe(cents));
  it.each([['1,234', 123400], ['1,00,000', 10000000], ['12,34,567.89', 123456789]])(
    '%s, with commas between thousands', (text, cents) => expect(parseAmount(text)).toBe(cents));
  it.each(['', '.', ',', '-5', '1.234', 'abc', '1e5', '12.3.4', '12.5,0', '1,2,3.4.5'])('rejects "%s"', (t) => expect(parseAmount(t)).toBeNull());
  it('round-trips through the input format', () => {
    for (const c of [0, 1, 10, 99, 100, 1999, 123450]) expect(parseAmount(toInput(c))).toBe(c);
  });
});

describe('splits always add up to the total', () => {
  it('equal', () => {
    expect(splitEqual(1000, ['a', 'b', 'c'])).toEqual({ a: 334, b: 333, c: 333 });
    for (let t = 1; t < 200; t++) for (let n = 1; n < 8; n++)
      expect(sum(splitEqual(t, [...'abcdefgh'].slice(0, n)))).toBe(t);
  });
  it('percent', () => {
    expect(splitParts(10000, { a: 5000, b: 3000, c: 2000 })).toEqual({ a: 5000, b: 3000, c: 2000 });
    for (let t = 1; t < 500; t++) expect(sum(splitParts(t, { a: 3333, b: 3333, c: 3334 }))).toBe(t);
  });
  it('shares: a couple counts as 2', () => {
    expect(splitParts(90000, { couple: 200, single: 100 })).toEqual({ couple: 60000, single: 30000 });
    for (let t = 1; t < 500; t++) expect(sum(splitParts(t, { a: 200, b: 100, c: 150, d: 50 }))).toBe(t);
    expect(sum(splitParts(99999999999, { a: 10000, b: 9999, c: 1 }))).toBe(99999999999); // the largest sums allowed
  });
});

describe('balances', () => {
  it('handles expenses and payments', () => {
    const entries = [
      { paidBy: 'a', amount: 3000, splits: { a: 1000, b: 1000, c: 1000 } },
      { paidBy: 'b', amount: 1000, splits: { a: 1000 } }, // b pays a back
    ];
    expect(balances(['a', 'b', 'c'], entries)).toEqual({ a: 1000, b: 0, c: -1000 });
  });
  it('credits everyone who paid part of a bill', () => {
    const bill = { type: 'expense', amount: 90000, paidBy: 'a', payers: { a: 60000, b: 30000 }, splits: { a: 30000, b: 30000, c: 30000 } };
    expect(balances(['a', 'b', 'c'], [bill])).toEqual({ a: 30000, b: 0, c: -30000 });
    const people = personTotals(['a', 'b', 'c'], [bill]);
    expect([people.a.paid, people.b.paid, people.c.paid]).toEqual([60000, 30000, 0]);
  });
});

describe('settlePlan', () => {
  it('returns nothing when settled', () => expect(settlePlan({ a: 0, b: 0 })).toEqual([]));
  it('finds the minimum where the greedy plan would not', () => {
    // {a,d,e} and {b,c,f} cancel separately: 4 payments. Greedy pairs a with f first and needs 5.
    const bal = { a: 60, b: 50, c: 5, d: -40, e: -20, f: -55 };
    const plan = settlePlan(bal);
    expect(plan).toHaveLength(4);
    expect(Object.values(apply(bal, plan)).every((v) => v === 0)).toBe(true);
  });
  it('clears random groups, in at most n-1 payments', () => {
    for (let run = 0; run < 150; run++) {
      const n = 2 + (run % 16);
      const bal = {};
      for (let i = 0; i < n - 1; i++) bal['p' + i] = Math.round((Math.random() - 0.5) * 20) * 10;
      bal.z = -sum(bal);
      const plan = settlePlan(bal);
      expect(plan.every((p) => p.amount > 0 && p.from !== p.to)).toBe(true);
      expect(plan.length).toBeLessThan(n);
      expect(Object.values(apply(bal, plan)).every((v) => v === 0)).toBe(true);
    }
  });
});

describe('personTotals', () => {
  it('keeps payments apart from expenses and agrees with the balances', () => {
    const entries = [
      { type: 'expense', amount: 900, paidBy: 'a', splits: { a: 300, b: 300, c: 300 } },
      { type: 'payment', amount: 100, paidBy: 'b', splits: { a: 100 } },
    ];
    const people = personTotals(['a', 'b', 'c'], entries);
    expect(people.a).toEqual({ paid: 900, share: 300, sent: 0, received: 100 });
    expect(people.b).toEqual({ paid: 0, share: 300, sent: 100, received: 0 });
    const bal = balances(['a', 'b', 'c'], entries);
    for (const [id, p] of Object.entries(people)) expect(p.paid - p.share + p.sent - p.received).toBe(bal[id]);
  });
});

it('knows when everyone is settled up', () => {
  const dinner = { type: 'expense', amount: 900, paidBy: 'a', splits: { a: 300, b: 300, c: 300 } };
  const pay = (from) => ({ type: 'payment', amount: 300, paidBy: from, splits: { a: 300 } });
  expect(isEven([])).toBe(true);
  expect(isEven([dinner, pay('b')])).toBe(false);
  expect(isEven([dinner, pay('b'), pay('c')])).toBe(true);
});

it('lets only numbers be typed into a number box', () => {
  expect(typedAmount('12a', '12')).toBe('12');
  expect(typedAmount('abc')).toBe('');
  expect(typedAmount('-5e3')).toBe('53');
  expect(typedAmount('₹1,500.50')).toBe('1,500.50');
  expect(typedAmount('1.2.', '1.2')).toBe('1.2');
  expect(typedAmount('1.234', '1.23')).toBe('1.23');
  expect(typedAmount('12,5')).toBe('12,5');
  expect(typedAmount('')).toBe('');
});
