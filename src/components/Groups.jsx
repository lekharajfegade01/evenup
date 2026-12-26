import { useEffect, useMemo, useState } from 'react';
import { balances } from '../lib/money.js';
import { CURRENCIES, defaultCurrency, money } from '../lib/format.js';
import { isSelf } from '../lib/names.js';
import { newId } from '../lib/store.js';
import { Dialog, Field, Key, Screws, useApp } from './ui.jsx';
import TabBar from './TabBar.jsx';

export default function Groups() {
  const { store, user, fail, theme } = useApp();
  const [groups, setGroups] = useState(null);
  const [creating, setCreating] = useState(false);

  useEffect(() => store.watchGroups(user.uid, setGroups, fail), [store, user.uid, fail]);

  const sorted = useMemo(() => [...(groups ?? [])].sort((a, b) => b.createdAt - a.createdAt), [groups]);

  return (
    <section className="machine cabinet">
      <Screws />
      <div className="cabinet-head">
        <h1 className="engraved">Your groups</h1>
        <Key primary onClick={() => setCreating(true)}>New group</Key>
      </div>
      {!groups && <p className="panel-text" role="status">Loading groups…</p>}
      {groups?.length === 0 && (
        <p className="panel-text">No groups yet. Make one for a trip, a flat or a dinner, then add what each person paid.</p>
      )}
      <ul className="drawers">
        {sorted.map((g) => <Drawer key={g.id} group={g} />)}
      </ul>
      {theme === 'soft' && <TabBar addLabel="New group" onAdd={() => setCreating(true)} />}
      {creating && <NewGroup onClose={() => setCreating(false)} />}
    </section>
  );
}

function Drawer({ group }) {
  const { store, user, fail } = useApp();
  const [entries, setEntries] = useState(null);
  useEffect(() => store.watchEntries(group.id, setEntries, fail), [store, group.id, fail]);

  const me = Object.keys(group.members).find((id) => group.members[id].uid === user.uid);
  const mine = entries ? balances(Object.keys(group.members), entries)[me] ?? 0 : null;
  const count = Object.values(group.members).filter((m) => !m.removed).length;

  return (
    <li>
      <a className="drawer" href={`#/g/${group.id}`}>
        <span className="card">
          <strong>{group.name}</strong>
          <small>{count} {count === 1 ? 'person' : 'people'}</small>
        </span>
        <span className="pull" aria-hidden="true" />
        <span className={`tag ${mine > 0 ? 'plus' : mine < 0 ? 'minus' : ''}`}>
          {mine === null ? '…' : mine === 0 ? 'Settled' : (
            <><small>{mine > 0 ? 'You are owed' : 'You owe'}</small>{money(Math.abs(mine), group.currency)}</>
          )}
        </span>
      </a>
    </li>
  );
}

function NewGroup({ onClose }) {
  const { store, user, fail } = useApp();
  const [name, setName] = useState('');
  const [currency, setCurrency] = useState(defaultCurrency);
  const [people, setPeople] = useState('');
  const [busy, setBusy] = useState(false);
  const typed = people.split(/[,\n]/).map((n) => n.trim().slice(0, 40)).filter(Boolean);
  const self = typed.find((n) => isSelf(n, user.name));

  const create = async (e) => {
    e.preventDefault();
    setBusy(true);
    const names = typed.filter((n) => !isSelf(n, user.name)).slice(0, 49);
    const members = Object.fromEntries([{ name: user.name, uid: user.uid }, ...names.map((n) => ({ name: n, uid: null }))]
      .map((m) => [newId(), m]));
    try {
      const id = await store.createGroup({
        name: name.trim(), currency, members, memberUids: [user.uid], createdBy: user.uid, createdAt: Date.now(),
      });
      location.hash = `#/g/${id}`;
    } catch (err) {
      fail(err);
      setBusy(false);
    }
  };

  return (
    <Dialog title="New group" onClose={onClose}>
      <form onSubmit={create}>
        <Field label="Group name">
          <input value={name} onChange={(e) => setName(e.target.value)} maxLength={60} required pattern=".*\S.*" placeholder="Goa trip" autoFocus />
        </Field>
        <Field label="Friends, separated by commas">
          <input value={people} onChange={(e) => setPeople(e.target.value)} placeholder="Asha, Sam, Lee" />
        </Field>
        <p className="hint note" role="status">
          {self ? `"${self}" is you, so it won't be added again. For a friend with the same name, add a last name.`
            : "You're added automatically, so type only your friends."}
        </p>
        <Field label="Currency">
          <select value={currency} onChange={(e) => setCurrency(e.target.value)}>
            {Object.entries(CURRENCIES).map(([code, sign]) => (
              <option key={code} value={code}>{code === sign ? code : `${code} (${sign})`}</option>
            ))}
          </select>
        </Field>
        <Key type="submit" primary wide disabled={busy}>{busy ? 'Creating…' : 'Create group'}</Key>
      </form>
    </Dialog>
  );
}
