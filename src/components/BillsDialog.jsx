import { useState } from 'react';
import { billsOf } from '../lib/month.js';
import { parseAmount, toInput, typedAmount } from '../lib/money.js';
import { newId } from '../lib/store.js';
import { Dialog, Field, Key, useApp } from './ui.jsx';

const MOST = 20; // as many as the database rules take

export default function BillsDialog({ group, cash, onClose }) {
  const { store, fail } = useApp();
  const blank = () => ({ id: newId(), name: '', amount: '' });
  const [lines, setLines] = useState(() => {
    const bills = billsOf(group).map((b) => ({ ...b, amount: toInput(b.amount) }));
    return bills.length ? bills : [blank()];
  });
  const set = (id, change) => setLines(lines.map((l) => (l.id === id ? { ...l, ...change } : l)));

  const filled = lines.filter((l) => l.name.trim() || l.amount.trim());
  const ready = filled.every((l) => l.name.trim() && parseAmount(l.amount) > 0);

  const save = (e) => {
    e.preventDefault();
    if (!ready) return;
    const bills = Object.fromEntries(filled.map((l) => [l.id, { name: l.name.trim(), amount: parseAmount(l.amount) }]));
    const said = billsOf({ bills }).map((b) => `${b.name} ${cash(b.amount)}`);
    if (said.join() !== billsOf(group).map((b) => `${b.name} ${cash(b.amount)}`).join()) store.setBills(group.id, bills, said).catch(fail);
    onClose();
  };

  return (
    <Dialog title="Monthly bills" onClose={onClose}>
      <form onSubmit={save}>
        {lines.map((line, i) => (
          <fieldset key={line.id} className="bill-line" aria-label={`Bill ${i + 1}`}>
            <Field label="Bill">
              <input value={line.name} onChange={(e) => set(line.id, { name: e.target.value })} maxLength={40} placeholder="Rent" />
            </Field>
            <Field label="Amount">
              <input value={line.amount} onChange={(e) => set(line.id, { amount: typedAmount(e.target.value, line.amount) })} inputMode="decimal" />
            </Field>
            <Key small aria-label={`Remove ${line.name || `bill ${i + 1}`}`} onClick={() => setLines(lines.filter((l) => l.id !== line.id))}>✕</Key>
          </fieldset>
        ))}
        {lines.length < MOST && <button type="button" className="text-key" onClick={() => setLines([...lines, blank()])}>Add another bill</button>}
        <p className="hint note">{ready ? 'Removing a bill keeps what was already paid.' : 'Give each bill a name and an amount above zero.'}</p>
        <Key type="submit" primary wide disabled={!ready}>Save</Key>
      </form>
    </Dialog>
  );
}
