import { initializeApp } from 'firebase/app';
import { GoogleAuthProvider, getAuth, onAuthStateChanged, signInWithPopup, signOut } from 'firebase/auth';
import {
  arrayRemove, arrayUnion, collection, deleteDoc, deleteField, doc, getDocs, initializeFirestore, onSnapshot,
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
    createGroup: async (group) => {
      const ref = doc(collection(db, 'groups'));
      await setDoc(ref, group);
      return ref.id;
    },
    joinGroup: (gid, mid, member) =>
      updateDoc(groupRef(gid), {
        memberUids: arrayUnion(member.uid),
        [`members.${mid}`]: member,
        lastJoin: mid,
      }),
    setMember: (gid, mid, member) => updateDoc(groupRef(gid), { [`members.${mid}`]: member ?? deleteField() }),
    renameGroup: (gid, name) => updateDoc(groupRef(gid), { name }),
    // `removed` holds the person's uid if they had joined, so that it can be undone.
    removeMember: (gid, mid, { name, uid }) =>
      updateDoc(groupRef(gid), {
        [`members.${mid}`]: { name, uid: null, removed: uid ?? true },
        ...(uid && { memberUids: arrayRemove(uid), removedUids: arrayUnion(uid) }),
      }),
    restoreMember: (gid, mid, { name, removed }) =>
      updateDoc(groupRef(gid), {
        [`members.${mid}`]: { name, uid: null },
        ...(removed !== true && { removedUids: arrayRemove(removed) }),
      }),
    saveEntry: (gid, { id, ...entry }) => setDoc(id ? doc(entriesRef(gid), id) : doc(entriesRef(gid)), entry),
    deleteEntry: (gid, eid) => deleteDoc(doc(entriesRef(gid), eid)),
    deleteGroup: async (gid) => {
      const { docs } = await getDocs(entriesRef(gid));
      for (let i = 0; i < docs.length; i += 400) {
        const batch = writeBatch(db);
        docs.slice(i, i + 400).forEach((d) => batch.delete(d.ref));
        await batch.commit();
      }
      await deleteDoc(groupRef(gid));
    },
  };
}
