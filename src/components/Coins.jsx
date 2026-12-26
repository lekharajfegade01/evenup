import { useEffect } from 'react';
import { CURRENCIES, money } from '../lib/format.js';

/** A short coin animation after something is saved: into the slot for an expense, across to the receiver for a payment. */
export default function Coins({ kind, amount, from, to, even, currency, onEnd }) {
  // A timer, because nothing plays (or ends) for people who ask for less motion.
  useEffect(() => {
    const t = setTimeout(onEnd, 1900);
    return () => clearTimeout(t);
  }, []);
  const sign = CURRENCIES[currency] ?? '';
  const coin = <i className="coin">{sign.length < 3 ? sign : ''}</i>;
  return (
    <div className="coins">
      {kind === 'payment' ? (
        <div className="coins-pass" aria-hidden="true">
          <b>{initial(from)}</b>
          {[0, 1, 2].map((i) => <span key={i} style={{ '--i': i }}><span>{coin}</span></span>)}
          <b>{initial(to)}</b>
        </div>
      ) : <div className="coins-slot" aria-hidden="true"><span>{coin}</span></div>}
      <p>{even ? 'All settled up' : `${money(amount, currency)} ${kind === 'payment' ? 'paid' : 'added'}`}</p>
    </div>
  );
}

const initial = (name) => [...name][0]?.toUpperCase();
