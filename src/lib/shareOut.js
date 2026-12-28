import { splitEqual, splitParts, sum } from './money.js';

/**
 * Takes `gone` off every expense they have a share of, and gives that share to the people on it who are still
 * in the group, in proportion to what each already had. Returns `changes` as `[entry, after]` pairs and `extra`,
 * how much more each person's share comes to. What anyone paid, and every payment, stays as it is.
 */
export function shareOut(entries, gone, staying) {
  const changes = [];
  const extra = {};
  for (const entry of entries) {
    if (entry.type !== 'expense' || !(gone in entry.splits)) continue;
    const { [gone]: part, ...rest } = entry.splits;
    const takers = Object.fromEntries(Object.entries(rest).filter(([id]) => staying.includes(id)));
    const ids = Object.keys(takers);
    // With nobody left on it, there is no one to give it to.
    if (!ids.length) continue;

    const after = { ...entry };
    delete after.pct;
    delete after.shares;
    // Split equally between people who are all still here, it stays an equal split.
    if (entry.mode === 'equal' && ids.length === Object.keys(rest).length) {
      after.splits = splitEqual(entry.amount, ids);
    } else {
      const had = Object.values(takers);
      // Parts a paisa apart were equal before rounding: divide afresh, or the odd paise pile up.
      const level = Math.max(...had) - Math.min(...had) <= 1;
      after.splits = { ...rest, ...(level ? splitEqual : splitParts)(sum(takers) + part, level ? ids : takers) };
      after.mode = 'exact';
    }
    for (const id of ids) extra[id] = (extra[id] ?? 0) + after.splits[id] - rest[id];
    changes.push([entry, after]);
  }
  return { changes, extra };
}
