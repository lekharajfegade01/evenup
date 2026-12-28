import { initializeApp } from 'firebase/app';
import { GoogleAuthProvider, getAuth, onAuthStateChanged, signInWithPopup, signOut } from 'firebase/auth';
import {
  arrayRemove, arrayUnion, collection, deleteDoc, deleteField, doc, getDoc, getDocsFromServer, initializeFirestore, memoryLocalCache, onSnapshot,
  persistentLocalCache, persistentMultipleTabManager, query, setDoc, updateDoc, where, writeBatch,
} from 'firebase/firestore';
import { stored } from './browser.js';

export function createFirebaseStore(config) {
  // The database shuts itself down when the page is left. An iPhone can bring the same page back afterwards, say when
  // a downloaded file is closed, and then nothing loads until the page is loaded again. Without a connection it can't be.
  window.addEventListener('pageshow', (e) => { if (e.persisted && navigator.onLine) location.reload(); });
  const app = initializeApp(config);
  const auth = getAuth(app);
  // Keeps a copy on the device, so the app opens and accepts expenses without a connection.
  // Where the browser blocks its storage that would load nothing at all, so there it lasts only as long as the page.
  const db = initializeFirestore(app, {
    localCache: stored(() => localStorage) ? persistentLocalCache({ tabManager: persistentMultipleTabManager() }) : memoryLocalCache(),
  });
  const groupRef = (gid) => doc(db, 'groups', gid);
  const entriesRef = (gid) => collection(db, 'groups', gid, 'entries');
  const logRef = (gid) => collection(db, 'groups', gid, 'log');
  // One photo per expense, under the expense's id, kept apart so that lists stay quick to load.
  const photoRef = (gid, eid) => doc(db, 'groups', gid, 'photos', eid);
  const setPhoto = (batch, gid, eid, data) => {
    if (data) batch.set(photoRef(gid, eid), { data, by: auth.currentUser.uid, at: Date.now() });
    else if (data === null) batch.delete(photoRef(gid, eid));
  };
  // Every change is saved together with its line in the activity log, or not at all.
  const save = (gid, log, change) => {
    const batch = writeBatch(db);
    change(batch, groupRef(gid));
    batch.set(doc(logRef(gid)), { ...log, by: auth.currentUser.uid, at: Date.now() });
    return batch.commit();
  };
  const contactRef = (cid) => doc(db, 'contacts', cid);
  // Parts that only some entries have: an edit takes out the ones it no longer needs.
  const extras = ['payers', 'payersPct', 'pct', 'shares', 'category', 'photo'];
  const withId = (d) => ({ ...d.data(), id: d.id });

  // A brand-new group shows up locally a moment before the server knows about it, and the
  // server refuses its entries until then. Retry briefly instead of showing an error.
  const watch = (target, onData, onError, options = {}) => {
    let stop = () => {};
    let timer;
    let tries = 0;
    const start = () => {
      stop = onSnapshot(target, options, onData, (err) => {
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

  // Without a connection, whatever this device hasn't seen before looks missing or empty, marked as fromCache.
  // With this option the server's own answer always follows, even if it is the same.
  const answered = { includeMetadataChanges: true };
  const watchDoc = (ref, onData, onError) =>
    watch(ref, (d) => {
      if (d.exists()) onData(withId(d));
      else if (!d.metadata.fromCache) onData(null);
    }, onError, answered);

  let listed; // the user whose groups the server has listed since the page was opened

  return {
    onUser: (cb) =>
      onAuthStateChanged(auth, (u) =>
        cb(u && { uid: u.uid, name: (u.displayName || u.email || 'Me').slice(0, 40), email: u.email, photo: u.photoURL })),
    signIn: () => signInWithPopup(auth, new GoogleAuthProvider()),
    signOut: () => signOut(auth),
    /** The second thing given to `onData` is false while an empty list may only mean that there's no connection. */
    watchGroups: (uid, onData, onError) =>
      watch(query(collection(db, 'groups'), where('memberUids', 'array-contains', uid)), (s) => {
        if (!s.metadata.fromCache) listed = uid;
        onData(s.docs.map(withId), !s.empty || listed === uid);
      }, onError, answered),
    watchGroup: (gid, onData, onError) => watchDoc(groupRef(gid), onData, onError),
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
    setUnits: (gid, units, names) =>
      save(gid, { kind: 'units', names }, (batch, ref) => batch.update(ref, { units })),
    setBills: (gid, bills, names) =>
      save(gid, { kind: 'bills', names }, (batch, ref) => batch.update(ref, { bills })),
    setKind: (gid, kind, was) =>
      save(gid, { kind: 'type', name: kind, was }, (batch, ref) => batch.update(ref, { kind })),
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
    // `heir` is who takes over the group, as [their uid, their name], when the person in charge leaves.
    leaveGroup: (gid, mid, { name, uid, at = null }, heir) =>
      save(gid, { kind: 'left', mid, name, ...(heir && { names: [heir[1]] }) }, (batch, ref) => batch.update(ref, {
        [`members.${mid}`]: { name, uid: null, at, removed: uid, left: true },
        memberUids: arrayRemove(uid),
        removedUids: arrayUnion(uid),
        lastLeft: mid,
        ...(heir && { createdBy: heir[0] }),
      })),
    restoreMember: (gid, mid, { name, removed, left, at = null }) =>
      save(gid, { kind: 'restored', mid, name, ...(left && { was: 'left' }) }, (batch, ref) => batch.update(ref, {
        [`members.${mid}`]: { name, uid: null, at },
        ...(removed !== true && { removedUids: arrayRemove(removed) }),
      })),
    // `photo` is the picture as text; null takes it out and undefined leaves it as it is.
    addEntry: (gid, entry, photo) => {
      const ref = doc(entriesRef(gid));
      return save(gid, { kind: 'added', eid: ref.id, entry }, (batch) => {
        batch.set(ref, entry);
        if (photo) setPhoto(batch, gid, ref.id, photo);
      });
    },
    // An update, not a set: that would bring back an entry someone else has just deleted.
    editEntry: (gid, { id, ...was }, entry, photo) =>
      save(gid, { kind: 'edited', eid: id, entry, was }, (batch) => {
        batch.update(doc(entriesRef(gid), id),
          { ...Object.fromEntries(extras.map((key) => [key, deleteField()])), ...entry });
        setPhoto(batch, gid, id, photo);
      }),
    deleteEntry: (gid, { id, ...was }) =>
      save(gid, { kind: 'deleted', eid: id, was }, (batch) => {
        batch.delete(doc(entriesRef(gid), id));
        if (was.photo) setPhoto(batch, gid, id, null);
      }),
    getPhoto: async (gid, eid) => (await getDoc(photoRef(gid, eid))).data()?.data ?? null,
    // One save each: an expense that someone has just deleted must not keep the other photos.
    clearPhotos: async (gid, eids) => {
      const done = eids.map((eid) => {
        const batch = writeBatch(db);
        batch.update(doc(entriesRef(gid), eid), { photo: deleteField() });
        setPhoto(batch, gid, eid, null);
        return batch.commit();
      });
      const logged = save(gid, { kind: 'photos', name: String(eids.length) }, () => {});
      const failed = (await Promise.allSettled([...done, logged])).find((r) => r.reason && r.reason.code !== 'not-found');
      if (failed) throw failed.reason;
    },
    // Asks the server, so that it stops right away without a connection instead of halfway.
    deleteGroup: async (gid) => {
      const docs = (await Promise.all([getDocsFromServer(entriesRef(gid)), getDocsFromServer(logRef(gid))])).flatMap((s) => s.docs);
      const refs = docs.flatMap((d) => (d.data().photo ? [d.ref, photoRef(gid, d.id)] : [d.ref]));
      for (let i = 0; i < refs.length; i += 400) {
        const batch = writeBatch(db);
        refs.slice(i, i + 400).forEach((ref) => batch.delete(ref));
        await batch.commit();
      }
      await deleteDoc(groupRef(gid));
    },
    // Each person's own settings. `sure` is false while only the copy on this device has been looked at.
    watchPrefs: (uid, onData, onError) => onSnapshot(doc(db, 'users', uid), { includeMetadataChanges: true },
      (s) => onData(s.data() ?? null, !s.metadata.fromCache), onError),
    savePrefs: (uid, prefs) => setDoc(doc(db, 'users', uid), prefs, { merge: true }),
    watchContacts: (uid, onData, onError) =>
      watch(query(collection(db, 'contacts'), where('uids', 'array-contains', uid)),
        (s) => onData(s.docs.map(withId)), onError),
    watchContact: (cid, onData, onError) => watchDoc(contactRef(cid), onData, onError),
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
