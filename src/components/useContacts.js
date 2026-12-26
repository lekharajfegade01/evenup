import { useEffect, useMemo, useState } from 'react';
import { listContacts, listInvites } from '../lib/contacts.js';
import { useApp } from './ui.jsx';

/** The user's groups and contacts, kept up to date. `groups` and `docs` are null while loading. */
export function useContacts() {
  const { store, user, fail } = useApp();
  const [groups, setGroups] = useState(null);
  const [docs, setDocs] = useState(null);
  useEffect(() => store.watchGroups(user.uid, setGroups, fail), [store, user.uid, fail]);
  useEffect(() => store.watchContacts(user.uid, setDocs, fail), [store, user.uid, fail]);
  return useMemo(() => {
    const ready = groups && docs;
    return {
      groups,
      docs,
      ready: !!ready,
      contacts: ready ? listContacts(docs, groups, user.uid) : [],
      invites: ready ? listInvites(docs, groups, user.uid) : [],
    };
  }, [groups, docs, user.uid]);
}
