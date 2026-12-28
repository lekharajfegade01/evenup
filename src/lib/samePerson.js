// Two names in a group that turn out to be one person: the old name's expenses move to the other.

/** `parts` with what `from` had added to what `to` has. */
function moved(parts, from, to) {
  if (!parts || !(from in parts)) return parts;
  const { [from]: part, ...rest } = parts;
  return { ...rest, [to]: (rest[to] ?? 0) + part };
}

/**
 * What to do with each expense and payment that names `from`: `[entry, after]`, where `after` is null for a
 * payment between the two, which is now a payment to themselves. Nobody else's amounts change.
 */
export function samePerson(entries, from, to) {
  return entries.flatMap((entry) => {
    const paid = entry.paidBy === from || from in (entry.payers ?? {});
    if (!paid && !(from in entry.splits)) return [];
    const paidBy = entry.paidBy === from ? to : entry.paidBy;
    if (entry.type === 'payment' && paidBy === Object.keys(moved(entry.splits, from, to))[0]) return [[entry, null]];

    const after = { ...entry, paidBy };
    for (const key of ['splits', 'pct', 'shares', 'payers', 'payersPct']) {
      if (entry[key]) after[key] = moved(entry[key], from, to);
    }
    // Several payers who were only these two are now one.
    if (after.payers && Object.keys(after.payers).length < 2) {
      delete after.payers;
      delete after.payersPct;
    }
    // Both were on an equal split, so this person now has two parts of it.
    if (entry.mode === 'equal' && from in entry.splits && to in entry.splits) after.mode = 'exact';
    return [[entry, after]];
  });
}
