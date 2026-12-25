import { firebaseConfig } from '../firebase-config.js';

export const isDemo = !firebaseConfig;

// Firebase is only downloaded when it's configured. Both stores expose the same functions.
export const loadStore = () =>
  isDemo
    ? import('./localStore.js').then((m) => m.createLocalStore())
    : import('./firebaseStore.js').then((m) => m.createFirebaseStore(firebaseConfig));

/** Member and group ids. */
export const newId = () => crypto.randomUUID().replaceAll('-', '').slice(0, 20);
