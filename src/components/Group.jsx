import { useEffect, useMemo, useState } from 'react';
import { balances, paidOf, personTotals, settlePlan } from '../lib/money.js';
import { money, shortDate } from '../lib/format.js';
import { asYou, payerNames } from '../lib/names.js';
import { Display, Key, Screws, useApp } from './ui.jsx';
import { Missing } from './Join.jsx';
import { PhotoDialog } from './BillPhoto.jsx';
import ExpenseDialog from './ExpenseDialog.jsx';
import PaymentDialog from './PaymentDialog.jsx';
import PeopleDialog from './PeopleDialog.jsx';
import GroupDialog from './GroupDialog.jsx';
import ActivityDialog from './ActivityDialog.jsx';
import WorkingsDialog from './WorkingsDialog.jsx';
import Debts from './Debts.jsx';
import SoftGroup from './SoftGroup.jsx';
import Report from './Report.jsx';
import SplitChart from './SplitChart.jsx';
import Scene from './Scene.jsx';

export default function Group({ gid, report }) {
  const { store, user, fail, soft } = useApp();
  const [group, setGroup] = useState(undefined);
  const [entries, setEntries] = useState(null);
  const [open, setOpen] = useState(null); // { kind: 'expense' | 'payment' | 'people' | 'group' | 'activity' | 'workings' | 'photo', ...props }

  useEffect(() => store.watchGroup(gid, setGroup, (err) => {
    if (err.code === 'permission-denied') setGroup(null); // removed from the group
    fail(err);
  }), [store, gid, fail]);
  const isMember = group?.memberUids.includes(user.uid);
  useEffect(() => {
    if (isMember) return store.watchEntries(gid, setEntries, fail);
  }, [store, gid, isMember, fail]);

  const view = useMemo(() => {
    if (!group || !entries) return null;
    // Someone removed still counts here if an expense or payment includes them.
    const bal = balances(Object.keys(group.members).filter((id) => !group.members[id].removed), entries);
    return {
      bal,
      plan: settlePlan(bal),
      people: personTotals(Object.keys(bal), entries),
      rows: [...entries].sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt),
    };
  }, [group, entries]);

  if (group === null) return <Missing />;
  if (group && !isMember) {
    return (
      <section className="machine narrow">
        <Screws />
        <h1 className="engraved">You're not in this group yet</h1>
        <Key primary wide onClick={() => { location.hash = `#/join/${gid}`; }}>See the invite</Key>
      </section>
    );
  }
  if (!view) return <p className="waiting" role="status">Loading group…</p>;

  if (report) return <Report group={group} {...view} />;

  const me = Object.keys(group.members).find((id) => group.members[id].uid === user.uid);
  const name = (id) => (id === me ? asYou(group.members[id].name) : group.members[id]?.name ?? 'Former member');
  const shared = { group, me, name, bal: view.bal, onClose: () => setOpen(null) };
  const cash = (v) => money(v, group.currency);
  const alone = Object.keys(view.bal).length < 2;

  // The newest copy, in case someone else changed it while the dialog is open.
  const entry = open?.entry && (entries.find((e) => e.id === open.entry.id) ?? open.entry);
  const dialogs = (
    <>
      {open?.kind === 'expense' && <ExpenseDialog {...shared} entry={entry} />}
      {open?.kind === 'payment' && <PaymentDialog {...shared} entries={entries} entry={entry} preset={open.preset ?? view.plan.find((p) => p.from === me || p.to === me)} />}
      {open?.kind === 'photo' && <PhotoDialog gid={gid} entry={entry} onClose={shared.onClose} />}
      {open?.kind === 'people' && <PeopleDialog {...shared} entries={entries} />}
      {open?.kind === 'group' && <GroupDialog {...shared} />}
      {open?.kind === 'workings' && <WorkingsDialog {...{ view, name, cash }} onClose={shared.onClose} />}
      {open?.kind === 'activity' && <ActivityDialog group={group} entries={entries} cash={cash} onClose={shared.onClose} />}
    </>
  );

  if (soft) {
    return (
      <>
        <SoftGroup {...{ group, view, me, name, cash, alone, setOpen }} />
        {dialogs}
      </>
    );
  }

  return (
    <div className="desk">
      <Scene group={group} />
      <section className="machine till">
        <Screws />
        <h1 className="engraved">{group.name}</h1>
        <Display cents={view.bal[me] ?? 0} currency={group.currency} />
        <div className="keypad">
          <Key primary className="big" onClick={() => setOpen({ kind: 'expense' })}>Add expense</Key>
          <Key onClick={() => setOpen({ kind: 'payment' })} disabled={alone}>Settle up</Key>
          <Key onClick={() => setOpen({ kind: 'people' })}>People</Key>
          <Key onClick={() => setOpen({ kind: 'activity' })}>Activity</Key>
          <Key onClick={() => { location.hash = `#/report/${gid}`; }} disabled={!view.rows.length}>Full report</Key>
          <Key onClick={() => { location.hash = `#/analysis/${gid}`; }} disabled={!view.rows.some((e) => e.type === 'expense')}>Analysis</Key>
          <Key onClick={() => setOpen({ kind: 'group' })}>Edit group</Key>
        </div>

        <h2 className="engraved small">Who pays whom</h2>
        <Debts group={group} plan={view.plan} me={me} name={name} cash={cash} alone={alone}
          onPay={(preset) => setOpen({ kind: 'payment', preset })}
          onExplain={view.rows.length ? () => setOpen({ kind: 'workings' }) : null} />

        {view.rows.some((e) => e.type === 'expense') && (
          <>
            <h2 className="engraved small">Split chart</h2>
            <SplitChart people={view.people} name={name} cash={cash} />
          </>
        )}
      </section>

      <section className="printer" aria-label="History">
        <div className="printer-slot" aria-hidden="true" />
        <div className="receipt">
          <h2>{group.name}</h2>
          {view.rows.length === 0 && <p className="receipt-empty">Nothing here yet. Your first expense prints on this roll.</p>}
          <ul>
            {view.rows.map((e) => (
              <Row key={e.id} entry={e} me={me} name={name} cash={cash}
                onOpen={() => setOpen({ kind: e.type, entry: e })} />
            ))}
          </ul>
          {view.rows.length > 0 && (
            <p className="receipt-total">
              <span>Total spent</span>
              <span>{cash(view.rows.reduce((t, e) => t + (e.type === 'expense' ? e.amount : 0), 0))}</span>
            </p>
          )}
        </div>
      </section>

      {dialogs}
    </div>
  );
}

function Row({ entry: e, me, name, cash, onOpen }) {
  const share = e.splits[me] ?? 0;
  const net = paidOf(e, me) - share;
  const payment = e.type === 'payment';
  return (
    <li>
      <button type="button" className="line" onClick={onOpen}>
        <span className="line-main">
          <span>{payment ? `${name(e.paidBy)} paid ${name(Object.keys(e.splits)[0])}` : e.desc}{e.photo && <span role="img" aria-label=", with a bill photo"> 📷</span>}</span>
          <span>{cash(e.amount)}</span>
        </span>
        <span className="line-sub">
          <span>{shortDate(e.date)}{payment ? ', payment' : `, ${payerNames(e, name)} paid`}</span>
          {!payment && (net > 0 ? <span className="plus">you lent {cash(net)}</span>
            : net < 0 ? <span className="minus">you owe {cash(-net)}</span>
            : <span>{!share ? 'not involved' : share === e.amount ? 'just you' : 'you paid your share'}</span>)}
        </span>
      </button>
    </li>
  );
}
