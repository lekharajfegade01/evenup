import { describe, expect, it } from 'vitest';
import { addMonths, billsOf, lastDay, lastPaid, monthView } from './month.js';

const expense = (id, date, desc, amount, splits = { a: amount }) => ({ id, type: 'expense', date, desc, amount, paidBy: 'a', splits });

describe('months', () => {
  it('steps across years', () => {
    expect(addMonths('2026-12', 1)).toBe('2027-01');
    expect(addMonths('2027-01', -1)).toBe('2026-12');
    expect(lastDay('2028-02')).toBe('2028-02-29');
    expect(lastDay('2026-12')).toBe('2026-12-31');
  });
});

describe('billsOf', () => {
  it('leaves out what is not a bill and puts the biggest first', () => {
    const bills = { w: { name: 'Wi-Fi', amount: 80000 }, r: { name: 'Rent', amount: 1800000 }, x: { name: '', amount: 5 }, y: { name: 'Bad', amount: '5' }, z: null };
    expect(billsOf({ bills }).map((b) => b.name)).toEqual(['Rent', 'Wi-Fi']);
    expect(billsOf({})).toEqual([]);
  });
});

describe('monthView', () => {
  const rows = [
    { id: 'p', type: 'payment', date: '2026-12-20', amount: 100, paidBy: 'b', splits: { a: 100 } },
    expense('2', '2026-12-10', 'Milk', 500, { a: 200, b: 300 }),
    expense('1', '2026-12-02', ' rent ', 1000, { a: 500, b: 500 }),
    expense('0', '2026-11-02', 'Rent', 900),
  ];
  const bills = [{ id: 'r', name: 'Rent', amount: 1000 }, { id: 'w', name: 'Wi-Fi', amount: 80 }];

  it('marks bills paid by name, only within the month', () => {
    const view = monthView(rows, bills, '2026-12', ['b']);
    expect(view.bills.map((b) => b.paid?.id)).toEqual(['1', undefined]);
    expect(view.other.map((e) => e.id)).toEqual(['2']);
    expect(view.payments.map((e) => e.id)).toEqual(['p']);
    expect([view.total, view.share]).toEqual([1500, 800]);
  });
  it('does not count one expense for two bills of the same name', () => {
    const twice = [{ id: 'm', name: 'Milk', amount: 1 }, { id: 'n', name: 'Milk', amount: 1 }];
    expect(monthView(rows, twice, '2026-12', ['a']).bills.map((b) => b.paid?.id)).toEqual(['2', undefined]);
  });
  it('copies the last time only while its people are still there', () => {
    expect(lastPaid(rows, 'RENT', { a: {}, b: {} }).id).toBe('1');
    expect(lastPaid(rows, 'Rent', { a: {}, b: { removed: true } })).toBeUndefined();
    expect(lastPaid(rows, 'Maid', { a: {} })).toBeUndefined();
  });
});
