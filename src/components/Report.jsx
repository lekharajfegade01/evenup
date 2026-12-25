import { useEffect } from 'react';
import { money, shortDate, today } from '../lib/format.js';
import { Key, Screws } from './ui.jsx';

/** Read-only summary of a group, laid out to be saved as a PDF from the browser's print window. */
export default function Report({ group, bal, plan, rows }) {
  // The report gets passed around, so it uses real names instead of "You".
  const name = (id) => group.members[id]?.name ?? 'Former member';
  const cash = (v) => money(v, group.currency);
  const history = [...rows].reverse(); // oldest first
  const expenses = history.filter((e) => e.type === 'expense');
  const total = expenses.reduce((t, e) => t + e.amount, 0);

  const people = Object.fromEntries(Object.keys(bal).map((id) => [id, { paid: 0, share: 0, sent: 0, received: 0 }]));
  for (const e of history) {
    people[e.paidBy][e.type === 'expense' ? 'paid' : 'sent'] += e.amount;
    for (const [id, v] of Object.entries(e.splits)) people[id][e.type === 'expense' ? 'share' : 'received'] += v;
  }

  useEffect(() => {
    const before = document.title;
    document.title = `${group.name} report`; // becomes the suggested PDF file name
    return () => { document.title = before; };
  }, [group.name]);

  const first = history[0]?.date;
  const last = history.at(-1)?.date;

  return (
    <article className="report">
      <div className="report-keys">
        <Key onClick={() => { location.hash = `#/g/${group.id}`; }}>Back</Key>
        <Key primary onClick={() => window.print()}>Save as PDF</Key>
      </div>

      <header className="machine">
        <Screws />
        <h1 className="engraved">{group.name}</h1>
        {first && <p>{first === last ? shortDate(first) : `${shortDate(first)} to ${shortDate(last)}`}</p>}
        <dl className="report-totals">
          <div><dt>Total spent</dt><dd>{cash(total)}</dd></div>
          <div><dt>Expenses</dt><dd>{expenses.length}</dd></div>
          <div><dt>People</dt><dd>{Object.keys(group.members).length}</dd></div>
        </dl>
      </header>

      <div className="receipt">
        <h2>Each person</h2>
        <ul>
          {Object.entries(people).map(([id, p]) => (
            <li key={id} className="line">
              <span className="line-main">
                <span>{name(id)}</span>
                <span className={bal[id] > 0 ? 'plus' : bal[id] < 0 ? 'minus' : ''}>
                  {bal[id] > 0 ? `gets ${cash(bal[id])}` : bal[id] < 0 ? `owes ${cash(-bal[id])}` : 'settled'}
                </span>
              </span>
              <span className="line-sub">
                {[`Paid ${cash(p.paid)}`, `share ${cash(p.share)}`,
                  p.sent && `paid back ${cash(p.sent)}`, p.received && `received ${cash(p.received)}`]
                  .filter(Boolean).join(', ')}
              </span>
            </li>
          ))}
        </ul>

        <h2>Who pays whom</h2>
        {plan.length === 0 && <p className="receipt-empty">Everyone is settled up.</p>}
        <ul>
          {plan.map((p) => (
            <li key={p.from + p.to} className="line">
              <span className="line-main"><span>{name(p.from)} pays {name(p.to)}</span><span>{cash(p.amount)}</span></span>
            </li>
          ))}
        </ul>

        <h2>Everything, in order</h2>
        <ul>
          {history.map((e) => (
            <li key={e.id} className="line">
              <span className="line-main">
                <span>{e.type === 'expense' ? e.desc : `${name(e.paidBy)} paid ${name(Object.keys(e.splits)[0])}`}</span>
                <span>{cash(e.amount)}</span>
              </span>
              <span className="line-sub">{shortDate(e.date)}, {e.type === 'expense' ? `${name(e.paidBy)} paid` : 'payment'}</span>
              {e.type === 'expense' && (
                <span className="line-sub">Split: {Object.entries(e.splits).map(([id, v]) => `${name(id)} ${cash(v)}`).join(', ')}</span>
              )}
            </li>
          ))}
        </ul>
        <p className="receipt-total"><span>Total spent</span><span>{cash(total)}</span></p>
        <p className="report-made">Made with EvenUp on {shortDate(today())}</p>
      </div>
    </article>
  );
}
