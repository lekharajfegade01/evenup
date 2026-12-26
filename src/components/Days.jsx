import { useEffect, useRef, useState } from 'react';
import { dayTitle } from '../lib/format.js';
import { byDay } from '../lib/days.js';

/** Expenses as one fold per date. The newest date starts open; `children` draws one row. */
export default function Days({ rows, cash, children }) {
  const days = byDay(rows);
  const [chosen, setChosen] = useState({}); // date -> open or closed, once someone has pressed it
  const isOpen = ({ date }) => chosen[date] ?? date === days[0].date;
  const allOpen = days.every(isOpen);

  // An expense just added, or moved to another date, must not land in a closed day.
  const seen = useRef(null);
  useEffect(() => {
    const places = rows.map((e) => `${e.date} ${e.id}`);
    const fresh = seen.current && places.filter((p) => !seen.current.has(p));
    seen.current = new Set(places);
    if (fresh?.length === 1) setChosen((c) => ({ ...c, [fresh[0].split(' ')[0]]: true })); // many at once is the list loading
  }, [rows]);

  return (
    <div className="days">
      {days.length > 1 && (
        <button type="button" className="text-key" onClick={() => setChosen(Object.fromEntries(days.map((d) => [d.date, !allOpen])))}>
          {allOpen ? 'Close all dates' : 'Open all dates'}
        </button>
      )}
      {days.map((day) => (
        <section key={day.date} className="day">
          <h3>
            <button type="button" className="day-head" aria-expanded={isOpen(day)}
              onClick={() => setChosen({ ...chosen, [day.date]: !isOpen(day) })}>
              <span><time dateTime={day.date}>{dayTitle(day.date)}</time><small>{day.rows.length} {day.rows.length === 1 ? 'expense' : 'expenses'}</small></span>
              <b>{cash(day.total)}</b>
            </button>
          </h3>
          {isOpen(day) && <ul>{day.rows.map(children)}</ul>}
        </section>
      ))}
    </div>
  );
}
