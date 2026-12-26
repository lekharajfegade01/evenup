import { initializeApp } from 'firebase/app';
import { GoogleAuthProvider, getAuth, onAuthStateChanged, signInWithPopup, signOut } from 'firebase/auth';
import {
  arrayRemove, arrayUnion, collection, deleteDoc, deleteField, doc, getDocsFromServer, initializeFirestore, onSnapshot,
  persistentLocalCache, persistentMultipleTabManager, query, setDoc, updateDoc, where, writeBatch,
} from 'firebase/firestore';

export function createFirebaseStore(config) {
  const app = initializeApp(config);
  const auth = getAuth(app);
  // Keeps a copy on the device, so the app opens and accepts expenses without a connection.
  const db = initializeFirestore(app, {
    localCache: persistentLocalCache({ tabManager: persistentMultipleTabManager() }),
  });
  const groupRef = (gid) => doc(db, 'groups', gid);
  const entriesRef = (gid) => collection(db, 'groups', gid, 'entries');
  const logRef = (gid) => collection(db, 'groups', gid, 'log');
  // Every change is saved together with its line in the activity log, or not at all.
  const save = (gid, log, change) => {
    const batch = writeBatch(db);
    change(batch, groupRef(gid));
    batch.set(doc(logRef(gid)), { ...log, by: auth.currentUser.uid, at: Date.now() });
    return batch.commit();
  };
  const contactRef = (cid) => doc(db, 'contacts', cid);
  // Parts that only some entries have: an edit takes out the ones it no longer needs.
  const extras = ['payers', 'payersPct', 'pct', 'shares', 'category'];
  const withId = (d) => ({ ...d.data(), id: d.id });

  // A brand-new group shows up locally a moment before the server knows about it, and the
  // server refuses its entries until then. Retry briefly instead of showing an error.
  const watch = (target, onData, onError) => {
    let stop = () => {};
    let timer;
    let tries = 0;
    const start = () => {
      stop = onSnapshot(target, onData, (err) => {
        if (err.code === 'permission-denied' && tries++ < 4) timer = setTimeout(start, 700 * tries);
        else onError(err);
      });
    };
    start();
    return () => {
      clearTimeout(timer);
      stop();
    };
  };

  return {
    onUser: (cb) =>
      onAuthStateChanged(auth, (u) =>
        cb(u && { uid: u.uid, name: (u.displayName || u.email || 'Me').slice(0, 40), email: u.email })),
    signIn: () => signInWithPopup(auth, new GoogleAuthProvider()),
    signOut: () => signOut(auth),
    watchGroups: (uid, onData, onError) =>
      watch(query(collection(db, 'groups'), where('memberUids', 'array-contains', uid)),
        (s) => onData(s.docs.map(withId)), onError),
    watchGroup: (gid, onData, onError) =>
      watch(groupRef(gid), (d) => onData(d.exists() ? withId(d) : null), onError),
    watchEntries: (gid, onData, onError) =>
      watch(entriesRef(gid), (s) => onData(s.docs.map(withId)), onError),
    watchLog: (gid, onData, onError) =>
      watch(logRef(gid), (s) => onData(s.docs.map(withId)), onError),
    // The id is known at once, so that a group can be made and used without a connection.
    createGroup: (group, log) => {
      const { id } = doc(collection(db, 'groups'));
      return { id, saved: save(id, log, (batch, ref) => batch.set(ref, group)) };
    },
    joinGroup: (gid, mid, member) =>
      save(gid, { kind: 'joined', mid, name: member.name }, (batch, ref) => batch.update(ref, {
        memberUids: arrayUnion(member.uid),
        [`members.${mid}`]: member,
        lastJoin: mid,
      })),
    setMember: (gid, mid, member, log) =>
      save(gid, { mid, ...log }, (batch, ref) => batch.update(ref, { [`members.${mid}`]: member ?? deleteField() })),
    renameGroup: (gid, name, was) =>
      save(gid, { kind: 'renamed', name, was }, (batch, ref) => batch.update(ref, { name })),
    setScene: (gid, scene, was) =>
      save(gid, { kind: 'scene', name: scene, was }, (batch, ref) => batch.update(ref, { scene })),
    // `removed` holds the person's uid if they had joined, so that it can be undone.
    removeMember: (gid, mid, { name, uid, at = null }) =>
      save(gid, { kind: 'removed', mid, name }, (batch, ref) => batch.update(ref, {
        [`members.${mid}`]: { name, uid: null, at, removed: uid ?? true },
        ...(uid && { memberUids: arrayRemove(uid), removedUids: arrayUnion(uid) }),
      })),
    restoreMember: (gid, mid, { name, removed, at = null }) =>
      save(gid, { kind: 'restored', mid, name }, (batch, ref) => batch.update(ref, {
        [`members.${mid}`]: { name, uid: null, at },
        ...(removed !== true && { removedUids: arrayRemove(removed) }),
      })),
    addEntry: (gid, entry) => {
      const ref = doc(entriesRef(gid));
      return save(gid, { kind: 'added', eid: ref.id, entry }, (batch) => batch.set(ref, entry));
    },
    // An update, not a set: that would bring back an entry someone else has just deleted.
    editEntry: (gid, { id, ...was }, entry) =>
      save(gid, { kind: 'edited', eid: id, entry, was }, (batch) =>
        batch.update(doc(entriesRef(gid), id), 
          { ...Object.fromEntries(extras.map((key) => [key, deleteField()])), ...entry })),
    deleteEntry: (gid, { id, ...was }) =>
      save(gid, { kind: 'deleted', eid: id, was }, (batch) => batch.delete(doc(entriesRef(gid), id))),
    // Asks the server, so that it stops right away without a connection instead of halfway.
    deleteGroup: async (gid) => {
      const docs = (await Promise.all([getDocsFromServer(entriesRef(gid)), getDocsFromServer(logRef(gid))])).flatMap((s) => s.docs);
      for (let i = 0; i < docs.length; i += 400) {
        const batch = writeBatch(db);
        docs.slice(i, i + 400).forEach((d) => batch.delete(d.ref));
        await batch.commit();
      }
      await deleteDoc(groupRef(gid));
    },
    watchContacts: (uid, onData, onError) =>
      watch(query(collection(db, 'contacts'), where('uids', 'array-contains', uid)),
        (s) => onData(s.docs.map(withId)), onError),
    watchContact: (cid, onData, onError) =>
      watch(contactRef(cid), (d) => onData(d.exists() ? withId(d) : null), onError),
    // The id is known at once, so that an invite link can be shown and shared right away.
    addContact: (contact) => {
      const ref = doc(collection(db, 'contacts'));
      return { id: ref.id, saved: setDoc(ref, contact) };
    },
    // Keys can be paths such as `groups.abc`; null takes the value out.
    updateContact: (cid, patch) =>
      updateDoc(contactRef(cid), Object.fromEntries(Object.entries(patch).map(([k, v]) => [k, v ?? deleteField()]))),
    connectContact: (cid, uid) => updateDoc(contactRef(cid), { uids: arrayUnion(uid) }),
    deleteContact: (cid) => deleteDoc(contactRef(cid)),
  };
}
