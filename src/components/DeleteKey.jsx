import { useState } from 'react';
import { Key } from './ui.jsx';

/** Needs a second press, so one stray tap can't delete anything. */
export default function DeleteKey({ what, onDelete }) {
  const [armed, setArmed] = useState(false);
  return armed
    ? <Key danger wide onClick={onDelete} onBlur={() => setArmed(false)}>Press again to delete this {what}</Key>
    : <Key wide onClick={() => setArmed(true)}>Delete {what}</Key>;
}
