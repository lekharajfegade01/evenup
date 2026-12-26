import { useCallback, useEffect, useState } from 'react';
import { isDemo, loadStore } from './lib/store.js';
import { AppContext, Dialog, Key, Screws } from './components/ui.jsx';
import Groups from './components/Groups.jsx';
import Group from './components/Group.jsx';
import Join from './components/Join.jsx';

const parseHash = () => {
  const [, page, id] = location.hash.split('/');
  return { page, id };
};

export default function App() {
  const [store, setStore] = useState(null);
  const [user, setUser] = useState(undefined); // undefined: still checking, null: signed out
  const [route, setRoute] = useState(parseHash);
  const [notice, setNotice] = useState(null);
  const [profile, setProfile] = useState(false);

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
  else if (!user) screen = <SignIn onSignIn={signIn} joining={route.page === 'join'} />;
  else if (route.page === 'g' && route.id) screen = <Group key={route.id} gid={route.id} />;
  else if (route.page === 'report' && route.id) screen = <Group key={route.id} gid={route.id} report />;
  else if (route.page === 'join' && route.id) screen = <Join key={route.id} gid={route.id} />;
  else screen = <Groups />;

  return (
    <AppContext.Provider value={{ store, user, say, fail }}>
      <header className="topbar">
        <a href="#/" className="nameplate">EvenUp</a>
        <LampSwitch />
        {user && !isDemo && <Key small onClick={() => setProfile(true)}>Profile</Key>}
      </header>
      <main>{screen}</main>
      {profile && user && (
        <Dialog title="Profile" onClose={() => setProfile(false)}>
          <dl className="profile">
            <div><dt>Name</dt><dd>{user.name}</dd></div>
            <div><dt>Email</dt><dd>{user.email}</dd></div>
          </dl>
          <p className="panel-text">People in your groups see your name. They don't see your email.</p>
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

function LampSwitch() {
  const [on, setOn] = useState(() => {
    const saved = localStorage.getItem('lamp');
    return saved ? saved === 'on' : !matchMedia('(prefers-color-scheme: dark)').matches;
  });
  useEffect(() => { document.documentElement.dataset.lamp = on ? 'on' : 'off'; }, [on]);
  const toggle = () => { localStorage.setItem('lamp', on ? 'off' : 'on'); setOn(!on); };
  return (
    <label className="rocker">
      <span>Lamp</span>
      <input type="checkbox" role="switch" checked={on} onChange={toggle} />
      <i aria-hidden="true" />
    </label>
  );
}

function SignIn({ onSignIn, joining }) {
  return (
    <section className="machine narrow">
      <Screws />
      <h1 className="engraved">{joining ? "You're invited to a group" : 'Split costs with friends'}</h1>
      <p className="panel-text">
        {joining
          ? 'Sign in to join it and see the shared expenses.'
          : "Add what everyone paid, and see who owes whom."}
      </p>
      <Key primary wide onClick={onSignIn}>Sign in with Google</Key>
    </section>
  );
}
