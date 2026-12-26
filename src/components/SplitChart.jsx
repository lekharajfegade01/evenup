const percent = (v, total) => `${Math.round((v / total) * 100)}%`;

/** Paid and share for each person, drawn as ink bars on paper. All bars use the same scale. */
export default function SplitChart({ people, name, cash }) {
  const rows = Object.entries(people).filter(([, p]) => p.paid || p.share);
  const total = rows.reduce((t, [, p]) => t + p.paid, 0);
  if (!total) return null;
  const top = Math.max(...rows.flatMap(([, p]) => [p.paid, p.share]));
  const room = Math.max(...rows.flatMap(([, p]) => [cash(p.paid).length, cash(p.share).length]));

  return (
    <figure className="chart" style={{ '--room': `${room + 1}ch` }}>
      <figcaption><span className="paid">Paid</span><span className="share">Share</span></figcaption>
      <ul>
        {rows.map(([id, p]) => (
          <li key={id} tabIndex={0}>
            <b>{name(id)}</b>
            {['paid', 'share'].map((kind) => (
              <span key={kind} className={`bar ${kind}`}>
                <i style={{ '--size': p[kind] / top }} />
                <span><span className="sr-only">{kind} </span>{cash(p[kind])}</span>
              </span>
            ))}
            <span className="chart-tip">Paid {percent(p.paid, total)} of the total, share is {percent(p.share, total)}</span>
          </li>
        ))}
      </ul>
    </figure>
  );
}
