import { useCallback, useEffect, useLayoutEffect, useState } from 'react';
import { isDemo, loadStore } from './lib/store.js';
import { applyTheme, savedTheme, THEMES } from './lib/theme.js';
import { AppContext, Dialog, Key, KeyBank, Screws } from './components/ui.jsx';
import Groups from './components/Groups.jsx';
import Group from './components/Group.jsx';
import Join from './components/Join.jsx';
import Friend from './components/Friend.jsx';

const parseHash = () => {
  const [, page, id, mid, cid] = location.hash.split('/');
  return { page, id, mid, cid };
};

export default function App() {
  const [store, setStore] = useState(null);
  const [user, setUser] = useState(undefined); // undefined: still checking, null: signed out
  const [route, setRoute] = useState(parseHash);
  const [notice, setNotice] = useState(null);
  const [profile, setProfile] = useState(false);
  const [theme, setTheme] = useState(savedTheme);
  const [themes, setThemes] = useState(false);
  useLayoutEffect(() => applyTheme(theme), [theme]);
  const pickTheme = (id) => { localStorage.setItem('theme', id); setTheme(id); };

  const say = useCallback((text) => setNotice({ text, at: Date.now() }), []);
  const fail = useCallback((err) => {
    console.error(err);
    say(
      err?.code === 'permission-denied' ? "You don't have access to that. Ask a group member for the invite link."
      : err?.code === 'unavailable' ? "You're offline. Try again when you're connected."
      : `That didn't work: ${err?.message ?? err}`);
  }, [say]);

  useEffect(() => {
    let stop;
    let gone = false;
    loadStore().then((s) => {
      if (gone) return;
      setStore(s);
      stop = s.onUser(setUser);
    }).catch(fail);
    return () => { gone = true; stop?.(); };
  }, [fail]);

  useEffect(() => {
    const onHash = () => { setRoute(parseHash()); window.scrollTo(0, 0); };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => setNotice(null), 5000);
    return () => clearTimeout(t);
  }, [notice]);

  const signIn = () => store.signIn().catch((err) => {
    if (!/popup-closed|cancelled-popup/.test(err.code)) fail(err);
  });

  let screen;
  if (!store || user === undefined) screen = <p className="waiting" role="status">Loading…</p>;
  else if (!user) screen = <SignIn onSignIn={signIn} invite={route.page} />;
  else if (route.page === 'g' && route.id) screen = <Group key={route.id} gid={route.id} />;
  else if (route.page === 'report' && route.id) screen = <Group key={route.id} gid={route.id} report />;
  else if (route.page === 'join' && route.id) screen = <Join key={route.id} gid={route.id} mid={route.mid} cid={route.cid} />;
  else if (route.page === 'friend' && route.id) screen = <Friend key={route.id} cid={route.id} />;
  else screen = <Groups />;

  return (
    <AppContext.Provider value={{ store, user, say, fail, theme, openProfile: isDemo ? null : () => setProfile(true) }}>
      <header className="topbar">
        <a href="#/" className="nameplate">EvenUp</a>
        <Key small onClick={() => setThemes(true)}>Theme</Key>
        {user && !isDemo && <Key small className="profile-key" onClick={() => setProfile(true)}>Profile</Key>}
      </header>
      <main>{screen}</main>
      {themes && (
        <Dialog title="Theme" onClose={() => setThemes(false)}>
          <KeyBank label="Look" name="theme" options={THEMES} value={theme} onChange={pickTheme} />
          <p className="hint note">Saved on this device only. Your friends keep their own.</p>
        </Dialog>
      )}
      {profile && user && (
        <Dialog title="Profile" onClose={() => setProfile(false)}>
          <dl className="profile">
            <div><dt>Name</dt><dd>{user.name}</dd></div>
            <div><dt>Email</dt><dd>{user.email}</dd></div>
          </dl>
          <p className="panel-text">Your contacts and people in your groups see your name. They don't see your email.</p>
          <Key wide onClick={() => { setProfile(false); store.signOut().catch(fail); }}>Sign out</Key>
        </Dialog>
      )}
      {isDemo && <p className="demo-note">Demo mode: saved in this browser only, not shared with friends.</p>}
      <div className="notice-area" role="status">
        {notice && <div key={notice.at} className="notice">{notice.text}</div>}
      </div>
    </AppContext.Provider>
  );
}

const WELCOME = {
  join: ["You're invited to a group", 'Sign in to join it and see the shared expenses.'],
  friend: ['A friend invited you', 'Sign in to connect with them and split costs together.'],
};

function SignIn({ onSignIn, invite }) {
  const [title, text] = WELCOME[invite] ?? ['Split costs with friends', 'Add what everyone paid, and see who owes whom.'];
  return (
    <section className="machine narrow">
      <Screws />
      <h1 className="engraved">{title}</h1>
      <p className="panel-text">{text}</p>
      <Key primary wide onClick={onSignIn}>Sign in with Google</Key>
    </section>
  );
}
