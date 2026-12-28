// All amounts are whole numbers of the smallest unit (paise, cents) so nothing is lost to rounding.

/** "1,234.5" -> 123450. Returns null if it isn't a plain amount with up to 2 decimals. */
export function parseAmount(text) {
  const clean = String(text).replace(/\s/g, '')
    // Much of Europe types 12.50 as 12,50. A comma between thousands always has three digits after it.
    .replace(/^([\d.]*),(\d{1,2})$/, (_, whole, frac) => `${whole.replace(/\.(?=\d{3}(\.|$))/g, '')}.${frac}`)
    .replace(/,/g, '');
  if (!/^(\d{1,9}(\.\d{0,2})?|\.\d{1,2})$/.test(clean)) return null;
  const [whole, frac = ''] = clean.split('.');
  return Number(whole || 0) * 100 + Number(frac.padEnd(2, '0'));
}

/**
 * What a number box may hold while it's being typed in: digits, commas and one point with up to 2 decimals.
 * Letters and signs are dropped, also from what is pasted. Anything else leaves the box as it was.
 */
export function typedAmount(text, before = '') {
  const clean = String(text).replace(/[^\d.,]/g, '');
  return /^\d{0,9}(\.\d{0,2})?$/.test(clean.replace(/,/g, '')) ? clean : before;
}

export const toInput = (cents) => (cents % 100 ? (cents / 100).toFixed(2) : String(cents / 100));

export const sum = (obj) => Object.values(obj).reduce((a, b) => a + b, 0);

/** Equal shares; leftover units go one each to the first people. */
export function splitEqual(total, ids) {
  const base = Math.floor(total / ids.length);
  const extra = total - base * ids.length;
  return Object.fromEntries(ids.map((id, i) => [id, base + (i < extra ? 1 : 0)]));
}

/**
 * Divides an amount in proportion: percentages, or shares such as 2 for a couple and 1 for a single.
 * Leftover units go to those who lost most to rounding down.
 */
export function splitParts(total, parts) {
  const whole = sum(parts);
  const rows = Object.entries(parts).map(([id, p]) => {
    const raw = total * p;
    return { id, share: Math.floor(raw / whole), rest: raw % whole };
  });
  let left = total - rows.reduce((a, r) => a + r.share, 0);
  for (const r of [...rows].sort((a, b) => b.rest - a.rest)) {
    if (left <= 0) break;
    r.share += 1;
    left -= 1;
  }
  return Object.fromEntries(rows.map((r) => [r.id, r.share]));
}

/** Who put in how much. Only a bill paid by several people lists them; `paidBy` is then the biggest payer. */
export const payersOf = (e) => e.payers ?? { [e.paidBy]: e.amount };
export const paidOf = (e, id) => payersOf(e)[id] ?? 0;

/** True when nobody owes anything any more. */
export const isEven = (entries) => Object.values(balances([], entries)).every((v) => v === 0);

/** What each person paid, their share of the expenses, and the payments they sent and received. */
export function personTotals(ids, entries) {
  const people = Object.fromEntries(ids.map((id) => [id, { paid: 0, share: 0, sent: 0, received: 0 }]));
  for (const e of entries) {
    const expense = e.type === 'expense';
    for (const [id, v] of Object.entries(payersOf(e))) people[id][expense ? 'paid' : 'sent'] += v;
    for (const [id, v] of Object.entries(e.splits)) people[id][expense ? 'share' : 'received'] += v;
  }
  return people;
}

/** Positive = is owed money, negative = owes. A payment is an entry whose only share is the receiver's. */
export function balances(memberIds, entries) {
  const bal = Object.fromEntries(memberIds.map((id) => [id, 0]));
  for (const e of entries) {
    for (const [id, paid] of Object.entries(payersOf(e))) bal[id] = (bal[id] ?? 0) + paid;
    for (const [id, share] of Object.entries(e.splits)) bal[id] = (bal[id] ?? 0) - share;
  }
  return bal;
}

/** Up to n-1 payments: biggest debtor pays biggest creditor until everyone is at zero. */
function settleGreedy(people) {
  const debt = people.filter((p) => p.v < 0).map((p) => ({ id: p.id, v: -p.v }));
  const cred = people.filter((p) => p.v > 0).map((p) => ({ ...p }));
  const out = [];
  while (debt.length && cred.length) {
    debt.sort((a, b) => b.v - a.v);
    cred.sort((a, b) => b.v - a.v);
    const amount = Math.min(debt[0].v, cred[0].v);
    out.push({ from: debt[0].id, to: cred[0].id, amount });
    debt[0].v -= amount;
    cred[0].v -= amount;
    if (!debt[0].v) debt.shift();
    if (!cred[0].v) cred.shift();
  }
  return out;
}

/**
 * Fewest payments that clear every balance. A set of k people whose balances cancel needs k-1
 * payments, so the best plan divides everyone into as many self-cancelling sets as possible.
 * Exact up to 14 people with open balances; beyond that it falls back to the greedy plan.
 */
export function settlePlan(bal) {
  const people = Object.entries(bal).filter(([, v]) => v !== 0).map(([id, v]) => ({ id, v }));
  const n = people.length;
  if (n > 14) return settleGreedy(people);

  const size = 1 << n;
  const total = new Float64Array(size);
  const sets = new Int8Array(size);
  const last = new Int8Array(size);
  for (let mask = 1; mask < size; mask++) {
    const low = 31 - Math.clz32(mask & -mask);
    total[mask] = total[mask & (mask - 1)] + people[low].v;
    let best = -1;
    for (let i = 0; i < n; i++) {
      if (mask & (1 << i) && sets[mask ^ (1 << i)] > best) {
        best = sets[mask ^ (1 << i)];
        last[mask] = i;
      }
    }
    sets[mask] = best + (total[mask] === 0 ? 1 : 0);
  }

  // Removing people in the recorded order passes through zero exactly at each set boundary.
  const plan = [];
  let group = [];
  for (let mask = size - 1; mask; ) {
    const i = last[mask];
    group.push(people[i]);
    mask ^= 1 << i;
    if (total[mask] === 0) {
      plan.push(...settleGreedy(group));
      group = [];
    }
  }
  return plan;
}
