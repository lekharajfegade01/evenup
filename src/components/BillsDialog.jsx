import { useState } from 'react';
import { EVERY, WEEKDAYS, billsOf, lastDay, monthOf } from '../lib/month.js';
import { shortDate, today } from '../lib/format.js';
import { parseAmount, toInput, typedAmount } from '../lib/money.js';
import { newId } from '../lib/store.js';
import { Dialog, Field, Key, useApp } from './ui.jsx';

const MOST = 20;
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const two = (n) => String(n).padStart(2, '0');
// 2028 is a leap year, so February offers its 29th.
const daysOf = (month) => Number(lastDay(`2028-${month}`).slice(8));
const yearDay = (month, day) => `${month}-${two(Math.min(Number(day), daysOf(month)))}`; // as many as the database rules take

/** Edits the bill `billId`, or adds one new bill when there is none. The other bills are saved as they were. */
export default function BillsDialog({ group, billId, cash, onClose }) {
  const { store, fail } = useApp();
  const blank = () => ({ id: newId(), name: '', amount: '', every: 'month', from: `${monthOf(today())}-01` });
  const [lines, setLines] = useState(() => {
    const bills = billsOf(group).map((b) => ({ ...b, amount: toInput(b.amount) }));
    return billId || bills.length >= MOST ? bills : [...bills, blank()];
  });
  const [saved] = useState(() => new Set(billsOf(group).map((b) => b.id)));
  const shown = lines.filter((l) => (billId ? l.id === billId : !saved.has(l.id)));
  const set = (id, change) => setLines(lines.map((l) => (l.id === id ? { ...l, ...change } : l)));

  const filled = lines.filter((l) => l.name.trim() || l.amount.trim());
  const backwards = filled.some((l) => l.from && l.to && l.to < l.from);
  const ready = !backwards && filled.every((l) => l.name.trim() && parseAmount(l.amount) > 0);

  // What a bill's "when" starts as, each time how often it comes is changed.
  const often = (id, every) => set(id, { every, due: every === 'week' ? 1 : every === 'year' ? today().slice(5) : undefined });
  const when = (b) => (b.every === 'day' ? ' a day'
    : b.every === 'week' ? ` every ${WEEKDAYS[b.due]}`
      : b.every === 'year' ? ` every year on ${Number(b.due.slice(3))} ${MONTHS[b.due.slice(0, 2) - 1]}`
        : b.due ? `, due on day ${b.due}` : '');
  const lineOf = (b) => `${b.name} ${cash(b.amount)}${when(b)}${b.from ? `, from ${shortDate(b.from)}` : ''}${b.to ? `, until ${shortDate(b.to)}` : ''}`;

  const dateBox = (line, key, more) => (
    <input type="date" value={line[key] ?? ''} min="2000-01-01" max="2099-12-31" {...more}
      onClick={(e) => { try { e.target.showPicker?.(); } catch { /* the box can still be typed in */ } }} />
  );

  const save = (e) => {
    e.preventDefault();
    if (!ready) return;
    const bills = Object.fromEntries(filled.map((l) => [l.id, { name: l.name.trim(), amount: parseAmount(l.amount), every: l.every, ...(l.due !== undefined && { due: l.due }), ...(l.from && { from: l.from }), ...(l.to && { to: l.to }) }]));
    const said = billsOf({ bills }).map(lineOf);
    if (said.join() !== billsOf(group).map(lineOf).join()) store.setBills(group.id, bills, said).catch(fail);
    onClose();
  };

  return (
    <Dialog title={billId ? 'Edit bill' : 'Add bill'} onClose={onClose}>
      <form onSubmit={save}>
        {shown.map((line) => (
          <fieldset key={line.id} className="bill-line" aria-label="Bill">
            <Field label="Bill">
              <input value={line.name} onChange={(e) => set(line.id, { name: e.target.value })} maxLength={40} placeholder="Rent" />
            </Field>
            <Field label="Amount">
              <input value={line.amount} onChange={(e) => set(line.id, { amount: typedAmount(e.target.value, line.amount) })} inputMode="decimal" />
            </Field>
            {billId && <Key small aria-label={`Remove ${line.name || 'bill'}`} onClick={() => setLines(lines.filter((l) => l.id !== line.id))}>✕</Key>}
            <div className="bill-when">
              <Field label="Repeats">
                <select value={line.every} onChange={(e) => often(line.id, e.target.value)}>
                  {EVERY.map(([id, text]) => <option key={id} value={id}>{text}</option>)}
                </select>
              </Field>
              {line.every === 'month' && (
                <Field label="Due on">
                  <select value={line.due ?? ''} onChange={(e) => set(line.id, { due: e.target.value ? Number(e.target.value) : undefined })}>
                    <option value="">Any day</option>
                    {[...Array(31).keys()].map((d) => <option key={d} value={d + 1}>Day {d + 1}</option>)}
                  </select>
                </Field>
              )}
              {line.every === 'week' && (
                <Field label="Day">
                  <select value={line.due} onChange={(e) => set(line.id, { due: Number(e.target.value) })}>
                    {WEEKDAYS.map((day, d) => <option key={day} value={d}>{day}</option>)}
                  </select>
                </Field>
              )}
              {line.every === 'year' && (
                <>
                  <Field label="Month">
                    <select value={line.due.slice(0, 2)} onChange={(e) => set(line.id, { due: yearDay(e.target.value, line.due.slice(3)) })}>
                      {MONTHS.map((month, m) => <option key={month} value={two(m + 1)}>{month}</option>)}
                    </select>
                  </Field>
                  <Field label="Day">
                    <select value={line.due.slice(3)} onChange={(e) => set(line.id, { due: yearDay(line.due.slice(0, 2), e.target.value) })}>
                      {[...Array(daysOf(line.due.slice(0, 2))).keys()].map((d) => <option key={d} value={two(d + 1)}>{d + 1}</option>)}
                    </select>
                  </Field>
                </>
              )}
            </div>
            <div className="bill-when">
              <Field label="Starts">
                {/* Empty means every month, as bills saved before had no start. */}
                {dateBox(line, 'from', { onChange: (e) => set(line.id, { from: e.target.value || undefined }) })}
              </Field>
              {line.to !== undefined && (
                <Field label="Ends">
                  {/* An emptied box stays on screen, and is saved as no end. */}
                  {dateBox(line, 'to', { onChange: (e) => set(line.id, { to: e.target.value }) })}
                </Field>
              )}
            </div>
            <label className="bill-ends">
              <input type="checkbox" className="peg" checked={line.to !== undefined}
                onChange={(e) => set(line.id, { to: e.target.checked ? (line.from > today() ? line.from : today()) : undefined })} />
              <span>This bill ends</span>
            </label>
          </fieldset>
        ))}
        {!shown.length && <p className="empty">{billId ? 'This bill will be removed. Press Save.' : `A group can have ${MOST} bills. Remove one to add another.`}</p>}
        <p className="hint note">{backwards ? 'A bill cannot end before it starts.' : ready ? 'For a daily or weekly bill, give the price of one day or week. An empty start date means all months. Removing a bill keeps what was already paid.' : 'Give each bill a name and an amount above zero.'}</p>
        <Key type="submit" primary wide disabled={!ready}>Save</Key>
      </form>
    </Dialog>
  );
}
