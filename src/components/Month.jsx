import { useState } from 'react';
import { emojiFor } from '../lib/categories.js';
import { shortDate, today } from '../lib/format.js';
import { WEEKDAYS, addMonths, billsOf, dueDate, lastDay, lastPaid, monthOf, monthView } from '../lib/month.js';
import { payerNames } from '../lib/names.js';
import { Key } from './ui.jsx';
import Calendar from './Calendar.jsx';
import Days from './Days.jsx';

const monthTitle = (month) => new Date(`${month}-15T12:00`).toLocaleDateString(undefined, { month: 'long', year: 'numeric' });

/** A flat's screen: one month at a time, with its regular bills. `children` draws one row of the other spending. */
export default function Month({ group, rows, mine, name, cash, setOpen, onLog, children }) {
  const now = monthOf(today());
  const [month, setMonth] = useState(now);
  const all = billsOf(group);
  const view = monthView(rows, all, month, mine);
  // Days or weeks a daily or weekly bill did not happen, taken off before it is paid.
  const [missed, setMissed] = useState({});
  const [calendar, setCalendar] = useState(false);
  const off = (bill) => Math.min(missed[month + bill.id] ?? 0, bill.times);
  const owed = (bill) => bill.amount * (bill.times - off(bill));
  const counted = (bill) => bill.every === 'day' || bill.every === 'week';
  const unit = (bill, n) => `${bill.every === 'day' ? 'day' : 'week'}${n === 1 ? '' : 's'}`;
  const ending = (bill) => (bill.to && monthOf(bill.to) === month ? ` · Ends ${shortDate(bill.to)}` : '');
  const about = (bill) => {
    if (counted(bill)) return `${cash(bill.amount)} × ${bill.times - off(bill)} ${unit(bill, bill.times - off(bill))}${bill.every === 'week' ? `, ${WEEKDAYS[bill.due]}s` : ''}`;
    const due = dueDate(bill, month);
    return due ? `Due ${shortDate(due)}` : 'Not paid yet';
  };
  // A year ahead, to see bills that start or fall due later, and further for anything dated beyond that.
  const ahead = addMonths(now, 12);
  const latest = rows.length && monthOf(rows[0].date) > ahead ? monthOf(rows[0].date) : ahead;

  const pay = (bill) => setOpen({
    kind: 'expense',
    preset: { desc: bill.name, amount: owed(bill), date: month === now ? today() : month > now ? `${month}-01` : lastDay(month), from: lastPaid(rows, bill.name, group.members) },
  });

  return (
    <div className="month">
      <div className="month-nav">
        <Key small aria-label="Earlier month" onClick={() => setMonth(addMonths(month, -1))}>‹</Key>
        <h2 aria-live="polite">
          <button type="button" className="month-title" aria-label={`Calendar of ${monthTitle(month)}`} onClick={() => setCalendar(true)}>{monthTitle(month)} 📅</button>
        </h2>
        <Key small aria-label="Later month" disabled={month >= latest} onClick={() => setMonth(addMonths(month, 1))}>›</Key>
      </div>
      {calendar && <Calendar title={monthTitle(month)} month={month} bills={view.bills} onClose={() => setCalendar(false)} />}
      <dl className="month-sums">
        <div><dt>{month === now ? 'This month' : 'Spent'}</dt><dd>{cash(view.total)}</dd></div>
        <div><dt>{mine.length > 1 ? 'Your side’s share' : 'Your share'}</dt><dd>{cash(view.share)}</dd></div>
      </dl>

      <h3>Recurring bills</h3>
      {view.bills.length ? (
        <ul className="bills">
          {view.bills.map((bill) => (
            <li key={bill.id}>
              <span aria-hidden="true">{emojiFor(bill.paid ?? { desc: bill.name })}</span>
              <span>{bill.name}<small>{bill.paid ? `${payerNames(bill.paid, name)} paid` : about(bill)}{ending(bill)}</small></span>
              <b>{cash(bill.paid?.amount ?? owed(bill))}</b>
              <span className="bill-keys">
                {bill.paid
                  ? <Key small aria-label={`Paid: ${bill.name}. See the payment`} onClick={() => setOpen({ kind: 'expense', entry: bill.paid })}>✓ Paid</Key>
                  : <Key small aria-label={`Mark paid: ${bill.name}`} disabled={!owed(bill)} onClick={() => pay(bill)}>Mark paid</Key>}
                <Key small aria-label={`Edit bill: ${bill.name}`} onClick={() => setOpen({ kind: 'bills', bill: bill.id })}>Edit</Key>
              </span>
              {!bill.paid && counted(bill) && (
                <div className="missed">
                  <span>Missed {unit(bill, 2)}</span>
                  <Key small aria-label={`One less missed ${unit(bill, 1)} of ${bill.name}`} disabled={!off(bill)} onClick={() => setMissed({ ...missed, [month + bill.id]: off(bill) - 1 })}>−</Key>
                  <output aria-label={`Missed ${unit(bill, 2)} of ${bill.name}`}>{off(bill)}</output>
                  <Key small aria-label={`One more missed ${unit(bill, 1)} of ${bill.name}`} disabled={off(bill) >= bill.times} onClick={() => setMissed({ ...missed, [month + bill.id]: off(bill) + 1 })}>+</Key>
                </div>
              )}
            </li>
          ))}
        </ul>
      ) : <p className="empty">{all.length ? 'No bills this month.' : 'Add rent, milk, Wi-Fi or other bills that come again and again.'}</p>}
      <button type="button" className="text-key" onClick={() => setOpen({ kind: 'bills' })}>Add bill</button>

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
