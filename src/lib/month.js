/** The days of `month` a bill falls on, for the calendar. A monthly bill with no fixed date falls on none. */
export function daysDue(bill, month) {
  if (!timesIn(bill, month)) return [];
  if (bill.every === 'day' || bill.every === 'week') return comesOn(bill, month);
  const date = dueDate(bill, month);
  return date ? [Number(date.slice(8))] : [];
}

/** A monthly group's money: the bills that come round again, and everything else. */

const same = (a, b) => a.trim().toLowerCase() === b.trim().toLowerCase();

export const monthOf = (date) => date.slice(0, 7);

/** The month `by` places after this one, or before it. Months are written "2026-12". */
export function addMonths(month, by) {
  const [y, m] = month.split('-').map(Number);
  const n = y * 12 + (m - 1) + by;
  return `${Math.floor(n / 12)}-${String((n % 12) + 1).padStart(2, '0')}`;
}

export const lastDay = (month) => {
  const [y, m] = month.split('-').map(Number);
  return `${month}-${new Date(Date.UTC(y, m, 0)).getUTCDate()}`;
};

export const EVERY = [['day', 'Daily'], ['week', 'Weekly'], ['month', 'Monthly'], ['year', 'Yearly']];
export const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

const whole = (v, from, to) => Number.isInteger(v) && v >= from && v <= to;
/** A day of the year, written "03-10". */
const isYearDay = (v) => typeof v === 'string' && /^(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(v);

/**
 * How often a bill comes and when. `due` is a weekday (0 is Sunday) for a weekly bill, a day of the month
 * for a monthly one, if it has one, and "03-10" for a yearly one. Bills saved without this are monthly.
 * `from` is the date it starts, "2026-12-15", and `to` the last date it runs. Without them it has no start or end.
 */
function repeatOf({ every, due }) {
  if (every === 'day') return { every };
  if (every === 'week') return { every, due: whole(due, 0, 6) ? due : 1 };
  if (every === 'year' && isYearDay(due)) return { every, due };
  return whole(due, 1, 31) ? { every: 'month', due } : { every: 'month' };
}

const isDate = (v) => /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(v);

/** The group's bills, biggest first. Anything not saved as this app saves it is left out. */
export const billsOf = (group) => Object.entries(group.bills ?? {})
  .filter(([, b]) => typeof b?.name === 'string' && b.name.trim() && Number.isInteger(b.amount) && b.amount > 0)
  .map(([id, b]) => ({ id, name: b.name, amount: b.amount, ...repeatOf(b), ...(isDate(b.from) && { from: b.from }), ...(isDate(b.to) && { to: b.to }) }))
  .sort((a, b) => b.amount - a.amount || a.name.localeCompare(b.name));

/** The days of `month` a daily or weekly bill comes on, none before the day it starts or after the day it ends. */
function comesOn(bill, month) {
  const start = bill.from?.startsWith(month) ? Number(bill.from.slice(8)) : 1;
  const end = bill.to?.startsWith(month) ? Number(bill.to.slice(8)) : 31;
  const first = new Date(`${month}-01T00:00Z`).getUTCDay();
  return [...Array(Number(lastDay(month).slice(8))).keys()].map((d) => d + 1)
    .filter((d) => d >= start && d <= end && (bill.every === 'day' || (first + d - 1) % 7 === bill.due));
}

/**
 * How many times a bill comes in a month: its days, its weekdays, or once. A yearly bill comes only in its month.
 * A monthly or yearly bill counts in the whole month it starts in, and the whole month it ends in.
 */
export function timesIn(bill, month) {
  if (bill.from && month < monthOf(bill.from)) return 0;
  if (bill.to && month > monthOf(bill.to)) return 0;
  if (bill.every === 'year') return bill.due.slice(0, 2) === month.slice(5) ? 1 : 0;
  return bill.every === 'day' || bill.every === 'week' ? comesOn(bill, month).length : 1;
}

/** The date in `month` that a monthly or yearly bill is due, or nothing. The 31st is the last day of a shorter month. */
export function dueDate(bill, month) {
  const day = bill.every === 'year' ? Number(bill.due.slice(3)) : bill.every === 'day' || bill.every === 'week' ? 0 : bill.due;
  return day ? `${month}-${String(Math.min(day, Number(lastDay(month).slice(8)))).padStart(2, '0')}` : undefined;
}

/** A bill is paid in a month by an expense of that month with the same name. `rows` are newest first. */
export function monthView(rows, bills, month, mine) {
  const inMonth = rows.filter((e) => monthOf(e.date) === month);
  const expenses = inMonth.filter((e) => e.type === 'expense');
  const used = new Set();
  const lines = bills.map((bill) => ({ ...bill, times: timesIn(bill, month) })).filter((bill) => bill.times > 0).map((bill) => {
    const paid = expenses.find((e) => !used.has(e.id) && same(e.desc, bill.name));
    if (paid) used.add(paid.id);
    return { ...bill, paid };
  });
  return {
    total: expenses.reduce((t, e) => t + e.amount, 0),
    share: expenses.reduce((t, e) => t + mine.reduce((s, id) => s + (e.splits[id] ?? 0), 0), 0),
    bills: lines,
    other: expenses.filter((e) => !used.has(e.id)),
    payments: inMonth.filter((e) => e.type === 'payment'),
  };
}

/** The last time a bill was paid, to fill the form in the same way again, if everyone on it is still here. */
export function lastPaid(rows, name, members) {
  const last = rows.find((e) => e.type === 'expense' && same(e.desc, name));
  if (!last) return undefined;
  const on = [last.paidBy, ...Object.keys(last.payers ?? {}), ...Object.keys(last.splits)];
  return on.every((id) => members[id] && !members[id].removed) ? last : undefined;
}
