import { useState } from 'react';
import { balances, parseAmount, toInput, typedAmount } from '../lib/money.js';
import { settle, unitsOf } from '../lib/units.js';
import { today } from '../lib/format.js';
import { isSame } from '../lib/activity.js';
import { Dialog, Field, Key, useApp } from './ui.jsx';
import DeleteKey from './DeleteKey.jsx';

export default function PaymentDialog({ group, me, name, bal, entries, entry, preset, onAdded, onClose }) {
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
  const options = (list) => list.map((id) => <option key={id} value={id}>{name(id)}</option>);
  // Nobody pays themselves: choosing the receiver as the payer swaps the two.
  const choosePayer = (id) => {
    if (id === to) setTo(from);
    setFrom(id);
  };

  const next = {
    type: 'payment', desc: '', amount, paidBy: from, mode: 'exact', splits: { [to]: amount }, date,
    createdAt: entry?.createdAt ?? Date.now(),
    createdBy: entry?.createdBy ?? user.uid,
  };
  // Bill photos are only kept until everyone is settled up.
  const photos = entries.filter((e) => e.photo).map((e) => e.id);
  const even = amount > 0 && Boolean(to) && Object.values(settle(balances([], [...entries.filter((e) => e.id !== entry?.id), next]), unitsOf(group)).net)
    .every((v) => v === 0);
  const clears = even && photos.length > 0;

  const save = (e) => {
    e.preventDefault();
    const changed = !entry || !isSame(entry, next);
    if (!entry) {
      store.addEntry(group.id, next).catch((err) => fail(err, "That wasn't saved. You, or someone on it, may have been removed from the group."));
      onAdded({ kind: 'payment', amount, from: name(from), to: name(to), even });
    } else if (changed) store.editEntry(group.id, entry, next).catch((err) => fail(err, "Your change wasn't saved. Someone has deleted this payment."));
    if (changed && clears) store.clearPhotos(group.id, photos).catch(fail);
    onClose();
  };

  return (
    <Dialog title={entry ? 'Edit payment' : 'Settle up'} onClose={onClose}>
      <form onSubmit={save}>
        <p className="panel-text">This keeps a record that someone paid. It doesn't move any money.</p>
        <div className="pair">
          <Field label="Who paid"><select value={from} onChange={(e) => choosePayer(e.target.value)}>{options(ids)}</select></Field>
          <Field label="Who received"><select value={to} onChange={(e) => setTo(e.target.value)}>{options(ids.filter((id) => id !== from))}</select></Field>
        </div>
        <Field label={`Amount (${group.currency})`}>
          <input className="amount" inputMode="decimal" autoComplete="off" value={amountText} required
            onChange={(e) => setAmountText(typedAmount(e.target.value, amountText))} placeholder="0.00" />
        </Field>
        <Field label="Date">
          <input type="date" value={date} onChange={(e) => setDate(e.target.value)} min="2000-01-01" max="2099-12-31" required />
        </Field>
        {clears && <p className="hint note" role="status">This settles everyone up, so {photos.length === 1 ? 'the bill photo' : `all ${photos.length} bill photos`} in this group will be deleted.</p>}
        <Key type="submit" primary wide disabled={!amount || !to}>{entry ? 'Save changes' : 'Record payment'}</Key>
        {entry && <DeleteKey what="payment" onDelete={() => { store.deleteEntry(group.id, entry).catch(fail); onClose(); }} />}
      </form>
    </Dialog>
  );
}
