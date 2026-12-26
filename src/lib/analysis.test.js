import { expect, it } from 'vitest';
import { byCategory, inPeriod, overTime } from './analysis.js';

const e = (date, amount, desc = 'Dinner', splits = {}) => ({ date, amount, desc, splits });

it('knows the periods, also around new year', () => {
  const on = (period, today, ...days) => days.map((d) => inPeriod(d, period, today));
  expect(on('month', '2026-01-10', '2026-01-31', '2025-12-31')).toEqual([true, false]);
  expect(on('last', '2026-01-10', '2025-12-31', '2025-12-01', '2026-01-01', '2025-11-30')).toEqual([true, true, false, false]);
  expect(on('quarter', '2026-01-10', '2025-11-01', '2025-10-31', '2026-01-31', '2026-02-01')).toEqual([true, false, true, false]);
  expect(on('year', '2026-01-10', '2026-12-31', '2025-12-31')).toEqual([true, false]);
  expect(on('all', '2026-01-10', '1999-01-01')).toEqual([true]);
});

it('adds up categories, for everyone or for one person', () => {
  const all = [e('2026-12-01', 500, 'Taxi', { a: 500 }), e('2026-12-01', 300, 'Lunch', { a: 100, b: 200 }), e('2026-12-02', 400, 'Dinner', { b: 400 })];
  expect(byCategory(all)).toEqual([{ key: 'food', value: 700, count: 2 }, { key: 'travel', value: 500, count: 1 }]);
  expect(byCategory(all, (x) => x.splits.b ?? 0)).toEqual([{ key: 'food', value: 600, count: 2 }]);
});

it('shows days, months or years, with the empty ones in between', () => {
  expect(overTime([])).toEqual([]);
  expect(overTime([e('2026-02-28', 5), e('2026-03-02', 7), e('2026-02-28', 1)]))
    .toEqual([{ key: '2026-02-28', value: 6 }, { key: '2026-03-01', value: 0 }, { key: '2026-03-02', value: 7 }]);
  expect(overTime([e('2025-11-20', 5), e('2026-01-02', 7)]).map((p) => p.key)).toEqual(['2025-11', '2025-12', '2026-01']);
  expect(overTime([e('2023-11-20', 5), e('2026-01-02', 7)]).map((p) => p.key)).toEqual(['2023', '2024', '2025', '2026']);
  expect(overTime([e('2024-01-31', 5), e('2025-12-01', 7)])).toHaveLength(24);
});
