import { useEffect } from 'react';
import { dayTitle, money, shortDate, today } from '../lib/format.js';
import { byCategory } from '../lib/analysis.js';
import { byDay } from '../lib/days.js';
import { CATEGORIES, categoryOf } from '../lib/categories.js';
import { listNames } from '../lib/names.js';
import { summaryText, toCsv } from '../lib/share.js';
import { CategoryBars } from './Bars.jsx';
import { Key, Screws } from './ui.jsx';
import Scene from './Scene.jsx';
import SplitChart from './SplitChart.jsx';

/** Read-only summary of a group, laid out to be saved as a PDF from the browser's print window. */
export default function Report({ group, bal, plan, people, rows }) {
  // The report gets passed around, so it uses real names instead of "You".
  const name = (id) => group.members[id]?.name ?? 'Former member';
  const cash = (v) => money(v, group.currency);
  const paidText = (e) => (e.payers ? listNames(Object.entries(e.payers).map(([id, v]) => `${name(id)} paid ${cash(v)}`)) : `${name(e.paidBy)} paid`);
  const history = [...rows].reverse(); // oldest first
  const expenses = history.filter((e) => e.type === 'expense');
  const payments = history.filter((e) => e.type === 'payment');
  const total = expenses.reduce((t, e) => t + e.amount, 0);

  useEffect(() => {
    const before = document.title;
    document.title = `${group.name} report`; // becomes the suggested PDF file name
    return () => { document.title = before; };
  }, [group.name]);

  const facts = { group, bal, plan, people, rows, name };
  const whatsapp = () => window.open(`https://wa.me/?text=${encodeURIComponent(summaryText(facts))}`, '_blank', 'noopener');
  const download = () => {
    const url = URL.createObjectURL(new Blob([toCsv(facts)], { type: 'text/csv;charset=utf-8' }));
    Object.assign(document.createElement('a'), { href: url, download: `${group.name.replace(/[\\/:*?"<>|]/g, ' ').trim()} expenses.csv` }).click();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  };

  const first = history[0]?.date;
  const last = history.at(-1)?.date;

  return (
    <article className="report">
      <Scene group={group} />
      <div className="report-keys">
        <Key onClick={() => { location.hash = `#/g/${group.id}`; }}>Back</Key>
        <Key className="whatsapp" onClick={whatsapp}>WhatsApp</Key>
        <Key onClick={download}>Download for Excel</Key>
        <Key primary onClick={() => window.print()}>Save as PDF</Key>
      </div>

      <header className="machine">
        <Screws />
        <h1 className="engraved">{group.name}</h1>
        {first && <p>{first === last ? shortDate(first) : `${shortDate(first)} to ${shortDate(last)}`}</p>}
        <dl className="report-totals">
          <div><dt>Total spent</dt><dd>{cash(total)}</dd></div>
          <div><dt>Expenses</dt><dd>{expenses.length}</dd></div>
          <div><dt>People</dt><dd>{Object.keys(people).length}</dd></div>
        </dl>
      </header>

      <div className="receipt">
        <h2>Each person</h2>
        <SplitChart people={people} name={name} cash={cash} />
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

        {expenses.length > 0 && (
          <>
            <h2>Where the money went</h2>
            <CategoryBars totals={byCategory(expenses)} cash={cash} />

            <h2>Day by day</h2>
            {byDay(expenses).map((day) => (
              <section key={day.date}>
                <h3><time dateTime={day.date}>{dayTitle(day.date)}</time><span>{cash(day.total)}</span></h3>
                <ul>
                  {day.rows.map((e) => (
                    <li key={e.id} className="line">
                      <span className="line-main">
                        <span>{e.desc}</span>
                        <span>{cash(e.amount)}</span>
                      </span>
                      <span className="line-sub">{CATEGORIES[categoryOf(e)][0]}, {paidText(e)}</span>
                      <span className="line-sub">Split: {Object.entries(e.splits).map(([id, v]) => `${name(id)} ${cash(v)}`).join(', ')}</span>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
            <p className="receipt-total"><span>Total spent</span><span>{cash(total)}</span></p>
          </>
        )}

        {payments.length > 0 && (
          <>
            <h2>Payments</h2>
            <ul>
              {payments.map((e) => (
                <li key={e.id} className="line">
                  <span className="line-main"><span>{name(e.paidBy)} paid {name(Object.keys(e.splits)[0])}</span><span>{cash(e.amount)}</span></span>
                  <span className="line-sub">{shortDate(e.date)}</span>
                </li>
              ))}
            </ul>
          </>
        )}
        <p className="report-made">Made with EvenUp on {shortDate(today())}</p>
      </div>
    </article>
  );
}
