import { CATEGORIES, categoryOf } from './categories.js';
import { money, shortDate } from './format.js';
import { paidOf, payersOf } from './money.js';
import { SPLIT, listNames, payerNames } from './names.js';
import { unitList } from './units.js';

const paidWho = (e, name) => `${name(e.paidBy)} paid ${name(Object.keys(e.splits)[0])}`;

/** The group in a message: what was spent, how each person stands and who pays whom. */
export function summaryText({ group, bal, plan, people, rows, name, together = {}, net }) {
  const side = (id) => (together[id] ? listNames(together[id].map(name)) : name(id));
  const cash = (v) => money(v, group.currency);
  const total = Object.values(people).reduce((t, p) => t + p.paid, 0);
  const [last, first] = [rows[0]?.date, rows.at(-1)?.date]; // newest first
  const stands = (v) => (v > 0 ? `gets ${cash(v)}` : v < 0 ? `owes ${cash(-v)}` : 'settled');
  return [
    `*${group.name}*`,
    first && (first === last ? shortDate(first) : `${shortDate(first)} to ${shortDate(last)}`),
    `Total spent: ${cash(total)}`,
    '',
    '*Each person*',
    ...Object.entries(people).map(([id, p]) => `${name(id)}: paid ${cash(p.paid)}, share ${cash(p.share)}${together[id] ? '' : `, ${stands(bal[id])}`}`),
    ...(unitList(together).length ? ['', '*Settling together*', ...unitList(together).map((unit) => `${side(unit[0])}: ${stands(net[unit[0]])}`)] : []),
    '',
    '*Who pays whom*',
    ...(plan.length ? plan.map((p) => `${side(p.from)} ${together[p.from] ? 'pay' : 'pays'} ${side(p.to)} ${cash(p.amount)}`) : ['Everyone is settled up.']),
  ].filter((line) => line !== undefined).join('\n');
}

const plain = (cents) => (cents / 100).toFixed(2);
// A name that starts like a formula would be run by the spreadsheet; an apostrophe keeps it as text.
const cell = (v) => {
  const text = typeof v === 'string' && /^[=+\-@\t\r]/.test(v) ? `'${v}` : String(v);
  return /[",\n\r]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
};
const number = (cents) => ({ toString: () => plain(cents) });

/** Every expense and payment as a table that Excel and Google Sheets open, then the totals of each person. */
export function toCsv({ group, bal, people, rows, name }) {
  const ids = Object.keys(people);
  const table = [
    ['Date', 'Type', 'What for', 'Category', 'Paid by', 'How split', `Amount (${group.currency})`, ...ids.map((id) => `${name(id)}: share`)],
    ...[...rows].reverse().map((e) => (e.type === 'payment'
      ? [e.date, 'Payment', paidWho(e, name), '', name(e.paidBy), '', number(e.amount)]
      : [e.date, 'Expense', e.desc, CATEGORIES[categoryOf(e)][0],
        e.payers ? Object.keys(payersOf(e)).map((id) => `${name(id)} ${plain(paidOf(e, id))}`).join(', ') : payerNames(e, name),
        SPLIT[e.mode], number(e.amount), ...ids.map((id) => number(e.splits[id] ?? 0))])),
    [],
    ['Person', 'Paid', 'Share', 'Paid back', 'Received', 'Gets (+) or owes (-)'],
    ...ids.map((id) => [name(id), ...['paid', 'share', 'sent', 'received'].map((k) => number(people[id][k])), number(bal[id])]),
  ];
  // The mark at the start tells Excel that the text is UTF-8, so names in any script come out right.
  return `\ufeff${table.map((row) => row.map(cell).join(',')).join('\r\n')}\r\n`;
}
