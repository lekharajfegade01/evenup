import { useState } from 'react';
import { parseAmount, splitEqual, splitPercent, sum, toInput } from '../lib/money.js';
import { money, today } from '../lib/format.js';
import { isSame } from '../lib/activity.js';
import { Dialog, Field, Key, KeyBank, useApp } from './ui.jsx';
import DeleteKey from './DeleteKey.jsx';

const MODES = [['equal', 'Equally'], ['exact', 'By amount'], ['percent', 'By percent']];
const inputs = (values) => Object.fromEntries(Object.entries(values ?? {}).map(([id, v]) => [id, toInput(v)]));

export default function ExpenseDialog({ group, me, name, entry, onClose }) {
  const { store, user, fail } = useApp();
  // Leave out removed people, unless they are already on this entry.
  const onEntry = entry ? [entry.paidBy, ...Object.keys(entry.splits)] : [];
  const ids = [...new Set([...Object.keys(group.members).filter((id) => !group.members[id].removed), ...onEntry])];
  const [desc, setDesc] = useState(entry?.desc ?? '');
  const [amountText, setAmountText] = useState(entry ? toInput(entry.amount) : '');
  const [paidBy, setPaidBy] = useState(entry?.paidBy ?? me);
  const [date, setDate] = useState(entry?.date ?? today());
  const [mode, setMode] = useState(entry?.mode ?? 'equal');
  const [included, setIncluded] = useState(() => new Set(entry?.mode === 'equal' ? Object.keys(entry.splits) : ids));
  const [exact, setExact] = useState(() => (entry?.mode === 'exact' ? inputs(entry.splits) : {}));
  const [pct, setPct] = useState(() => inputs(entry?.pct));

  const amount = parseAmount(amountText);
  const cash = (v) => money(v, group.currency);

  // Typed values for the current mode; null marks a box that isn't a valid number.
  const typed = mode === 'exact' ? exact : pct;
  const values = Object.fromEntries(ids.map((id) => [id, typed[id]?.trim() ? parseAmount(typed[id]) : 0]));
  const nonZero = Object.fromEntries(Object.entries(values).filter(([, v]) => v));

  let splits = null;
  let hint;
  if (!amount) hint = amountText ? 'Enter an amount above zero, like 250 or 99.50.' : 'Enter the amount to see each share.';
  else if (mode === 'equal') {
    const who = ids.filter((id) => included.has(id));
    if (who.length) splits = splitEqual(amount, who);
    hint = who.length ? `${cash(Math.ceil(amount / who.length))} each, split between ${who.length}.` : 'Pick at least one person.';
  } else if (Object.values(values).includes(null)) hint = 'Use plain numbers with up to 2 decimals.';
  else {
    const left = (mode === 'exact' ? amount : 10000) - sum(values);
    const show = (v) => (mode === 'exact' ? cash(v) : `${toInput(v)}%`);
    if (left === 0) {
      splits = mode === 'exact' ? nonZero : splitPercent(amount, nonZero);
      hint = 'Adds up.';
    } else hint = left > 0 ? `${show(left)} left to assign.` : `${show(-left)} too much.`;
  }

  const save = (e) => {
    e.preventDefault();
    if (!splits) return;
    const next = {
      type: 'expense', desc: desc.trim(), amount, paidBy, mode, date,
      splits: Object.fromEntries(Object.entries(splits).filter(([, v]) => v > 0)),
      ...(mode === 'percent' && { pct: nonZero }),
      createdAt: entry?.createdAt ?? Date.now(),
      createdBy: entry?.createdBy ?? user.uid,
    };
    // Not awaited: Firestore applies it on the device at once and syncs in the background.
    if (!entry) store.addEntry(group.id, next).catch(fail);
    else if (!isSame(entry, next)) store.editEntry(group.id, entry, next).catch(fail);
    onClose();
  };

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
            onChange={(e) => setAmountText(e.target.value)} placeholder="0.00" autoFocus={!entry} />
        </Field>
        <Field label="What was it for?">
          <input value={desc} onChange={(e) => setDesc(e.target.value)} maxLength={80} required pattern=".*\S.*" placeholder="Dinner" />
        </Field>
        <div className="pair">
          <Field label="Paid by">
            <select value={paidBy} onChange={(e) => setPaidBy(e.target.value)}>
              {ids.map((id) => <option key={id} value={id}>{name(id)}</option>)}
            </select>
          </Field>
          <Field label="Date">
            <input type="date" value={date} onChange={(e) => setDate(e.target.value)} required />
          </Field>
        </div>

        <KeyBank label="Split" name="mode" options={MODES} value={mode} onChange={setMode} />

        <ul className="shares">
          {ids.map((id) => (
            <li key={id}>
              {mode === 'equal' ? (
                <label>
                  <input type="checkbox" className="peg" checked={included.has(id)} onChange={() => toggle(id)} />
                  <span>{name(id)}</span>
                  <b>{splits?.[id] ? cash(splits[id]) : ''}</b>
                </label>
              ) : (
                <label>
                  <span>{name(id)}</span>
                  <span className="slot short">
                    <input inputMode="decimal" autoComplete="off" value={typed[id] ?? ''} placeholder="0"
                      onChange={(e) => (mode === 'exact' ? setExact : setPct)({ ...typed, [id]: e.target.value })} />
                  </span>
                  <span className="unit">{mode === 'exact' ? group.currency : '%'}</span>
                </label>
              )}
            </li>
          ))}
        </ul>
        <p className={`hint ${splits ? 'ok' : ''}`} role="status">{hint}</p>

        <Key type="submit" primary wide disabled={!splits}>{entry ? 'Save changes' : 'Save expense'}</Key>
        {entry && <DeleteKey what="expense" onDelete={() => { store.deleteEntry(group.id, entry).catch(fail); onClose(); }} />}
      </form>
    </Dialog>
  );
}
