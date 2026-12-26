import { CATEGORIES } from '../lib/categories.js';
import { shortDate, today } from '../lib/format.js';

const percent = (v, total) => (v / total < 0.01 ? 'under 1%' : `${Math.round((v / total) * 100)}%`);

/** One bar per row, longest first: `rows` are { key, label, value, note }. */
export function Bars({ rows, cash }) {
  const room = Math.max(...rows.map((r) => cash(r.value).length));
  return (
    <figure className="chart" style={{ '--room': `${room + 1}ch` }}>
      <ul>
        {rows.map((r) => (
          <li key={r.key}>
            <b>{r.label}</b>
            <span className="bar paid"><i style={{ '--size': r.value / rows[0].value }} /><span>{cash(r.value)}</span></span>
            <small>{r.note}</small>
          </li>
        ))}
      </ul>
    </figure>
  );
}

export function CategoryBars({ totals, cash }) {
  const all = totals.reduce((sum, t) => sum + t.value, 0);
  return (
    <Bars cash={cash} rows={totals.map((t) => ({
      ...t, label: `${CATEGORIES[t.key][1]} ${CATEGORIES[t.key][0]}`,
      note: `${percent(t.value, all)}, ${t.count} ${t.count === 1 ? 'expense' : 'expenses'}`,
    }))} />
  );
}

/** "20 Dec", "Dec" or "2026", for a key made by overTime. */
function when(key) {
  if (key.length === 10) return shortDate(key);
  if (key.length === 4) return key;
  const year = key.slice(0, 4) !== today().slice(0, 4) && { year: '2-digit' };
  return new Date(`${key}-01T12:00`).toLocaleDateString(undefined, { month: 'short', ...year });
}

/** Spending over time as columns, with the same numbers in a list below. */
export function Columns({ points, cash }) {
  const top = points.reduce((a, b) => (b.value > a.value ? b : a));
  const every = Math.ceil(points.length / 4); // as many dates as fit side by side on a phone
  return (
    <figure className="chart columns">
      <figcaption>{points.length > 1 ? `Most: ${when(top.key)}, ${cash(top.value)}` : `All on ${when(top.key)}`}</figcaption>
      <ol className={every > 1 ? 'dense' : ''}>
        {points.map((p, i) => (
          <li key={p.key} tabIndex={0}>
            {p.value > 0 && <i style={{ '--size': p.value / top.value }} />}
            {i % every === 0 && points.length - i >= every && <span aria-hidden="true">{when(p.key)}</span>}
            <span className="chart-tip">{when(p.key)}: {cash(p.value)}</span>
          </li>
        ))}
      </ol>
      <details>
        <summary>See the amounts</summary>
        <ul>{points.filter((p) => p.value).map((p) => <li key={p.key}><span>{when(p.key)}</span><b>{cash(p.value)}</b></li>)}</ul>
      </details>
    </figure>
  );
}
