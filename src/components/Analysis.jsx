import { useEffect, useMemo, useState } from 'react';
import { byCategory, inPeriod, overTime, PERIODS, totalsBy } from '../lib/analysis.js';
import { emojiFor } from '../lib/categories.js';
import { money, shortDate, today } from '../lib/format.js';
import { paidOf, payersOf, personTotals } from '../lib/money.js';
import { asYou, payerNames } from '../lib/names.js';
import { Bars, CategoryBars, Columns } from './Bars.jsx';
import { Missing } from './Join.jsx';
import SplitChart from './SplitChart.jsx';
import { Field, Key, Screws, Waiting, useApp } from './ui.jsx';

/** The expenses of several groups at once, each with its group; null until all have loaded. */
function useExpenses(groups) {
  const { store, fail } = useApp();
  const [byGroup, setByGroup] = useState({});
  const key = groups?.map((g) => g.id).sort().join() ?? '';
  useEffect(() => {
    const stops = key.split(',').filter(Boolean)
      .map((id) => store.watchEntries(id, (entries) => setByGroup((all) => ({ ...all, [id]: entries })), fail));
    return () => stops.forEach((stop) => stop());
  }, [store, key, fail]);
  return useMemo(() => {
    if (!groups?.every((g) => byGroup[g.id])) return null;
    return groups.flatMap((group) => byGroup[group.id].filter((e) => e.type === 'expense').map((e) => ({ ...e, group })));
  }, [groups, byGroup]);
}

/** Where the money went, for one group or for all of them. */
export default function Analysis({ gid }) {
  const { store, user, fail } = useApp();
  const [groups, setGroups] = useState(null);
  const [period, setPeriod] = useState('all');
  const [picked, setWhose] = useState('all');
  const [chosen, setChosen] = useState(null);
  // An empty list that isn't sure yet may only mean that there's no connection.
  useEffect(() => store.watchGroups(user.uid, (list, sure = true) => setGroups(sure ? list : null), fail), [store, user.uid, fail]);

  const one = gid && groups?.find((g) => g.id === gid);
  // The browser's Back key can change the group while someone from the last one is still picked.
  const whose = (one ? one.members[picked] : picked === 'me') ? picked : 'all';
  // Money in different currencies can't be added up, so only one is shown at a time.
  const currencies = [...new Set([...(groups ?? [])].sort((a, b) => b.createdAt - a.createdAt).map((g) => g.currency))];
  const currency = one ? one.currency : (currencies.includes(chosen) ? chosen : currencies[0]) ?? 'INR';
  const shown = useMemo(() => groups && (gid ? groups.filter((g) => g.id === gid) : groups.filter((g) => g.currency === currency)),
    [groups, gid, currency]);
  const all = useExpenses(shown);

  if (groups && gid && !one) return <Missing />;
  if (!all) return <Waiting>Loading the analysis…</Waiting>;

  const cash = (v) => money(v, currency);
  const meIn = (g) => Object.keys(g.members).find((id) => g.members[id].uid === user.uid);
  const me = one ? meIn(one) : 'me';
  const name = (id, g = one) => (id === meIn(g) ? asYou(g.members[id].name) : g.members[id]?.name ?? 'Former member');
  const expenses = all.filter((e) => inPeriod(e.date, period, today()));

  // "You" is a different member of each group, so across groups it is looked up for each expense.
  const idIn = (e, who) => (one ? who : meIn(e.group));
  const shareOf = (e, who) => e.splits[idIn(e, who)] ?? 0;
  const paidBy = (e, who) => paidOf(e, idIn(e, who));
  const add = (list, valueOf) => list.reduce((t, e) => t + valueOf(e), 0);

  const person = whose === 'all' ? me : whose;
  const valueOf = whose === 'all' ? (e) => e.amount : (e) => shareOf(e, whose);
  const theirs = expenses.filter((e) => valueOf(e));
  const owner = person === me ? 'Your' : `${name(person)}'s`;
  const payer = person === me ? 'You' : name(person);

  const people = one && personTotals(
    [...new Set([...Object.keys(one.members).filter((id) => !one.members[id].removed), ...expenses.flatMap((e) => [...Object.keys(payersOf(e)), ...Object.keys(e.splits)])])],
    expenses,
  );
  const listed = one && Object.entries(people).filter(([id, p]) => (p.paid || p.share) && (whose === 'all' || id === whose));
  const perGroup = !one && totalsBy(expenses, (e) => e.group.id, valueOf).map((t) => {
    const list = expenses.filter((e) => e.group.id === t.key);
    return {
      ...t, label: list[0].group.name,
      note: `Your share ${cash(add(list, (e) => shareOf(e, me)))}, you paid ${cash(add(list, (e) => paidBy(e, me)))}`,
    };
  });
  const biggest = [...theirs].sort((a, b) => valueOf(b) - valueOf(a) || b.date.localeCompare(a.date)).slice(0, 5);

  const pickGroup = (id) => { setWhose('all'); location.hash = `#/analysis${id && `/${id}`}`; };
  const filter = (label, value, onChange, options) => (
    <Field label={label}>
      <select value={value} onChange={(e) => onChange(e.target.value)}>
        {options.map(([id, text]) => <option key={id} value={id}>{text}</option>)}
      </select>
    </Field>
  );

  return (
    <article className="report">
      <div className="report-keys">
        <Key onClick={() => { location.hash = one ? `#/g/${gid}` : '#/'; }}>Back</Key>
      </div>
      <header className="machine">
        <Screws />
        <h1 className="engraved">Analysis</h1>
        <div className="filters">
          {filter('Period', period, setPeriod, Object.entries(PERIODS))}
          {filter('Group', gid ?? '', pickGroup, [['', 'All groups'], ...[...groups].sort((a, b) => b.createdAt - a.createdAt).map((g) => [g.id, g.name])])}
          {filter('Whose spending', whose, setWhose, [['all', 'Everyone'], ...(one
            ? Object.keys(one.members).filter((id) => !one.members[id].removed || all.some((e) => e.splits[id] || paidOf(e, id))).map((id) => [id, name(id)])
            : [['me', 'Only me']])])}
          {!one && currencies.length > 1 && filter('Currency', currency, setChosen, currencies.map((c) => [c, c]))}
        </div>
        <dl className="report-totals">
          <div><dt>Total spent</dt><dd>{cash(add(expenses, (e) => e.amount))}</dd></div>
          <div><dt>{owner} share</dt><dd>{cash(add(expenses, (e) => shareOf(e, person)))}</dd></div>
          <div><dt>{payer} paid</dt><dd>{cash(add(expenses, (e) => paidBy(e, person)))}</dd></div>
        </dl>
      </header>

      <div className="receipt">
        {!theirs.length && !listed?.length && <p className="receipt-empty">No expenses here{period === 'all' ? ' yet' : ' in this period'}.</p>}
        {theirs.length > 0 && (
          <>
            {whose !== 'all' && <p className="report-note">These show {person === me ? 'your' : `${name(person)}'s`} share of each expense.</p>}
            <h2>Where the money went</h2>
            <CategoryBars totals={byCategory(theirs, valueOf)} cash={cash} />
            <h2>When</h2>
            <Columns points={overTime(theirs, valueOf)} cash={cash} />
          </>
        )}
        {listed?.length > 0 && (
          <>
            <h2>Who paid extra</h2>
            <SplitChart people={Object.fromEntries(listed)} name={name} cash={cash} />
            <ul>
              {listed.map(([id, p]) => {
                const extra = p.paid - p.share;
                return (
                  <li key={id} className="line">
                    <span className="line-main">
                      <span>{name(id)}</span>
                      <span className={extra > 0 ? 'plus' : extra < 0 ? 'minus' : ''}>
                        {extra > 0 ? `${cash(extra)} extra` : extra < 0 ? `${cash(-extra)} less` : 'even'}
                      </span>
                    </span>
                  </li>
                );
              })}
            </ul>
            <p className="report-note">Extra or less is what they paid compared with their share. Money paid back later isn't counted here.</p>
          </>
        )}
        {perGroup?.length > 0 && (
          <>
            <h2>Group by group</h2>
            <Bars rows={perGroup} cash={cash} />
          </>
        )}
        {biggest.length > 0 && (
          <>
            <h2>Biggest expenses</h2>
            <ul>
              {biggest.map((e) => (
                <li key={e.id} className="line">
                  <span className="line-main"><span>{emojiFor(e)} {e.desc}</span><span>{cash(valueOf(e))}</span></span>
                  <span className="line-sub">{shortDate(e.date)}{!one && `, ${e.group.name}`}, {payerNames(e, (id) => name(id, e.group))} paid</span>
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
    </article>
  );
}
