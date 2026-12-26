import { expect, test } from 'vitest';
import { byDay } from './days.js';

const e = (id, date, amount) => ({ id, date, amount, type: 'expense' });

test('one group per date, in the order given', () => {
  const days = byDay([e('a', '2026-12-22', 300), e('b', '2026-12-22', 200), e('c', '2026-12-20', 900)]);
  expect(days.map((d) => [d.date, d.rows.map((r) => r.id), d.total])).toEqual([['2026-12-22', ['a', 'b'], 500], ['2026-12-20', ['c'], 900]]);
  expect(byDay([])).toEqual([]);
});
