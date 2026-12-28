import { useState } from 'react';
import { listNames } from '../lib/names.js';
import { newId } from '../lib/store.js';
import { joinUnit } from '../lib/units.js';
import { Key, useApp } from './ui.jsx';

/** The names in each unit, for the log. Others read it, so no "(you)". */
export const unitNames = (group, units) => [...new Set(Object.values(units))]
  .map((unit) => listNames(Object.keys(units).filter((id) => units[id] === unit).map((id) => group.members[id]?.name ?? 'Former member')));

/** Sets who settles as one. Anyone in the group can change it, at any time. */
export default function Together({ group, name, together, ids }) {
  const { store, fail } = useApp();
  const [picked, setPicked] = useState(() => new Set());
  const free = ids.filter((id) => !together[id]);

  const save = (next) => store.setUnits(group.id, next, unitNames(group, next)).catch(fail);
  const toggle = (id) => {
    const next = new Set(picked);
    if (!next.delete(id)) next.add(id);
    setPicked(next);
  };
  const add = () => {
    save(joinUnit(group.units, [...picked], newId()));
    setPicked(new Set());
  };

  if (free.length < 2) return null;

  return (
    <section aria-label="Count as one">
      <h3 className="list-head">Count as one</h3>
      <p className="hint note">For a couple or a family. Tick the people who share money: they show as one, with one balance.</p>
      {free.length > 1 && (
        <>
          <ul className="shares">
            {free.map((id) => (
              <li key={id}>
                <label>
                  <input type="checkbox" className="peg" checked={picked.has(id)} onChange={() => toggle(id)} />
                  <span>{name(id)}</span>
                </label>
              </li>
            ))}
          </ul>
          <Key wide disabled={[...picked].filter((id) => free.includes(id)).length < 2} onClick={add}>Count them as one</Key>
        </>
      )}
    </section>
  );
}
