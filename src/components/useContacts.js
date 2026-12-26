import { useEffect, useMemo, useState } from 'react';
import { listContacts, listInvites } from '../lib/contacts.js';
import { useApp } from './ui.jsx';

/**
 * The user's groups and contacts, kept up to date. `groups` and `docs` are null while loading.
 * `known` is false while an empty list of groups may only mean that there's no connection.
 */
export function useContacts() {
  const { store, user, fail } = useApp();
  const [groups, setGroups] = useState(null);
  const [known, setKnown] = useState(false);
  const [docs, setDocs] = useState(null);
  useEffect(() => store.watchGroups(user.uid, (list, sure = true) => {
    setGroups(list);
    setKnown(sure);
  }, fail), [store, user.uid, fail]);
  useEffect(() => store.watchContacts(user.uid, setDocs, fail), [store, user.uid, fail]);
  return useMemo(() => {
    const ready = groups && docs;
    return {
      groups,
      known,
      docs,
      ready: !!ready,
      contacts: ready ? listContacts(docs, groups, user.uid) : [],
      invites: ready ? listInvites(docs, groups, user.uid) : [],
    };
  }, [groups, known, docs, user.uid]);
}
