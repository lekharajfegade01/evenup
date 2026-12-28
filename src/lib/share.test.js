import { expect, it } from 'vitest';
import { balances, personTotals, settlePlan } from './money.js';
import { summaryText, toCsv } from './share.js';

const people = { a: 'Ravi', b: '=Asha, "A"', c: 'सैम' };
const entries = [ // newest first
  { type: 'payment', desc: '', amount: 10000, paidBy: 'c', splits: { a: 10000 }, mode: 'exact', date: '2025-12-23' },
  { type: 'expense', desc: 'Hotel, 2 nights', amount: 90050, paidBy: 'a', payers: { a: 60050, b: 30000 }, splits: { a: 30017, b: 30017, c: 30016 }, mode: 'equal', date: '2025-12-20' },
];
const bal = balances(Object.keys(people), entries);
const view = { group: { name: 'Goa', currency: 'INR' }, bal, plan: settlePlan(bal), people: personTotals(Object.keys(people), entries), rows: entries, name: (id) => people[id] };

it('writes a table that a spreadsheet reads back unchanged', () => {
  const lines = toCsv(view).split('\r\n');
  expect(lines[0]).toBe('\ufeffDate,Type,What for,Category,Paid by,How split,Amount (INR),Ravi: share,"\'=Asha, ""A"": share",सैम: share');
  expect(lines[1]).toBe('2025-12-20,Expense,"Hotel, 2 nights",Rent and stay,"Ravi 600.50, =Asha, ""A"" 300.00",Split equally,900.50,300.17,300.17,300.16');
  expect(lines[2]).toBe('2025-12-23,Payment,सैम paid Ravi,,सैम,,100.00');
  expect(lines.at(-2)).toBe('सैम,0.00,300.16,100.00,0.00,-200.16'); // a negative number stays a number
});

it('sums up the group in a message', () => {
  expect(summaryText(view)).toMatch(/^\*Goa\*\n.+ to .+\nTotal spent: ₹900\.50\n\n\*Each person\*\nRavi: paid ₹600\.50, share ₹300\.17, gets ₹200\.33\n/);
  expect(summaryText(view)).toMatch(/\*Who pays whom\*\nसैम pays Ravi ₹200\.16\n.+ pays Ravi ₹0\.17$/);
  expect(summaryText({ ...view, plan: [] })).toMatch(/Everyone is settled up\.$/);
});
