import { useState } from 'react';
import { money } from '../lib/format.js';
import { listNames } from '../lib/names.js';
import { newId } from '../lib/store.js';
import { joinUnit, splitUnit, unitList } from '../lib/units.js';
import { Key, useApp } from './ui.jsx';

/** Sets who settles as one. Anyone in the group can change it, at any time. */
export default function Together({ group, name, together, net, ids }) {
  const { store, fail } = useApp();
  const [picked, setPicked] = useState(() => new Set());
  const units = unitList(together);
  const free = ids.filter((id) => !together[id]);
  const real = (id) => group.members[id]?.name ?? 'Former member'; // the log is read by others, so no "(you)"

  const save = (next) => {
    const names = [...new Set(Object.values(next))].map((unit) => listNames(Object.keys(next).filter((id) => next[id] === unit).map(real)));
    store.setUnits(group.id, next, names).catch(fail);
  };
  const toggle = (id) => {
    const next = new Set(picked);
    if (!next.delete(id)) next.add(id);
    setPicked(next);
  };
  const add = () => {
    save(joinUnit(group.units, [...picked], newId()));
    setPicked(new Set());
  };

  return (
    <section aria-label="Settle together">
      <h3 className="list-head">Settle together</h3>
      <p className="hint note">For a couple or a family. Their balances are added up and they pay, or are paid, as one. Expenses don't change.</p>
      {units.length > 0 && (
        <ul className="shares">
          {units.map((unit) => {
            const total = net[unit[0]];
            return (
              <li key={unit[0]}>
                <div>
                  <span>{listNames(unit.map(name))}<b>{total > 0 ? 'gets ' : total < 0 ? 'owes ' : ''}{total ? money(Math.abs(total), group.currency) : 'settled'}</b></span>
                  <Key small aria-label={`Separate ${listNames(unit.map(name))}`} onClick={() => save(splitUnit(group.units, unit))}>Separate</Key>
                </div>
              </li>
            );
          })}
        </ul>
      )}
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
          <Key wide disabled={[...picked].filter((id) => free.includes(id)).length < 2} onClick={add}>Settle these together</Key>
        </>
      )}
    </section>
  );
}
