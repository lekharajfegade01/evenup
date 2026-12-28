import { shortDate } from '../lib/format.js';
import { balances, paidOf, settlePlan } from '../lib/money.js';
import { payerNames, verb } from '../lib/names.js';
import { asOne, unitList } from '../lib/units.js';
import { Dialog } from './ui.jsx';
import SplitChart from './SplitChart.jsx';

/** Shows the sums behind "Who pays whom": each person's total, item by item, then the payments that clear them. */
export default function WorkingsDialog({ view, name, side, cash, chart, onClose }) {
  const { bal, plan, people, rows, together, net } = view;
  const units = unitList(together);
  const signed = (v) => (v ? `${v > 0 ? '+' : '−'}${cash(Math.abs(v))}` : cash(0));
  const result = (id) => (bal[id] > 0 ? `${verb(name(id), 'get')} ${cash(bal[id])}`
    : bal[id] < 0 ? `${verb(name(id), 'owe')} ${cash(-bal[id])}` : 'settled');
  // A unit counts once, under its first person.
  const owed = Object.entries(net).reduce((t, [id, v]) => t + (together[id] && together[id][0] !== id ? 0 : Math.max(v, 0)), 0);
  // What it would take to pay back every bill on its own.
  const oneByOne = rows.reduce((t, e) => t + settlePlan(balances([], [e])).length, 0);
  const anyPayment = rows.some((e) => e.type === 'payment');

  return (
    <Dialog title="How it's worked out" onClose={onClose}>
      <h3 className="list-head">1. What each person paid, minus their share</h3>
      <ul className="log workings">
        {Object.entries(people).map(([id, p]) => (
          <li key={id}>
            <b>{name(id)}</b>
            <b>{result(id)}</b>
            <p>
              Paid {cash(p.paid)} − share {cash(p.share)}
              {p.sent > 0 && ` + paid back ${cash(p.sent)}`}
              {p.received > 0 && ` − received ${cash(p.received)}`}
              {` = ${signed(bal[id])}`}
            </p>
            <Items id={id} rows={rows} name={name} cash={cash} signed={signed} total={bal[id]} />
          </li>
        ))}
      </ul>

      {units.length > 0 && (
        <>
          <h3 className="list-head">Settling together</h3>
          <ul className="log workings">
            {units.map((unit) => (
              <li key={unit[0]}>
                <b>{side(unit[0])}</b>
                <b>{signed(net[unit[0]])}</b>
                <p>{unit.map((id) => `${name(id)} ${signed(bal[id])}`).join(', ')}</p>
              </li>
            ))}
          </ul>
        </>
      )}

      <h3 className="list-head">2. The fewest payments to settle</h3>
      {plan.length === 0 ? <p className="hint note">Everyone is settled, so nobody needs to pay.</p> : (
        <>
          <p className="hint note">
            In total {cash(owed)} is owed, and the people who owe add up to exactly the same. Matching them up gives:
          </p>
          <ul className="log workings">
            {plan.map((p) => (
              <li key={p.from + p.to}>
                <b>{side(p.from)} {verb(side(p.from), 'pay', together[p.from])} {side(p.to)}</b>
                <b>{cash(p.amount)}</b>
              </li>
            ))}
          </ul>
          <p className="hint note">
            After {plan.length === 1 ? 'this payment' : `these ${plan.length} payments`}, everyone is settled.
            {!anyPayment && oneByOne > plan.length && ` Paying back each bill separately would take ${oneByOne}.`}
          </p>
        </>
      )}

      {chart && rows.some((e) => e.type === 'expense') && (
        <>
          <h3 className="list-head">Split chart</h3>
          <SplitChart people={asOne(people, together)} name={side} cash={cash} />
        </>
      )}
    </Dialog>
  );
}

function Items({ id, rows, name, cash, signed, total }) {
  const mine = rows.filter((e) => paidOf(e, id) || e.splits[id]);
  if (!mine.length) return null;
  return (
    <details>
      <summary aria-label={`See each item: ${name(id)}`}>See each item</summary>
      <ul>
        {mine.map((e) => {
          const paid = paidOf(e, id);
          const share = e.splits[id] ?? 0;
          const payment = e.type === 'payment';
          return (
            <li key={e.id}>
              <span>{!payment ? e.desc : paid ? `Payment to ${name(Object.keys(e.splits)[0])}` : `Payment from ${name(e.paidBy)}`}</span>
              <b>{signed(paid - share)}</b>
              <p>{shortDate(e.date)}{!payment && `, ${paid ? `paid ${cash(paid)}` : `${payerNames(e, name)} paid`}, share ${cash(share)}`}</p>
            </li>
          );
        })}
        <li><b>Total</b><b>{signed(total)}</b></li>
      </ul>
    </details>
  );
}
