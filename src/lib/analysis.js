import { categoryOf } from './categories.js';

export const PERIODS = { all: 'All time', month: 'This month', last: 'Last month', quarter: 'Last 3 months', year: 'This year' };

const pad = (n) => String(n).padStart(2, '0');
/** The month `by` months away from a day, as YYYY-MM. */
const month = (day, by = 0) => {
  const count = Number(day.slice(0, 4)) * 12 + Number(day.slice(5, 7)) - 1 + by;
  return `${Math.floor(count / 12)}-${pad((count % 12) + 1)}`;
};

/** Whether a day (YYYY-MM-DD) falls in a period, seen from `today`. */
export function inPeriod(day, period, today) {
  switch (period) {
    case 'month': return month(day) === month(today);
    case 'last': return month(day) === month(today, -1);
    case 'quarter': return month(day) >= month(today, -2) && month(day) <= month(today);
    case 'year': return day.slice(0, 4) === today.slice(0, 4);
    default: return true;
  }
}

/** Adds up `valueOf` for each key, biggest first, leaving out what comes to nothing. */
export function totalsBy(expenses, keyOf, valueOf) {
  const totals = new Map();
  for (const e of expenses) {
    const value = valueOf(e);
    if (!value) continue;
    const t = totals.get(keyOf(e)) ?? { value: 0, count: 0 };
    totals.set(keyOf(e), { value: t.value + value, count: t.count + 1 });
  }
  return [...totals].map(([key, t]) => ({ key, ...t })).sort((a, b) => b.value - a.value);
}

export const biggestOf = (expenses) => [...expenses].sort((a, b) => b.amount - a.amount || b.date.localeCompare(a.date)).slice(0, 5);

export const byCategory = (expenses, valueOf = (e) => e.amount) => totalsBy(expenses, categoryOf, valueOf);

const nextDay = (day) => new Date(Date.parse(`${day}T12:00Z`) + 86400000).toISOString().slice(0, 10);

/**
 * Spending over time, including the empty days, months or years in between: by day for up to a
 * month, by month for up to two years, by year beyond that. Keys are the start of the ISO date.
 */
export function overTime(expenses, valueOf = (e) => e.amount) {
  const days = expenses.filter((e) => valueOf(e)).map((e) => e.date).sort();
  if (!days.length) return [];
  const [first, last] = [days[0], days.at(-1)];
  const [size, next] = Date.parse(last) - Date.parse(first) <= 30 * 86400000 ? [10, nextDay]
    : month(first, 24) > month(last) ? [7, (m) => month(m, 1)]
    : [4, (y) => String(Number(y) + 1)];
  const totals = new Map(totalsBy(expenses, (e) => e.date.slice(0, size), valueOf).map((t) => [t.key, t.value]));
  const out = [];
  for (let key = first.slice(0, size); key <= last.slice(0, size); key = next(key)) out.push({ key, value: totals.get(key) ?? 0 });
  return out;
}
