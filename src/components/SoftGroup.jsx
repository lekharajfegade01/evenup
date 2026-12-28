import { useState } from 'react';
import { emojiFor } from '../lib/categories.js';
import { shortDate } from '../lib/format.js';
import { paidOf } from '../lib/money.js';
import { asOne } from '../lib/units.js';
import { payerNames } from '../lib/names.js';
import { Display, Key } from './ui.jsx';
import Debts from './Debts.jsx';
import History, { PaymentSide } from './History.jsx';
import Scene from './Scene.jsx';
import SplitChart from './SplitChart.jsx';
import TabBar, { Icon } from './TabBar.jsx';
import Month from './Month.jsx';

/** The group screen in the soft themes: a balance card, expense cards and a bottom bar. */
export default function SoftGroup({ group, view, me, name, side, withMe, cash, alone, recorder, flat, mine, mates, setOpen }) {
  const count = Object.values(group.members).filter((m) => !m.removed).length;
  const people = () => setOpen({ kind: 'people' });
  const add = () => setOpen({ kind: 'expense' });
  const onLog = () => setOpen({ kind: 'activity', topic: 'payment' });
  const analyse = () => { location.hash = `#/analysis/${group.id}`; };
  const card = (e) => (
    <EntryCard key={e.id} entry={e} me={me} name={name} cash={cash} recorder={recorder}
      onEdit={() => setOpen({ kind: e.type, entry: e })} onPhoto={() => setOpen({ kind: 'photo', entry: e })} />
  );
  return (
    <div className="soft-desk">
      <Scene group={group} />
      <div className="soft-top">
        <header className="soft-head">
          <button type="button" className="badge" aria-label="People" onClick={people}><Icon name="people" /></button>
          <div>
            <h1>{group.name}</h1>
            <p>{count} {count === 1 ? 'person' : 'people'}</p>
          </div>
          <Key small onClick={() => setOpen({ kind: 'group' })}>Edit group</Key>
        </header>
        <section className="soft-card balance" aria-label="Your balance">
          <Display cents={view.net[me] ?? 0} currency={group.currency} mates={mates} />
          <div className="soft-keys">
            <Key primary onClick={add}>+ Add expense</Key>
            <Key onClick={() => setOpen({ kind: 'payment' })} disabled={alone}>Settle up</Key>
          </div>
        </section>
      </div>

      <section className="soft-debts">
        <h2>Who pays whom</h2>
        <Debts group={group} plan={view.plan} together={view.together} withMe={withMe} name={side} cash={cash} alone={alone}
          onPay={(preset) => setOpen({ kind: 'payment', preset })}
          onExplain={view.rows.length ? () => setOpen({ kind: 'workings' }) : null} />
      </section>

      <section className="soft-history" aria-label="History">
        {flat ? <Month {...{ group, mine, name, cash, setOpen, onLog }} rows={view.rows}>{card}</Month>
          : <History rows={view.rows} plan={view.plan} cash={cash} onLog={onLog}>{card}</History>}
        {flat && view.rows.some((e) => e.type === 'expense') && <Key small className="explain" onClick={analyse}>See the analysis</Key>}
      </section>

      {!flat && view.rows.some((e) => e.type === 'expense') && (
        <section className="soft-chart">
          <h2>Split chart</h2>
          <SplitChart people={asOne(view.people, view.together)} name={side} cash={cash} />
          <Key small className="explain" onClick={analyse}>See the analysis</Key>
        </section>
      )}

      <TabBar group={group} addLabel="Add expense" onAdd={add} onPeople={people}
        onActivity={() => setOpen({ kind: 'activity' })} hasReport={view.rows.length > 0} />
    </div>
  );
}

const SPLIT = { equal: 'Split equally', exact: 'Split by amount', percent: 'Split by percent', shares: 'Split by shares' };

function EntryCard({ entry: e, me, name, cash, recorder, onEdit, onPhoto }) {
  const [split, setSplit] = useState(false);
  const paid = paidOf(e, me);
  const mine = paid > 0;
  const payment = e.type === 'payment';
  const share = e.splits[me] ?? 0;
  const net = paid - share;
  const title = payment ? `${name(e.paidBy)} paid ${name(Object.keys(e.splits)[0])}` : e.desc;
  return (
    <li className={`soft-card entry ${mine && !payment ? 'mine' : ''}`}>
      <span className="emoji" aria-hidden="true">{payment ? '🤝' : emojiFor(e)}</span>
      <h4>{title}</h4>
      <b>{cash(e.amount)}</b>
      <p>{payment ? `${shortDate(e.date)}, recorded by ${recorder(e)}` : `Paid by ${payerNames(e, name)} • ${SPLIT[e.mode]}`}</p>
      {payment && (mine || share > 0) && <p className="pill"><PaymentSide entry={e} me={me} /></p>}
      {!payment && (
        <p className={`pill ${net > 0 ? 'plus' : net < 0 ? 'minus' : ''}`}>
          {net > 0 ? `You are owed ${cash(net)}` : net < 0 ? `You owe ${cash(-net)}` : !share ? 'Not involved' : share === e.amount ? 'Just you' : 'You paid your share'}
        </p>
      )}
      <div className="soft-keys">
        {!payment && <Key small aria-expanded={split} aria-label={`View split: ${title}`} onClick={() => setSplit(!split)}>{split ? 'Hide split' : 'View split'}</Key>}
        {e.photo && <Key small aria-label={`See bill: ${title}`} onClick={onPhoto}>See bill</Key>}
        <Key small aria-label={`Edit: ${title}`} onClick={onEdit}>Edit</Key>
      </div>
      {split && (
        <ul className="tray">
          {Object.entries(e.splits).map(([id, v]) => <li key={id}><span>{name(id)}</span><b>{cash(v)}</b></li>)}
        </ul>
      )}
    </li>
  );
}
