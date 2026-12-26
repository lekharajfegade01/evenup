import { useState } from 'react';
import Days from './Days.jsx';

/** A group's expenses by date, with the payments between people behind a second tab. `children` draws one row. */
export default function History({ rows, plan, cash, onLog, children }) {
  const [tab, setTab] = useState('expense');
  const of = (type) => rows.filter((e) => e.type === type);
  const shown = of(tab);
  return (
    <>
      <div className="tabs" role="group" aria-label="Show">
        {[['expense', 'Expenses'], ['payment', 'Payments']].map(([type, label]) => (
          <button key={type} type="button" aria-pressed={tab === type} onClick={() => setTab(type)}>{label} <small>{of(type).length}</small></button>
        ))}
      </div>
      {tab === 'expense' ? (
        shown.length ? <Days rows={shown} cash={cash}>{children}</Days> : <p className="empty">No expenses yet. Add your first one.</p>
      ) : (
        <>
          <PaidBack paid={sum(shown)} left={sum(plan)} cash={cash} />
          {shown.length ? <ul className="payments">{shown.map(children)}</ul> : <p className="empty">No payments yet. Use Settle up when someone pays back.</p>}
          <button type="button" className="text-key" onClick={onLog}>See payment changes</button>
        </>
      )}
    </>
  );
}

const sum = (list) => list.reduce((total, { amount }) => total + amount, 0);

/** How much of what people owed each other has been paid back. */
function PaidBack({ paid, left, cash }) {
  if (!paid && !left) return null;
  return (
    <div className="paid-back">
      <p><span>Paid back <b>{cash(paid)}</b></span> <span>{left ? <>Still to pay <b>{cash(left)}</b></> : <b className="plus">All settled up</b>}</span></p>
      <div aria-hidden="true"><i style={{ width: `${(100 * paid) / (paid + left)}%` }} /></div>
    </div>
  );
}

/** Says which side of a payment you are on, if any. */
export function PaymentSide({ entry, me }) {
  if (entry.paidBy === me) return <span>you paid</span>;
  return entry.splits[me] ? <span className="plus">you got</span> : null;
}
