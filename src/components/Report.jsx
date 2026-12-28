import { useEffect, useState } from 'react';
import { flushSync } from 'react-dom';
import { dayTitle, money, shortDate, today, when } from '../lib/format.js';
import { biggestOf, byCategory, overTime } from '../lib/analysis.js';
import { byDay } from '../lib/days.js';
import { CATEGORIES, categoryOf } from '../lib/categories.js';
import { SPLIT, isSelf, listNames, paidByText } from '../lib/names.js';
import { makesOwnPdf, reportPdf } from '../lib/pdf.js';
import { summaryText, toCsv } from '../lib/share.js';
import { unitList } from '../lib/units.js';
import { CategoryBars, Columns } from './Bars.jsx';
import { Dialog, Key, Screws, useApp } from './ui.jsx';
import Scene from './Scene.jsx';
import SplitChart from './SplitChart.jsx';

/** A group's report and analysis in one, to be saved as a PDF: from the browser's print window, or on an iPhone as a file the app writes. */
export default function Report({ group, bal, plan, people, rows, together, net }) {
  // The report gets passed around, so it uses real names instead of "You".
  const name = (id) => group.members[id]?.name ?? 'Former member';
  const cash = (v) => money(v, group.currency);
  const paid = (e) => paidByText(e, name, cash);
  const history = [...rows].reverse(); // oldest first
  const expenses = history.filter((e) => e.type === 'expense');
  const payments = history.filter((e) => e.type === 'payment');
  const total = expenses.reduce((t, e) => t + e.amount, 0);

  const [sharing, setSharing] = useState(false);

  // Others can't tell who "Me" is, so that name is asked for before the report goes to them.
  const { store, user, fail } = useApp();
  const mine = Object.keys(group.members).find((id) => group.members[id].uid === user.uid);
  const unnamed = mine && isSelf(group.members[mine].name);
  const saveName = (event) => {
    event.preventDefault();
    const to = new FormData(event.target).get('name').trim();
    const m = group.members[mine];
    if (to && !isSelf(to)) store.setMember(group.id, mine, { ...m, name: to }, { kind: 'person-renamed', name: to, was: m.name }).catch(fail);
  };

  useEffect(() => {
    const before = document.title;
    document.title = `${group.name} report`; // becomes the suggested PDF file name
    return () => { document.title = before; };
  }, [group.name]);

  const side = (id) => (together[id] ? listNames(together[id].map(name)) : name(id));
  const stands = (v) => (v > 0 ? `gets ${cash(v)}` : v < 0 ? `owes ${cash(-v)}` : 'settled');
  const facts = { group, bal, plan, people, rows, name, together, net };
  const whatsapp = () => window.open(`https://wa.me/?text=${encodeURIComponent(summaryText(facts))}`, '_blank', 'noopener');
  const fileName = group.name.replace(/[\\/:*?"<>|]/g, ' ').trim();
  const give = (blob, name) => {
    const url = URL.createObjectURL(blob);
    Object.assign(document.createElement('a'), { href: url, download: name }).click();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  };
  const download = () => give(new Blob([toCsv(facts)], { type: 'text/csv;charset=utf-8' }), `${fileName} expenses.csv`);
  const pdf = () => (makesOwnPdf() ? give(reportPdf(facts, document.querySelector('.nameplate img')), `${fileName} report.pdf`) : window.print());
  // The choices are taken away first, so that they are not printed with the report.
  const choose = (action) => () => {
    flushSync(() => setSharing(false));
    action();
  };

  const first = history[0]?.date;
  const last = history.at(-1)?.date;

  return (
    <article className="report">
      <Scene group={group} />
      {sharing && (
        <Dialog title="Share or export" onClose={() => setSharing(false)}>
          <Key wide primary onClick={choose(pdf)}>PDF</Key>
          <Key wide onClick={choose(download)}>Excel (CSV)</Key>
          <Key wide className="whatsapp" onClick={choose(whatsapp)}>WhatsApp</Key>
        </Dialog>
      )}
      <div className="report-keys">
        <Key onClick={() => { location.hash = `#/g/${group.id}`; }}>Back</Key>
        <Key primary onClick={() => setSharing(true)}>Share or export</Key>
      </div>

      {unnamed && (
        <form className="warn own-name" onSubmit={saveName}>
          <label htmlFor="own-name">Others will read “{group.members[mine].name}” in this report. What is your name?</label>
          <input id="own-name" name="name" maxLength={40} required />
          <Key small type="submit">Save name</Key>
        </form>
      )}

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
                <span className={together[id] ? '' : bal[id] > 0 ? 'plus' : bal[id] < 0 ? 'minus' : ''}>
                  {together[id] ? 'settles together' : stands(bal[id])}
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

        {unitList(together).length > 0 && (
          <>
            <h2>Settling together</h2>
            <ul>
              {unitList(together).map((unit) => (
                <li key={unit[0]} className="line">
                  <span className="line-main"><span>{side(unit[0])}</span><span>{stands(net[unit[0]])}</span></span>
                </li>
              ))}
            </ul>
          </>
        )}

        <h2>Who pays whom</h2>
        {plan.length === 0 && <p className="receipt-empty">Everyone is settled up.</p>}
        <ul>
          {plan.map((p) => (
            <li key={p.from + p.to} className="line">
              <span className="line-main"><span>{side(p.from)} {together[p.from] ? 'pay' : 'pays'} {side(p.to)}</span><span>{cash(p.amount)}</span></span>
            </li>
          ))}
        </ul>

        {expenses.length > 0 && (
          <>
            <h2>Where the money went</h2>
            <CategoryBars totals={byCategory(expenses)} cash={cash} />

            <h2>When</h2>
            <Columns points={overTime(expenses)} cash={cash} />

            {expenses.length > 1 && (
              <>
                <h2>Biggest expenses</h2>
                <ul>
                  {biggestOf(expenses).map((e) => (
                    <li key={e.id} className="line">
                      <span className="line-main"><span>{e.desc}</span><span>{cash(e.amount)}</span></span>
                      <span className="line-sub">{shortDate(e.date)} • {paid(e)}</span>
                    </li>
                  ))}
                </ul>
              </>
            )}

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
                      <span className="line-sub">{CATEGORIES[categoryOf(e)][0]}</span>
                      <span className="line-sub">{paid(e)} • {SPLIT[e.mode]}</span>
                      <span className="line-sub">Shares: {Object.entries(e.splits).map(([id, v]) => `${name(id)} ${cash(v)}`).join(', ')}</span>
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
