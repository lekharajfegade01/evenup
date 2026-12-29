import { describe, expect, it } from 'vitest';
import { addMonths, billsOf, daysDue, dueDate, lastDay, lastPaid, monthView, timesIn } from './month.js';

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

describe('how often', () => {
  const bill = (every, due) => billsOf({ bills: { x: { name: 'X', amount: 6000, every, due } } })[0];

  it('counts the days and weekdays of the month', () => {
    expect(timesIn(bill('day'), '2027-01')).toBe(31);
    expect(timesIn(bill('day'), '2027-02')).toBe(28);
    expect(timesIn(bill('week', 1), '2027-02')).toBe(4); // Mondays
    expect(timesIn(bill('week', 5), '2027-01')).toBe(5); // Fridays
  });
  it('shows a yearly bill only in its month', () => {
    expect(timesIn(bill('year', '03-10'), '2027-03')).toBe(1);
    expect(timesIn(bill('year', '03-10'), '2027-04')).toBe(0);
    expect(monthView([], [bill('year', '03-10')], '2027-04', []).bills).toEqual([]);
  });
  it('keeps the due date inside the month', () => {
    expect(dueDate(bill('month', 31), '2027-02')).toBe('2027-02-28');
    expect(dueDate(bill('year', '03-10'), '2027-03')).toBe('2027-03-10');
    expect(dueDate(bill('month'), '2027-02')).toBeUndefined();
    expect(dueDate(bill('day'), '2027-02')).toBeUndefined();
  });
  it('takes a bill saved without it, or saved wrongly, as monthly', () => {
    expect(bill().every).toBe('month');
    expect(bill('year', '13-40').every).toBe('month');
    expect(bill('hourly', 99)).toEqual({ id: 'x', name: 'X', amount: 6000, every: 'month' });
  });
});


describe('start month and calendar', () => {
  const bill = (more) => billsOf({ bills: { x: { name: 'X', amount: 100, ...more } } })[0];

  it('leaves a bill out of the months before it starts', () => {
    const wifi = bill({ from: '2026-12-29' });
    expect(monthView([], [wifi], '2026-11', []).bills).toEqual([]);
    expect(monthView([], [wifi], '2026-12', []).bills).toHaveLength(1);
    expect(monthView([], [bill()], '2020-01', []).bills).toHaveLength(1);
    expect(bill({ from: 'soon' }).from).toBeUndefined();
  });
  it('stops a bill after it ends', () => {
    const wifi = bill({ due: 5, to: '2027-01-02' });
    expect(timesIn(wifi, '2027-01')).toBe(1);
    expect(timesIn(wifi, '2027-02')).toBe(0);
    expect(daysDue(bill({ every: 'day', from: '2026-12-10', to: '2026-12-12' }), '2026-12')).toEqual([10, 11, 12]);
    expect(daysDue(bill({ every: 'week', due: 1, to: '2026-12-15' }), '2026-12')).toEqual([7, 14]);
    expect(timesIn(bill({ every: 'year', due: '03-10', to: '2026-12-31' }), '2027-03')).toBe(0);
    expect(bill({ to: 'never' }).to).toBeUndefined();
  });
  it('puts each bill on its days', () => {
    expect(daysDue(bill({ every: 'day' }), '2027-02')).toHaveLength(28);
    expect(daysDue(bill({ every: 'week', due: 1 }), '2026-12')).toEqual([7, 14, 21, 28]);
    expect(daysDue(bill({ due: 31 }), '2027-02')).toEqual([28]);
    expect(daysDue(bill({ every: 'year', due: '03-10' }), '2027-03')).toEqual([10]);
    expect(daysDue(bill(), '2027-03')).toEqual([]);
    expect(daysDue(bill({ every: 'day', from: '2027-03-01' }), '2027-02')).toEqual([]);
  });
  it('counts a daily or weekly bill from the day it starts', () => {
    expect(timesIn(bill({ every: 'day', from: '2026-12-15' }), '2026-12')).toBe(17);
    expect(timesIn(bill({ every: 'day', from: '2026-12-15' }), '2027-01')).toBe(31);
    expect(daysDue(bill({ every: 'week', due: 1, from: '2026-12-15' }), '2026-12')).toEqual([21, 28]);
  });
});
