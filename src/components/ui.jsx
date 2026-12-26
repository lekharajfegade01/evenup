import { createContext, useContext, useEffect, useRef, useState } from 'react';
import { CURRENCIES, money } from '../lib/format.js';

export const AppContext = createContext(null);
export const useApp = () => useContext(AppContext);

/** A physical key: the button is the well cut into the panel, the span is the cap that travels. */
export function Key({ primary, danger, small, wide, children, className = '', ...props }) {
  const kind = [primary && 'primary', danger && 'danger', small && 'small', wide && 'wide', className]
    .filter(Boolean).join(' ');
  return <button type="button" className={`key ${kind}`} {...props}><span>{children}</span></button>;
}

/** Linked keys like a tape deck: pressing one pops the others up. */
export function KeyBank({ label, name, options, value, onChange }) {
  return (
    <fieldset className="keybank">
      <legend>{label}</legend>
      <div>
        {options.map(([id, text]) => (
          <label key={id} className="key latch">
            <input type="radio" name={name} checked={value === id} onChange={() => onChange(id)} />
            <span>{text}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

/** Choices shown as small pictures: [id, name, picture]. */
export function Pictures({ label, name, options, value, onChange }) {
  return (
    <fieldset className="pictures">
      <legend>{label}</legend>
      <div>
        {options.map(([id, text, picture]) => (
          <label key={id}>
            <input type="radio" className="sr-only" name={name} checked={value === id} onChange={() => onChange(id)} />
            <span className="picture" aria-hidden="true">{picture}</span>
            <span>{text}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export const Screws = () => <div className="screws" aria-hidden="true"><i /><i /><i /><i /></div>;

export function Field({ label, children }) {
  return <label className="field"><span>{label}</span><span className="slot">{children}</span></label>;
}

/** Runs the shown number to its new value. */
function useRolling(target) {
  const [shown, setShown] = useState(target);
  const current = useRef(target);
  useEffect(() => {
    const from = current.current;
    if (from === target) return;
    const show = (v) => { current.current = v; setShown(v); };
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) { show(target); return; }
    const start = performance.now();
    let frame = requestAnimationFrame(function step(now) {
      const t = Math.min(1, Math.max(0, now - start) / 550);
      show(t === 1 ? target : Math.round(from + (target - from) * (1 - (1 - t) ** 3)));
      if (t < 1) frame = requestAnimationFrame(step);
    });
    return () => cancelAnimationFrame(frame);
  }, [target]);
  return shown;
}

export function Display({ cents, currency }) {
  const { soft } = useApp();
  const shown = useRolling(cents);
  const text = (v) => (soft ? money(Math.abs(v), currency) : (Math.abs(v) / 100).toFixed(2));
  const caption = cents > 0 ? 'You are owed' : cents < 0 ? 'You owe' : 'All settled up';
  return (
    <div className={`display ${cents < 0 ? 'owing' : ''}`}>
      <p>{caption}<span className="sr-only"> {money(Math.abs(cents), currency)}</span></p>
      <div className="digits" aria-hidden="true" style={{ '--length': text(cents).length }}>
        {soft ? <strong>{text(shown)}</strong> : (
          <>
            <b>{CURRENCIES[currency] ?? currency}</b>
            <span>{text(shown)}</span>
          </>
        )}
      </div>
    </div>
  );
}

export function Dialog({ title, onClose, className = '', children }) {
  const ref = useRef(null);
  useEffect(() => { if (!ref.current.open) ref.current.showModal(); }, []);
  return (
    <dialog ref={ref} className={`machine ${className}`} aria-label={title}
      onClose={(e) => e.target === ref.current && onClose()} // not when a dialog opened from this one closes
      onMouseDown={(e) => e.target === ref.current && ref.current.close()}>
      <div className="dialog-body">
        <div className="dialog-head">
          <h2 className="engraved">{title}</h2>
          <Key small onClick={() => ref.current.close()}>Close</Key>
        </div>
        {children}
      </div>
    </dialog>
  );
}
