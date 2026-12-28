/** A flat's money, month by month: the bills that come round again, and everything else. */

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

/** The group's monthly bills, biggest first. Anything not saved as this app saves it is left out. */
export const billsOf = (group) => Object.entries(group.bills ?? {})
  .filter(([, b]) => typeof b?.name === 'string' && b.name.trim() && Number.isInteger(b.amount) && b.amount > 0)
  .map(([id, { name, amount }]) => ({ id, name, amount }))
  .sort((a, b) => b.amount - a.amount || a.name.localeCompare(b.name));

/** A bill is paid in a month by an expense of that month with the same name. `rows` are newest first. */
export function monthView(rows, bills, month, mine) {
  const inMonth = rows.filter((e) => monthOf(e.date) === month);
  const expenses = inMonth.filter((e) => e.type === 'expense');
  const used = new Set();
  const lines = bills.map((bill) => {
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
