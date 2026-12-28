import { emojiFor } from '../lib/categories.js';
import { WEEKDAYS, daysDue, lastDay } from '../lib/month.js';
import { Dialog } from './ui.jsx';

const icon = (bill) => emojiFor(bill.paid ?? { desc: bill.name });

/** One month as a calendar, with each bill's picture on the days it falls on. */
export default function Calendar({ title, month, bills, onClose }) {
  const first = new Date(`${month}-01T00:00Z`).getUTCDay();
  const days = [...Array(Number(lastDay(month).slice(8))).keys()].map((d) => d + 1);
  const lines = bills.map((bill) => ({ ...bill, days: daysDue(bill, month) }));
  const about = (bill) => (bill.every === 'day' ? 'Every day'
    : bill.every === 'week' ? `Every ${WEEKDAYS[bill.due]}`
      : bill.days.length ? `On day ${bill.days[0]}` : 'No fixed date');

  return (
    <Dialog title={title} onClose={onClose}>
      <div className="calendar">
        {WEEKDAYS.map((day) => <b key={day} aria-hidden="true">{day.slice(0, 2)}</b>)}
        {[...Array(first).keys()].map((i) => <span key={`gap${i}`} />)}
        {days.map((day) => {
          const here = lines.filter((bill) => bill.days.includes(day));
          return (
            <div key={day} role="img" aria-label={[day, ...here.map((b) => b.name)].join(', ')}>
              <span>{day}</span>
              <span>{here.map((b) => <i key={b.id}>{icon(b)}</i>)}</span>
            </div>
          );
        })}
      </div>
      {lines.length ? (
        <ul className="calendar-key">
          {lines.map((bill) => <li key={bill.id}><span aria-hidden="true">{icon(bill)}</span> <b>{bill.name}</b> · {about(bill)}{bill.paid ? ' · ✓ Paid' : ''}</li>)}
        </ul>
      ) : <p className="empty">No bills this month.</p>}
    </Dialog>
  );
}
