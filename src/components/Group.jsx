import { useEffect, useMemo, useState } from 'react';
import { balances, paidOf, personTotals } from '../lib/money.js';
import { asOne, settle, unitsOf } from '../lib/units.js';
import { money, shortDate } from '../lib/format.js';
import { asYou, listNames, payerNames } from '../lib/names.js';
import { Display, Key, Screws, Waiting, useApp } from './ui.jsx';
import { Missing } from './Join.jsx';
import { PhotoDialog } from './BillPhoto.jsx';
import Coins from './Coins.jsx';
import ExpenseDialog from './ExpenseDialog.jsx';
import PaymentDialog from './PaymentDialog.jsx';
import PeopleDialog from './PeopleDialog.jsx';
import GroupDialog from './GroupDialog.jsx';
import ActivityDialog from './ActivityDialog.jsx';
import WorkingsDialog from './WorkingsDialog.jsx';
import Debts from './Debts.jsx';
import History, { PaymentSide } from './History.jsx';
import SoftGroup from './SoftGroup.jsx';
import Report from './Report.jsx';
import SplitChart from './SplitChart.jsx';
import Scene from './Scene.jsx';
import Month from './Month.jsx';
import BillsDialog from './BillsDialog.jsx';
import { typeOf } from '../lib/scenes.js';

export default function Group({ gid, report }) {
  const { store, user, fail, soft } = useApp();
  const [group, setGroup] = useState(undefined);
  const [entries, setEntries] = useState(null);
  const [coins, setCoins] = useState(null); // what was just added, while its animation plays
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
      ...settle(bal, unitsOf(group)), // plan, together, net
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
  if (!view) return <Waiting>Loading group…</Waiting>;

  if (report) return <Report group={group} {...view} />;

  const me = Object.keys(group.members).find((id) => group.members[id].uid === user.uid);
  const name = (id) => (id === me ? asYou(group.members[id].name) : group.members[id]?.name ?? 'Former member');
  const recorder = (e) => name(Object.keys(group.members).find((id) => [group.members[id].uid, group.members[id].removed].includes(e.createdBy)));
  const shared = { group, me, name, bal: view.bal, onClose: () => setOpen(null) };
  const onAdded = (what) => setCoins({ ...what, at: Date.now() });
  const cash = (v) => money(v, group.currency);
  // Someone who settles with others is shown under all their names.
  const side = (id) => (view.together[id] ? listNames(view.together[id].map(name)) : name(id));
  const withMe = (id) => id === me || Boolean(view.together[id]?.includes(me));
  const alone = Object.keys(view.bal).length < 2;
  const mine = view.together[me] ?? [me];
  const mates = mine.length > 1 ? listNames(mine.filter((id) => id !== me).map(name)) : null;

  // The newest copy, in case someone else changed it while the dialog is open.
  const entry = open?.entry && (entries.find((e) => e.id === open.entry.id) ?? open.entry);
  const dialogs = (
    <>
      {open?.kind === 'expense' && <ExpenseDialog {...shared} entry={entry} preset={open.preset} onAdded={onAdded} />}
      {open?.kind === 'bills' && <BillsDialog group={group} cash={cash} onClose={shared.onClose} />}
      {open?.kind === 'payment' && <PaymentDialog {...shared} entries={entries} entry={entry} onAdded={onAdded} preset={open.preset ?? view.plan.find((p) => withMe(p.from) || withMe(p.to))} />}
      {open?.kind === 'photo' && <PhotoDialog gid={gid} entry={entry} onClose={shared.onClose} />}
      {open?.kind === 'people' && <PeopleDialog {...shared} entries={entries} together={view.together} net={view.net} />}
      {open?.kind === 'group' && <GroupDialog {...shared} bal={view.net} />}
      {open?.kind === 'workings' && <WorkingsDialog {...{ view, name, side, cash }} onClose={shared.onClose} />}
      {open?.kind === 'activity' && <ActivityDialog group={group} entries={entries} cash={cash} topic={open.topic} onClose={shared.onClose} />}
      <div className="coins-area" role="status">{coins && <Coins key={coins.at} {...coins} currency={group.currency} onEnd={() => setCoins(null)} />}</div>
    </>
  );

  const flat = typeOf(group) === 'flat'; // shown a month at a time
  const row = (e) => (
    <Row key={e.id} entry={e} me={me} name={name} cash={cash} recorder={recorder}
      onOpen={() => setOpen({ kind: e.type, entry: e })} />
  );
  const onLog = () => setOpen({ kind: 'activity', topic: 'payment' });

  if (soft) {
    return (
      <>
        <SoftGroup {...{ group, view, me, name, side, withMe, cash, alone, recorder, flat, mine, mates, setOpen }} />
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
        <Display cents={view.net[me] ?? 0} currency={group.currency} mates={mates} />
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
        <Debts group={group} plan={view.plan} together={view.together} withMe={withMe} name={side} cash={cash} alone={alone}
          onPay={(preset) => setOpen({ kind: 'payment', preset })}
          onExplain={view.rows.length ? () => setOpen({ kind: 'workings' }) : null} />

        {!flat && view.rows.some((e) => e.type === 'expense') && (
          <>
            <h2 className="engraved small">Split chart</h2>
            <SplitChart people={asOne(view.people, view.together)} name={side} cash={cash} />
          </>
        )}
      </section>

      <section className="printer" aria-label="History">
        <div className="printer-slot" aria-hidden="true" />
        <div className="receipt">
          <h2>{group.name}</h2>
          {flat ? <Month {...{ group, mine, name, cash, setOpen, onLog }} rows={view.rows}>{row}</Month> : (
            <>
              <History rows={view.rows} plan={view.plan} cash={cash} onLog={onLog}>{row}</History>
              {view.rows.length > 0 && (
                <p className="receipt-total">
                  <span>Total spent</span>
                  <span>{cash(view.rows.reduce((t, e) => t + (e.type === 'expense' ? e.amount : 0), 0))}</span>
                </p>
              )}
            </>
          )}
        </div>
      </section>

      {dialogs}
    </div>
  );
}

function Row({ entry: e, me, name, cash, recorder, onOpen }) {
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
          <span>{payment ? `${shortDate(e.date)}, recorded by ${recorder(e)}` : `${payerNames(e, name)} paid`}</span>
          {payment ? <PaymentSide entry={e} me={me} /> : (net > 0 ? <span className="plus">you lent {cash(net)}</span>
            : net < 0 ? <span className="minus">you owe {cash(-net)}</span>
            : <span>{!share ? 'not involved' : share === e.amount ? 'just you' : 'you paid your share'}</span>)}
        </span>
      </button>
    </li>
  );
}
