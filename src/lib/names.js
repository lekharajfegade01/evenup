const tidy = (s) => s.trim().replace(/\s+/g, ' ').toLowerCase();

/** Whether a typed name means the signed-in person: "me", or one of their own names in full or first name only. */
export function isSelf(typed, ...own) {
  const mine = own.filter(Boolean).map(tidy);
  return ['me', 'you', 'myself', ...mine, ...mine.map((n) => n.split(' ')[0])].includes(tidy(typed));
}
