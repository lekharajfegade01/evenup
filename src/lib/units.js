// People who settle as one, such as a couple or a family. A group keeps them as `units`: member id -> unit id.
// It changes only who pays whom. Each expense, and each person's own paid and share, stay as they are.
import { settlePlan } from './money.js';

/**
 * From everyone's own balance:
 *  together: member id -> the ids of their unit, for those in one
 *  net: member id -> what their unit is owed or owes, or their own balance if they are on their own
 *  plan: the payments that settle up, each from one person to one person
 */
export function settle(bal, units = {}) {
  const found = {};
  for (const id of Object.keys(bal)) if (units[id]) (found[units[id]] ??= []).push(id);
  const together = {};
  for (const ids of Object.values(found)) if (ids.length > 1) for (const id of ids) together[id] = ids;

  const net = {};
  const combined = {}; // one balance for each unit, under its first person
  for (const id of Object.keys(bal)) {
    const ids = together[id] ?? [id];
    net[id] = ids.reduce((total, i) => total + bal[i], 0);
    combined[ids[0]] = net[id];
  }
  // A unit's payment is recorded against the one in it who owes most, or is owed most.
  const pick = (id, sign) => (together[id] ?? [id]).reduce((a, b) => (sign * bal[b] > sign * bal[a] ? b : a));
  const plan = settlePlan(combined).map((p) => ({ from: pick(p.from, -1), to: pick(p.to, 1), amount: p.amount }));
  return { together, net, plan };
}

/** The group's units, without anyone who has left or been removed. */
export const unitsOf = (group) =>
  Object.fromEntries(Object.entries(group.units ?? {}).filter(([id]) => group.members[id] && !group.members[id].removed));

/** Paid and share with each unit added up under its first person, to show it as one. */
export function asOne(people, together) {
  const out = {};
  for (const [id, p] of Object.entries(people)) {
    const row = (out[together[id]?.[0] ?? id] ??= {});
    for (const [key, v] of Object.entries(p)) row[key] = (row[key] ?? 0) + v;
  }
  return out;
}

/** Each unit once. */
export const unitList = (together) => [...new Set(Object.values(together))];

/** The units after `ids` are put together, taking them out of any they were in. A unit of one is dropped. */
export function joinUnit(units = {}, ids, unit) {
  const next = { ...units };
  for (const id of ids) next[id] = unit;
  const count = {};
  for (const u of Object.values(next)) count[u] = (count[u] ?? 0) + 1;
  return Object.fromEntries(Object.entries(next).filter(([, u]) => count[u] > 1));
}

export const splitUnit = (units = {}, ids) => Object.fromEntries(Object.entries(units).filter(([id]) => !ids.includes(id)));

/**
 * Shares that look like a mistake. `shares` is member id -> what was given them, only for those given something.
 *  couple: the ids of a couple who are each listed, yet one of them has more than 1, so may be counted twice
 *  same: everyone has the same number, which splits no differently from "Equally"
 * `one` is what a single share is stored as.
 */
export function oddShares(shares, units = {}, one = 100) {
  const listed = {};
  for (const id of Object.keys(shares)) if (units[id]) (listed[units[id]] ??= []).push(id);
  const couple = Object.values(listed).find((ids) => ids.length > 1 && ids.some((id) => shares[id] > one));
  if (couple) return { couple };
  const values = Object.values(shares);
  return values.length > 1 && values.every((v) => v === values[0]) ? { same: true } : {};
}
