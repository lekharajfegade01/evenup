/** Expenses already sorted by date, as one group per date with its total. */
export function byDay(expenses) {
  const days = [];
  for (const e of expenses) {
    if (days.at(-1)?.date !== e.date) days.push({ date: e.date, rows: [], total: 0 });
    const day = days.at(-1);
    day.rows.push(e);
    day.total += e.amount;
  }
  return days;
}
