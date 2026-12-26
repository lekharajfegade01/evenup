import { tidy } from './names.js';

/**
 * A contact is one record shared by at most two people: `by` made it and calls the other one
 * `name`; the other one, once connected, calls them `byName`. `groups` holds invitations.
 */
const otherName = (doc, uid) => (doc.by === uid ? doc.name : doc.byName);
/** Which field of a saved contact holds the name this user sees. */
export const nameField = (doc, uid) => (doc.by === uid ? 'name' : 'byName');

/** Whether the person this user invited to a place in a group has answered "No thanks". */
export const saidNo = (docs, uid, gid, mid) =>
  docs.some(({ groups: { [gid]: i } }) => !!i?.declined && i.by === uid && i.mid === mid);

/**
 * Saved contacts together with everyone in the user's groups, each person once.
 * `uid` is set once their account is known, `id` when there is a saved contact, `linked` when that
 * contact is already shared with them, `via` is a group both are in, and `waiting` lists the
 * places in groups that they haven't taken yet. `ids` has more than one id if both added each other. `at` is when they were added, where that is known.
 */
export function listContacts(docs, groups, uid) {
  const people = [];
  const newestFirst = [...groups].sort((a, b) => b.createdAt - a.createdAt);
  const person = (p) => {
    people.push({ id: null, ids: [], uid: null, linked: false, via: null, places: {}, groups: [], waiting: [], ...p });
    return people.at(-1);
  };
  const byUid = (id) => people.find((p) => p.uid === id);

  const linkedFirst = [...docs].sort((a, b) => b.uids.length - a.uids.length || a.createdAt - b.createdAt);
  for (const d of linkedFirst) {
    const places = Object.fromEntries(Object.entries(d.groups).filter(([, i]) => i.by === uid).map(([gid, i]) => [gid, i.mid]));
    // Someone who joined through a group's link has shown which account is theirs.
    const claimed = groups.map((g) => g.members[places[g.id]]?.uid).find((u) => u && u !== uid);
    const other = d.uids.find((u) => u !== uid) ?? claimed ?? null;
    const known = other && byUid(other);
    if (known) {
      known.places = { ...places, ...known.places };
      known.ids.push(d.id);
    } else person({ id: d.id, ids: [d.id], doc: d, uid: other, linked: d.uids.length > 1, name: otherName(d, uid), places });
  }

  const each = (wanted, find) => {
    for (const g of newestFirst) {
      for (const [mid, m] of Object.entries(g.members)) {
        if (m.removed || m.uid === uid || !m.uid === wanted) continue;
        const p = find(g, mid, m) ?? person({ name: m.name, uid: m.uid });
        p.groups.push({ id: g.id, name: g.name, joined: !!m.uid, declined: !m.uid && saidNo(docs, uid, g.id, mid), at: m.at ?? null });
        if (m.uid) p.via ??= g.id;
        else p.waiting.push({ id: g.id, name: g.name, mid });
      }
    }
  };
  each(true, (_g, _mid, m) => byUid(m.uid));
  each(false, (g, mid, m) => {
    const placed = people.find((p) => p.places[g.id] === mid);
    if (placed) return placed;
    // The same name in another group is taken to be the same person, unless it could be two people.
    const same = people.filter((p) => tidy(p.name) === tidy(m.name) && !p.groups.some((x) => x.id === g.id));
    return same.length === 1 ? same[0] : undefined;
  });

  return people
    .map((p) => ({
      ...p,
      at: Math.min(...[p.doc?.createdAt, ...p.groups.map((g) => g.at)].filter(Boolean)),
      groups: newestFirst.flatMap((g) => p.groups.filter((x) => x.id === g.id)),
      key: p.id ?? p.uid ?? `${p.waiting[0].id}/${p.waiting[0].mid}`,
    }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

/** Groups that contacts have invited this user to, that they aren't in yet and haven't said no to. */
export function listInvites(docs, groups, uid) {
  const seen = new Set(groups.map((g) => g.id));
  const invites = [];
  for (const d of docs) {
    for (const [gid, i] of Object.entries(d.groups)) {
      if (i.by === uid || i.declined || seen.has(gid)) continue;
      seen.add(gid);
      invites.push({ cid: d.id, gid, mid: i.mid, group: i.name, from: otherName(d, uid) });
    }
  }
  return invites;
}

const myInvites = (docs, uid, gid) => docs.filter((d) => d.groups[gid] && d.groups[gid].by !== uid);

/** Says no to a group. It stays on the shared record, so whoever sent the invite can see the answer. */
export const declineInvite = (store, docs, uid, gid) => Promise.all(myInvites(docs, uid, gid)
  .map((d) => store.updateContact(d.id, { [`groups.${gid}`]: { ...d.groups[gid], declined: true } })));

/** Clears what is left of old invites, or a group this user leaves would show up as a new invite. */
export const clearInvites = (store, docs, uid, gid) => Promise.all(myInvites(docs, uid, gid)
  .map((d) => store.updateContact(d.id, { [`groups.${gid}`]: null })));

/**
 * Saves invitations to groups for a contact, making the shared record if there is none yet.
 * Returns the record's id at once, and a promise for the save.
 */
export function inviteContact(store, user, contact, places) {
  const entries = places.map(({ id, name, mid }) => [id, { name, mid, by: user.uid }]);
  const link = contact.uid && !contact.linked ? { uids: [user.uid, contact.uid], via: contact.via } : {};
  if (contact.id) {
    const patch = { ...Object.fromEntries(entries.map(([gid, i]) => [`groups.${gid}`, i])), ...link };
    return { id: contact.id, saved: Object.keys(patch).length ? store.updateContact(contact.id, patch) : Promise.resolve() };
  }
  return store.addContact({
    by: user.uid, byName: user.name, name: contact.name, uids: [user.uid], groups: Object.fromEntries(entries), createdAt: Date.now(), ...link,
  });
}
