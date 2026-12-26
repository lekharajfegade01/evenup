import { useState } from 'react';
import { Key } from './ui.jsx';

/** Needs a second press, so one stray tap can't delete anything. */
export default function DeleteKey({ what, label = `Delete ${what}`, confirm = `Press again to delete this ${what}`, onDelete }) {
  const [armed, setArmed] = useState(false);
  return armed
    ? <Key danger wide onClick={onDelete} onBlur={() => setArmed(false)}>{confirm}</Key>
    : <Key wide onClick={() => setArmed(true)}>{label}</Key>;
}
