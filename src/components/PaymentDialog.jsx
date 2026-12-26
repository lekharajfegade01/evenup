import { useState } from 'react';
import { parseAmount, toInput } from '../lib/money.js';
import { today } from '../lib/format.js';
import { Dialog, Field, Key, useApp } from './ui.jsx';
import DeleteKey from './DeleteKey.jsx';

export default function PaymentDialog({ group, me, name, bal, entry, preset, onClose }) {
  const { store, user, fail } = useApp();
  const start = entry ? { from: entry.paidBy, to: Object.keys(entry.splits)[0], amount: entry.amount } : preset;
  // Leave out removed people, unless they still owe, are owed or are on this payment.
  const ids = [...new Set([
    ...Object.keys(group.members).filter((id) => !group.members[id].removed || bal[id]),
    ...(start ? [start.from, start.to] : []),
  ])];
  const [from, setFrom] = useState(start?.from ?? me);
  const [to, setTo] = useState(start?.to ?? ids.find((id) => id !== me));
  const [amountText, setAmountText] = useState(start ? toInput(start.amount) : '');
  const [date, setDate] = useState(entry?.date ?? today());
  const amount = parseAmount(amountText);
  const people = ids.map((id) => <option key={id} value={id}>{name(id)}</option>);

  const save = (e) => {
    e.preventDefault();
    store.saveEntry(group.id, {
      ...(entry && { id: entry.id }),
      type: 'payment', desc: '', amount, paidBy: from, mode: 'exact', splits: { [to]: amount }, date,
      createdAt: entry?.createdAt ?? Date.now(),
      createdBy: entry?.createdBy ?? user.uid,
    }).catch(fail);
    onClose();
  };

  return (
    <Dialog title={entry ? 'Edit payment' : 'Settle up'} onClose={onClose}>
      <form onSubmit={save}>
        <p className="panel-text">This records a payment you made elsewhere. It doesn't move any money.</p>
        <div className="pair">
          <Field label="Who paid"><select value={from} onChange={(e) => setFrom(e.target.value)}>{people}</select></Field>
          <Field label="Who received"><select value={to} onChange={(e) => setTo(e.target.value)}>{people}</select></Field>
        </div>
        <Field label={`Amount (${group.currency})`}>
          <input className="amount" inputMode="decimal" autoComplete="off" value={amountText} required
            onChange={(e) => setAmountText(e.target.value)} placeholder="0.00" />
        </Field>
        <Field label="Date">
          <input type="date" value={date} onChange={(e) => setDate(e.target.value)} required />
        </Field>
        {from === to && <p className="hint" role="status">Pick two different people.</p>}
        <Key type="submit" primary wide disabled={!amount || from === to}>{entry ? 'Save changes' : 'Record payment'}</Key>
        {entry && <DeleteKey what="payment" onDelete={() => { store.deleteEntry(group.id, entry.id).catch(fail); onClose(); }} />}
      </form>
    </Dialog>
  );
}
