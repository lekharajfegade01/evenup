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

/** `mates` are the people counted as one with you. */
export function Display({ cents, currency, mates }) {
  const { soft } = useApp();
  const shown = useRolling(cents);
  const text = (v) => (soft ? money(Math.abs(v), currency) : (Math.abs(v) / 100).toFixed(2));
  const you = mates ? `You and ${mates}` : 'You';
  const caption = cents > 0 ? `${you} are owed` : cents < 0 ? `${you} owe` : 'All settled up';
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

/** What the app has just done or couldn't do. Every open window has its own: whatever lies under a window is dimmed and not read out. */
export function Notice() {
  const { notice } = useApp();
  return (
    <div className="notice-area" role="status">
      {notice && <div key={notice.at} className="notice">{notice.text}</div>}
    </div>
  );
}

/** Stands in for something that is still loading, and says what may be wrong when that takes long. */
export function Waiting({ className = 'waiting', children }) {
  const [long, setLong] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setLong(true), 8000);
    return () => clearTimeout(t);
  }, []);
  return (
    <p className={className} role="status">
      {children}{long && ' This is taking longer than usual. Check your internet connection.'}
      {/* An iPhone can leave the saved copy unanswering, which only loading the page again cures. Without a connection that would not load at all. */}
      {long && navigator.onLine && <><br /><Key small onClick={() => location.reload()}>Reload</Key></>}
    </p>
  );
}

export function Dialog({ title, onClose, className = '', children }) {
  const ref = useRef(null);
  const typed = useRef(false); // a stray tap beside a half-filled form mustn't lose it
  useEffect(() => { if (!ref.current.open) ref.current.showModal(); }, []);
  return (
    <dialog ref={ref} className={`machine ${className}`} aria-label={title}
      onClose={(e) => e.target === ref.current && onClose()} // not when a dialog opened from this one closes
      onInput={(e) => { if (e.target.form) typed.current = true; }}
      onMouseDown={(e) => e.target === ref.current && !typed.current && ref.current.close()}>
      <div className="dialog-body">
        <div className="dialog-head">
          <h2 className="engraved">{title}</h2>
          <Key small onClick={() => ref.current.close()}>Close</Key>
        </div>
        {children}
      </div>
      <Notice />
    </dialog>
  );
}

/** The signed-in person's Google photo, or what is given in its place when there is none or it won't load. */
export function Photo({ src, className = '', fallback = null }) {
  const [broken, setBroken] = useState(null);
  if (!src || broken === src) return fallback;
  // Google may refuse the picture when told which site is asking.
  return <img className={`avatar ${className}`} src={src} alt="" referrerPolicy="no-referrer" onError={() => setBroken(src)} />;
}
