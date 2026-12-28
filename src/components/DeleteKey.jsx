import { useState } from 'react';
import { Key } from './ui.jsx';

/** Needs a second press, so one stray tap can't delete anything. `onDelete` may take a while: it can return a promise. */
export default function DeleteKey({ what, label = `Delete ${what}`, confirm = `Press again to delete this ${what}`, busyText = 'Deleting…', onDelete }) {
  const [armed, setArmed] = useState(false);
  const [busy, setBusy] = useState(false);
  const press = async () => {
    setBusy(true);
    await onDelete();
    setBusy(false);
    setArmed(false);
  };
  if (busy) return <Key danger wide disabled>{busyText}</Key>;
  return armed
    ? <Key danger wide onClick={press} onBlur={() => setArmed(false)}>{confirm}</Key>
    : <Key wide onClick={() => setArmed(true)}>{label}</Key>;
}
