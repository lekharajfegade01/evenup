import { newId } from './store.js';

const KEY = 'evenup.v1';
const ME = { uid: 'me', name: 'Me' };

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
  const save = (gid, log, fn) =>
    change((db) => {
      fn(db);
      ((db.log ??= {})[gid] ??= []).push({ ...log, id: newId(), by: ME.uid, at: Date.now() });
    });
  const setPhoto = (db, gid, eid, data) => {
    if (data) ((db.photos ??= {})[gid] ??= {})[eid] = data;
    else if (data === null) delete db.photos?.[gid]?.[eid];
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
    watchLog: (gid, onData) => watch((db) => db.log?.[gid] ?? [], onData),
    createGroup: (group, log) => {
      const id = newId();
      save(id, log, (db) => (db.groups[id] = { ...group, id }));
      return { id, saved: Promise.resolve() };
    },
    joinGroup: async () => {},
    setMember: async (gid, mid, member, log) =>
      save(gid, { mid, ...log }, (db) => {
        if (member) db.groups[gid].members[mid] = member;
        else delete db.groups[gid].members[mid];
      }),
    setUnits: async (gid, units, names) =>
      save(gid, { kind: 'units', names }, (db) => (db.groups[gid].units = units)),
    setBills: async (gid, bills, names) =>
      save(gid, { kind: 'bills', names }, (db) => (db.groups[gid].bills = bills)),
    setKind: async (gid, kind, was) =>
      save(gid, { kind: 'type', name: kind, was }, (db) => (db.groups[gid].kind = kind)),
    renameGroup: async (gid, name, was) =>
      save(gid, { kind: 'renamed', name, was }, (db) => (db.groups[gid].name = name)),
    setScene: async (gid, scene, was) =>
      save(gid, { kind: 'scene', name: scene, was }, (db) => (db.groups[gid].scene = scene)),
    removeMember: async (gid, mid, { name, at = null }) =>
      save(gid, { kind: 'removed', mid, name }, (db) => (db.groups[gid].members[mid] = { name, uid: null, at, removed: true })),
    leaveGroup: async () => {},
    restoreMember: async (gid, mid, { name, at = null }) =>
      save(gid, { kind: 'restored', mid, name }, (db) => (db.groups[gid].members[mid] = { name, uid: null, at })),
    addEntry: async (gid, entry, photo) => {
      const id = newId();
      save(gid, { kind: 'added', eid: id, entry }, (db) => {
        (db.entries[gid] ??= {})[id] = { ...entry, id };
        setPhoto(db, gid, id, photo);
      });
    },
    editEntry: async (gid, { id, ...was }, entry, photo) =>
      save(gid, { kind: 'edited', eid: id, entry, was }, (db) => {
        db.entries[gid][id] = { ...entry, id };
        setPhoto(db, gid, id, photo);
      }),
    deleteEntry: async (gid, { id, ...was }) =>
      save(gid, { kind: 'deleted', eid: id, was }, (db) => {
        delete db.entries[gid][id];
        setPhoto(db, gid, id, null);
      }),
    getPhoto: async (gid, eid) => read().photos?.[gid]?.[eid] ?? null,
    clearPhotos: async (gid, eids) =>
      save(gid, { kind: 'photos', name: String(eids.length) }, (db) => {
        for (const eid of eids) {
          delete db.entries[gid][eid]?.photo;
          setPhoto(db, gid, eid, null);
        }
      }),
    deleteGroup: async (gid) =>
      change((db) => {
        delete db.groups[gid];
        delete db.entries[gid];
        delete db.log?.[gid];
        delete db.photos?.[gid];
      }),
    watchContacts: (_uid, onData) => watch((db) => Object.values(db.contacts ?? {}), onData),
    watchContact: (cid, onData) => watch((db) => db.contacts?.[cid] ?? null, onData),
    addContact: (contact) => {
      const id = newId();
      change((db) => ((db.contacts ??= {})[id] = { ...contact, id }));
      return { id, saved: Promise.resolve() };
    },
    updateContact: async (cid, patch) =>
      change((db) => {
        for (const [path, value] of Object.entries(patch)) {
          const [key, gid] = path.split('.');
          const target = gid ? db.contacts[cid][key] : db.contacts[cid];
          if (value === null) delete target[gid ?? key];
          else target[gid ?? key] = value;
        }
      }),
    connectContact: async () => {},
    deleteContact: async (cid) => change((db) => delete db.contacts[cid]),
  };
}
