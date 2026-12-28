import { useState } from 'react';
import { emojiFor } from '../lib/categories.js';
import { today } from '../lib/format.js';
import { addMonths, billsOf, lastDay, lastPaid, monthOf, monthView } from '../lib/month.js';
import { payerNames } from '../lib/names.js';
import { Key } from './ui.jsx';
import Days from './Days.jsx';

const monthTitle = (month) => new Date(`${month}-15T12:00`).toLocaleDateString(undefined, { month: 'long', year: 'numeric' });

/** A flat's screen: one month at a time, with its regular bills. `children` draws one row of the other spending. */
export default function Month({ group, rows, mine, name, cash, setOpen, onLog, children }) {
  const now = monthOf(today());
  const [month, setMonth] = useState(now);
  const view = monthView(rows, billsOf(group), month, mine);
  // Something dated ahead must still be reachable.
  const latest = rows.length && monthOf(rows[0].date) > now ? monthOf(rows[0].date) : now;

  const pay = (bill) => setOpen({
    kind: 'expense',
    preset: { desc: bill.name, amount: bill.amount, date: month === now ? today() : lastDay(month), from: lastPaid(rows, bill.name, group.members) },
  });

  return (
    <div className="month">
      <div className="month-nav">
        <Key small aria-label="Earlier month" onClick={() => setMonth(addMonths(month, -1))}>‹</Key>
        <h2 aria-live="polite">{monthTitle(month)}</h2>
        <Key small aria-label="Later month" disabled={month >= latest} onClick={() => setMonth(addMonths(month, 1))}>›</Key>
      </div>
      <dl className="month-sums">
        <div><dt>{month === now ? 'This month' : 'Spent'}</dt><dd>{cash(view.total)}</dd></div>
        <div><dt>{mine.length > 1 ? 'Your side’s share' : 'Your share'}</dt><dd>{cash(view.share)}</dd></div>
      </dl>

      <h3>Monthly bills</h3>
      {view.bills.length ? (
        <ul className="bills">
          {view.bills.map((bill) => (
            <li key={bill.id}>
              <span aria-hidden="true">{emojiFor(bill.paid ?? { desc: bill.name })}</span>
              <span>{bill.name}<small>{bill.paid ? `${payerNames(bill.paid, name)} paid` : 'Not paid yet'}</small></span>
              <b>{cash(bill.paid?.amount ?? bill.amount)}</b>
              {bill.paid
                ? <Key small aria-label={`Edit: ${bill.name}`} onClick={() => setOpen({ kind: 'expense', entry: bill.paid })}>✓ Paid</Key>
                : <Key small aria-label={`Mark paid: ${bill.name}`} onClick={() => pay(bill)}>Mark paid</Key>}
            </li>
          ))}
        </ul>
      ) : <p className="empty">Add rent, Wi-Fi or other bills that come every month.</p>}
      <button type="button" className="text-key" onClick={() => setOpen({ kind: 'bills' })}>{view.bills.length ? 'Change monthly bills' : 'Add monthly bills'}</button>

      <h3>{view.bills.length ? 'Other spending' : 'Spending'}</h3>
      {view.other.length
        ? <Days key={month} rows={view.other} cash={cash}>{children}</Days>
        : <p className="empty">Nothing else this month.</p>}

      {view.payments.length > 0 && (
        <>
          <h3>Payments</h3>
          <ul className="payments">{view.payments.map(children)}</ul>
        </>
      )}
      <button type="button" className="text-key" onClick={onLog}>See payment changes</button>
    </div>
  );
}
