import { useState } from 'react';
import { parseAmount, splitEqual, splitParts, sum, toInput, typedAmount } from '../lib/money.js';
import { money, shortDate, today } from '../lib/format.js';
import { oddShares, unitsOf } from '../lib/units.js';
import { listNames } from '../lib/names.js';
import { isSame } from '../lib/activity.js';
import { CATEGORIES, guessCategory } from '../lib/categories.js';
import { Dialog, Field, Key, KeyBank, useApp } from './ui.jsx';
import BillPhoto from './BillPhoto.jsx';
import DeleteKey from './DeleteKey.jsx';

const MODES = [['equal', 'Equally'], ['exact', 'Amount'], ['percent', 'Percent'], ['shares', 'Shares']];
const PAYER_MODES = [['exact', 'Amount'], ['percent', 'Percent']];
const SEVERAL = 'several';
const inputs = (values) => Object.fromEntries(Object.entries(values ?? {}).map(([id, v]) => [id, toInput(v)]));

/** Reads what was typed for each person. There are `parts`, in money, only once it all adds up. */
function assign(mode, typed, ids, amount, cash) {
  const values = Object.fromEntries(ids.map((id) => [id, typed[id]?.trim() ? parseAmount(typed[id]) : 0]));
  if (Object.values(values).includes(null)) return { hint: 'Use plain numbers with up to 2 decimals.' };
  const given = Object.fromEntries(Object.entries(values).filter(([, v]) => v));
  const total = sum(given);
  if (mode === 'shares') {
    if (!total) return { hint: 'Give at least one person a share.' };
    if (Math.max(...Object.values(given)) > 10000) return { hint: 'Use up to 100 shares for a person.' };
    // "About" when the bill doesn't divide exactly, as the odd paise then go to some and not to others.
    const about = (amount * 100) % total ? 'about ' : '';
    return { given, parts: splitParts(amount, given), hint: `${total / 100} ${total === 100 ? 'share' : 'shares'} in all, ${about}${cash(Math.round((amount * 100) / total))} for each share.` };
  }
  const left = (mode === 'exact' ? amount : 10000) - total;
  const show = (v) => (mode === 'exact' ? cash(v) : `${toInput(v)}%`);
  if (left) return { hint: left > 0 ? `${show(left)} left to assign.` : `${show(-left)} too much.` };
  return { given, parts: mode === 'exact' ? given : splitParts(amount, given), hint: 'Adds up.' };
}

export default function ExpenseDialog({ group, me, name, entry, preset, onAdded, onClose }) {
  // A new expense can start out filled in, as a monthly bill does from the last time it was paid.
  const from = entry ?? preset?.from;
  const { store, user, fail } = useApp();
  // Leave out removed people, unless they are already on this entry.
  const onEntry = entry ? [entry.paidBy, ...Object.keys(entry.payers ?? {}), ...Object.keys(entry.splits)] : [];
  const ids = [...new Set([...Object.keys(group.members).filter((id) => !group.members[id].removed), ...onEntry])];
  const [desc, setDesc] = useState(entry?.desc ?? preset?.desc ?? '');
  const [amountText, setAmountText] = useState(() => { const v = entry?.amount ?? preset?.amount; return v ? toInput(v) : ''; });
  const [picked, setPicked] = useState(from?.category); // until then, the category follows the description
  const [paidBy, setPaidBy] = useState(from?.payers ? SEVERAL : from?.paidBy ?? me);
  const [payerMode, setPayerMode] = useState(from?.payersPct ? 'percent' : 'exact');
  const [paid, setPaid] = useState(() => ({ exact: inputs(from?.payers), percent: inputs(from?.payersPct) }));
  const [photo, setPhoto] = useState(undefined); // undefined: as it was, null: taken out
  const [date, setDate] = useState(entry?.date ?? preset?.date ?? today());
  const [mode, setMode] = useState(from?.mode ?? 'equal');
  const [included, setIncluded] = useState(() => new Set(from?.mode === 'equal' ? Object.keys(from.splits) : ids));
  const [typed, setTyped] = useState(() => ({
    exact: from?.mode === 'exact' ? inputs(from.splits) : {},
    percent: inputs(from?.pct),
    shares: from?.shares ? inputs(from.shares) : Object.fromEntries(ids.map((id) => [id, '1'])),
  }));

  // A new expense asks only what it was and how much. The rest opens on a tap, or by itself where it isn't the usual.
  const [more, setMore] = useState(() => Boolean(entry || from?.payers || (from && from.mode !== 'equal')) || !ids.some((id) => included.has(id)));

  const amount = parseAmount(amountText);
  const cash = (v) => money(v, group.currency);
  const several = paidBy === SEVERAL;

  let split = {};
  let payers = {};
  if (!amount) split.hint = amountText ? 'Enter an amount above zero, like 250 or 99.50.' : 'Enter the amount to see each share.';
  else {
    if (several) payers = assign(payerMode, paid[payerMode], ids, amount, cash);
    if (mode === 'equal') {
      const who = ids.filter((id) => included.has(id));
      split = who.length
        ? { parts: splitEqual(amount, who), hint: `${amount % who.length ? 'about ' : ''}${cash(Math.round(amount / who.length))} each, split between ${who.length}.` }
        : { hint: 'Pick at least one person.' };
    } else split = assign(mode, typed[mode], ids, amount, cash);
  }
  const ready = split.parts && (!several || payers.parts);

  const save = (e) => {
    e.preventDefault();
    if (!ready) return;
    const above0 = (parts) => Object.fromEntries(Object.entries(parts).filter(([, v]) => v > 0));
    const paidIn = several ? above0(payers.parts) : { [paidBy]: amount };
    const biggest = Object.keys(paidIn).reduce((a, b) => (paidIn[b] > paidIn[a] ? b : a));
    const next = {
      type: 'expense', desc: desc.trim(), amount, paidBy: biggest, mode, date,
      splits: above0(split.parts),
      ...(mode === 'percent' && { pct: split.given }),
      ...(mode === 'shares' && { shares: split.given }),
      ...(Object.keys(paidIn).length > 1 && { payers: paidIn, ...(payerMode === 'percent' && { payersPct: payers.given }) }),
      ...(picked && { category: picked }),
      ...(photo ? { photo: Date.now() } : photo !== null && entry?.photo && { photo: entry.photo }),
      createdAt: entry?.createdAt ?? Date.now(),
      createdBy: entry?.createdBy ?? user.uid,
    };
    // Not awaited: Firestore applies it on the device at once and syncs in the background.
    if (!entry) {
      store.addEntry(group.id, next, photo).catch((err) => fail(err, "That wasn't saved. You, or someone on it, may have been removed from the group."));
      onAdded({ kind: 'expense', amount });
    } else if (!isSame(entry, next)) store.editEntry(group.id, entry, next, photo).catch((err) => fail(err, "Your change wasn't saved. Someone has deleted this expense."));
    onClose();
  };

  const sharing = ids.filter((id) => included.has(id)).length;
  const usual = [
    `Paid by ${paidBy === me ? 'you' : name(paidBy)}`,
    sharing === ids.length ? 'split equally' : `split equally between ${sharing}`,
    date === today() ? 'today' : shortDate(date),
  ].join(', ');

  const odd = mode === 'shares' && split.given ? oddShares(split.given, unitsOf(group)) : {};

  const toggle = (id) => {
    const next = new Set(included);
    if (!next.delete(id)) next.add(id);
    setIncluded(next);
  };

  return (
    <Dialog title={entry ? 'Edit expense' : 'Add expense'} onClose={onClose}>
      <form onSubmit={save}>
        <Field label={`Amount (${group.currency})`}>
          <input className="amount" inputMode="decimal" autoComplete="off" value={amountText} required
            onChange={(e) => setAmountText(typedAmount(e.target.value, amountText))} placeholder="0.00" autoFocus={!entry} />
        </Field>
        <Field label="What was it for?">
          <input value={desc} onChange={(e) => setDesc(e.target.value)} maxLength={80} required pattern=".*\S.*" placeholder="Dinner" />
        </Field>
        {!more ? (
          <>
            <button type="button" className="usual" aria-expanded="false" onClick={() => setMore(true)}><span>{usual}</span><b>Change</b></button>
            <p className={`hint ${split.parts ? 'ok' : ''}`} role="status">{split.hint}</p>
          </>
        ) : (<>
        <div className="pair">
          <Field label="Category">
            <select value={picked ?? guessCategory(desc)} onChange={(e) => setPicked(e.target.value)}>
              {Object.entries(CATEGORIES).map(([id, [text, emoji]]) => <option key={id} value={id}>{emoji} {text}</option>)}
            </select>
          </Field>
          <Field label="Date">
            <input type="date" value={date} onChange={(e) => setDate(e.target.value)} min="2000-01-01" max="2099-12-31" required />
          </Field>
        </div>
        <Field label="Paid by">
          <select value={paidBy} onChange={(e) => setPaidBy(e.target.value)}>
            {ids.map((id) => <option key={id} value={id}>{name(id)}</option>)}
            {ids.length > 1 && (
              <option value={SEVERAL}>{ids.length > 2 ? '2 or more people' : ids.includes(me) ? 'Both of us' : 'Both of them'}</option>
            )}
          </select>
        </Field>
        {several && (
          <section aria-label="Who paid how much">
            <KeyBank label="Who paid how much" name="payer-mode" options={PAYER_MODES} value={payerMode} onChange={setPayerMode} />
            <Amounts {...{ ids, name, cash }} mode={payerMode} currency={group.currency} parts={payers.parts}
              typed={paid[payerMode]} onType={(values) => setPaid({ ...paid, [payerMode]: values })} />
            <p className={`hint ${payers.parts ? 'ok' : ''}`} role="status">{payers.hint}</p>
          </section>
        )}

        <section aria-label="Split">
          <KeyBank label="Split" name="mode" options={MODES} value={mode} onChange={setMode} />
          {mode === 'shares' && <p className="hint note">A share is one part of the bill. Give 2 to a name that stands for two people.</p>}
          {mode !== 'equal' ? (
            <Amounts {...{ ids, name, cash, mode }} currency={group.currency} parts={split.parts}
              typed={typed[mode]} onType={(values) => setTyped({ ...typed, [mode]: values })} />
          ) : (
            <ul className="shares">
              {ids.map((id) => (
                <li key={id}>
                  <label>
                    <input type="checkbox" className="peg" checked={included.has(id)} onChange={() => toggle(id)} />
                    <span>{name(id)}</span>
                    <b>{split.parts?.[id] ? cash(split.parts[id]) : ''}</b>
                  </label>
                </li>
              ))}
            </ul>
          )}
          <p className={`hint ${split.parts ? 'ok' : ''}`} role="status">{split.hint}</p>
          <div role="status">
            {odd.couple && <p className="warn">{listNames(odd.couple.map(name))} are each listed, so give each of them 1, unless one should really pay more.</p>}
            {odd.same && <p className="warn">Everyone has the same number, so this is the same as Equally. Change a number only if someone should pay more.</p>}
          </div>
        </section>
        </>)}

        <BillPhoto gid={group.id} entry={entry} draft={photo} onChange={setPhoto} />

        <Key type="submit" primary wide disabled={!ready}>{entry ? 'Save changes' : 'Save expense'}</Key>
        {entry && <DeleteKey what="expense" onDelete={() => { store.deleteEntry(group.id, entry).catch(fail); onClose(); }} />}
      </form>
    </Dialog>
  );
}

/** A box to type in for each person, or for shares a count to tap up and down. What isn't typed in money also shows what it comes to. */
function Amounts({ ids, name, cash, mode, currency, parts, typed, onType }) {
  const who = (id) => <span>{name(id)}{mode !== 'exact' && parts?.[id] > 0 && <small>{cash(parts[id])}</small>}</span>;
  // Shares are tapped up and down, so a digit typed beside the 1 already there can't make it 10.
  const count = (id) => (parseAmount(typed[id] || '0') ?? 0) / 100;
  const step = (id, by) => onType({ ...typed, [id]: String(Math.min(100, Math.max(0, count(id) + by))) });
  return (
    <ul className="shares">
      {ids.map((id) => (
        <li key={id}>
          {mode === 'shares' ? (
            <div>
              {who(id)}
              <Key small aria-label={`One share less for ${name(id)}`} disabled={count(id) <= 0} onClick={() => step(id, -1)}>−</Key>
              <output className="count" aria-label={`Shares for ${name(id)}`}>{count(id)}</output>
              <Key small aria-label={`One share more for ${name(id)}`} disabled={count(id) >= 100} onClick={() => step(id, 1)}>+</Key>
            </div>
          ) : (
            <label>
              {who(id)}
              <span className="slot short">
                <input inputMode="decimal" autoComplete="off" value={typed[id] ?? ''} placeholder="0"
                  onChange={(e) => onType({ ...typed, [id]: typedAmount(e.target.value, typed[id]) })} />
              </span>
              <span className="unit">{mode === 'exact' ? currency : '%'}</span>
            </label>
          )}
        </li>
      ))}
    </ul>
  );
}
