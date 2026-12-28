import { payersOf } from './money.js';

/** How the signed-in person's own name is shown to them, wherever people are listed. "Me (you)" says it twice. */
export const asYou = (name) => (name?.trim().toLowerCase() === 'me' ? 'You' : `${name} (you)`);

/** "You pay", "Ravi pays", "Ravi and Asha pay". */
export const verb = (who, plain, together) => (together || who === 'You' ? plain : `${plain}s`);

/** The most people a group can hold, as in firestore.rules. Someone who was removed keeps their place. */
export const MAX_PEOPLE = 50;

/** For comparing names: case and extra spaces don't matter. */
export const tidy = (s) => s.trim().replace(/\s+/g, ' ').toLowerCase();

/** Whether a typed name means the signed-in person: "me", or one of their own names in full or first name only. */
export function isSelf(typed, ...own) {
  const mine = own.filter(Boolean).map(tidy);
  return ['me', 'you', 'myself', ...mine, ...mine.map((n) => n.split(' ')[0])].includes(tidy(typed));
}

/** "Ravi, Asha and Sam" */
export const listNames = (names) => (names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names.at(-1)}` : names[0]);

/** Everyone who paid towards an entry, for "Ravi and Asha paid". */
export const payerNames = (e, name) => listNames(Object.keys(payersOf(e)).map((id) => name(id)));

export const SPLIT = { equal: 'Split equally', exact: 'Split by amount', percent: 'Split by percent', shares: 'Split by shares' };

/** "Paid by Ravi", or with what each gave when several paid. For reports, which others read, so never "you". */
export const paidByText = (e, name, cash) => `Paid by ${e.payers
  ? listNames(Object.entries(e.payers).map(([id, v]) => `${name(id)} (${cash(v)})`))
  : name(e.paidBy)}`;
