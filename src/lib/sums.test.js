import { describe, expect, it } from 'vitest';
import { balances, personTotals, splitEqual, splitParts, sum } from './money.js';
import { monthView } from './month.js';
import { asOne, settle } from './units.js';

// The same "random" groups on every run.
let seed = 1;
const roll = (n) => (seed = (seed * 48271) % 2147483647) % n;
const pay = (p) => ({ type: 'payment', date: '2026-12-02', paidBy: p.from, amount: p.amount, splits: { [p.to]: p.amount } });

describe('sums over many made-up groups', () => {
  it('always add up and always settle', () => {
    for (let run = 0; run < 500; run++) {
      const ids = Array.from({ length: 2 + roll(9) }, (_, i) => `p${i}`);
      const units = Object.fromEntries(ids.filter(() => roll(2)).map((id) => [id, `u${roll(3)}`]));
      const entries = Array.from({ length: 1 + roll(12) }, (_, n) => {
        const amount = 1 + roll(5000000);
        const who = ids.filter((_, i) => i === n % ids.length || roll(2));
        const splits = roll(2) ? splitEqual(amount, who) : splitParts(amount, Object.fromEntries(who.map((id) => [id, 1 + roll(500)])));
        expect(sum(splits)).toBe(amount);
        return { id: `e${n}`, type: 'expense', desc: 'x', date: '2026-12-01', paidBy: ids[roll(ids.length)], amount, splits };
      });
      const spent = entries.reduce((t, e) => t + e.amount, 0);
      const bal = balances(ids, entries);
      expect(sum(bal)).toBe(0);
      const { plan, together } = settle(bal, units);
      for (const p of plan) expect(Number.isInteger(p.amount) && p.amount > 0).toBe(true);
      const after = settle(balances(ids, [...entries, ...plan.map(pay)]), units);
      expect(after.plan).toEqual([]);
      expect(Object.values(after.net).every((v) => v === 0)).toBe(true);
      const shown = Object.values(asOne(personTotals(ids, entries), together));
      expect(shown.reduce((t, p) => t + p.paid, 0)).toBe(spent);
      expect(shown.reduce((t, p) => t + p.share, 0)).toBe(spent);
      const month = monthView(entries, [], '2026-12', ids);
      expect([month.total, month.share]).toEqual([spent, spent]);
    }
  });
});
