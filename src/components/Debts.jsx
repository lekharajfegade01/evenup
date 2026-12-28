import { verb } from '../lib/names.js';
import { isDemo } from '../lib/store.js';
import { Key, useApp } from './ui.jsx';

/** The fewest payments that settle the group, each with a key to record it and one to nudge whoever owes you. */
export default function Debts({ group, plan, together, withMe, name, cash, alone, onPay, onExplain }) {
  const { fail } = useApp();

  const remind = (p) => {
    const link = isDemo ? '' : ` ${location.href.split('#')[0]}#/g/${group.id}`;
    const text = `Hi ${name(p.from)}, you owe ${together[p.to] ? 'us' : 'me'} ${cash(p.amount)} for "${group.name}".${link}`;
    if (navigator.share) navigator.share({ text }).catch((err) => { if (err.name !== 'AbortError') fail(err); });
    else window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank', 'noopener');
  };

  return (
    <>
      <div className="tray">
        {plan.length === 0 && <p>{alone ? 'Add people to start splitting.' : 'Nobody owes anything.'}</p>}
        <ul>
          {plan.map((p) => (
            <li key={p.from + p.to}>
              <span>{name(p.from)} {verb(name(p.from), 'pay', together[p.from])} {name(p.to)}</span>
              <b>{cash(p.amount)}</b>
              <span className="row-keys">
                <Key small onClick={() => onPay(p)}
                  aria-label={`Mark paid: ${name(p.from)} to ${name(p.to)}, ${cash(p.amount)}`}>Mark paid</Key>
                {withMe(p.to) && <Key small onClick={() => remind(p)} aria-label={`Remind ${name(p.from)}`}>Remind</Key>}
              </span>
            </li>
          ))}
        </ul>
      </div>
      {onExplain && <Key small className="explain" onClick={onExplain}>How it's worked out</Key>}
    </>
  );
}
