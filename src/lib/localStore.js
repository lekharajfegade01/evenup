import { newId } from './store.js';

const KEY = 'evenup.v1';
const ME = { uid: 'me', name: 'You' };

/** Demo mode: everything is one JSON document in this browser's localStorage. */
export function createLocalStore() {
  const read = () => {
    try {
      return JSON.parse(localStorage.getItem(KEY)) ?? { groups: {}, entries: {} };
    } catch {
      return { groups: {}, entries: {} };
    }
  };
  const watchers = new Set();
  const notify = () => watchers.forEach((run) => run());
  const change = (fn) => {
    const db = read();
    fn(db);
    localStorage.setItem(KEY, JSON.stringify(db));
    notify();
  };
  const watch = (select, onData) => {
    const run = () => onData(select(read()));
    watchers.add(run);
    run();
    return () => watchers.delete(run);
  };
  window.addEventListener('storage', (e) => e.key === KEY && notify());

  return {
    onUser: (cb) => (cb(ME), () => {}),
    signIn: async () => {},
    signOut: async () => {},
    watchGroups: (_uid, onData) => watch((db) => Object.values(db.groups), onData),
    watchGroup: (gid, onData) => watch((db) => db.groups[gid] ?? null, onData),
    watchEntries: (gid, onData) => watch((db) => Object.values(db.entries[gid] ?? {}), onData),
    createGroup: async (group) => {
      const id = newId();
      change((db) => (db.groups[id] = { ...group, id }));
      return id;
    },
    joinGroup: async () => {},
    setMember: async (gid, mid, member) =>
      change((db) => {
        if (member) db.groups[gid].members[mid] = member;
        else delete db.groups[gid].members[mid];
      }),
    renameGroup: async (gid, name) => change((db) => (db.groups[gid].name = name)),
    removeMember: async (gid, mid, { name }) =>
      change((db) => (db.groups[gid].members[mid] = { name, uid: null, removed: true })),
    restoreMember: async (gid, mid, { name }) => change((db) => (db.groups[gid].members[mid] = { name, uid: null })),
    saveEntry: async (gid, { id = newId(), ...entry }) =>
      change((db) => ((db.entries[gid] ??= {})[id] = { ...entry, id })),
    deleteEntry: async (gid, eid) => change((db) => delete db.entries[gid][eid]),
    deleteGroup: async (gid) =>
      change((db) => {
        delete db.groups[gid];
        delete db.entries[gid];
      }),
  };
}
