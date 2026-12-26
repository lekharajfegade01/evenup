import { useCallback, useEffect, useLayoutEffect, useState } from 'react';
import { isDemo, loadStore } from './lib/store.js';
import { applyTheme, savedTheme, THEMES } from './lib/theme.js';
import { AppContext, Dialog, Key, Pictures, Screws } from './components/ui.jsx';
import Groups from './components/Groups.jsx';
import Group from './components/Group.jsx';
import Analysis from './components/Analysis.jsx';
import Join from './components/Join.jsx';
import Friend from './components/Friend.jsx';
import SignIn from './components/SignIn.jsx';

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
  const { soft = false, dark = false } = THEMES[theme];
  useLayoutEffect(() => applyTheme(theme), [theme]);
  const pickTheme = (id) => { localStorage.setItem('theme', id); setTheme(id); };

  const say = useCallback((text) => setNotice({ text, at: Date.now() }), []);
  // `denied` replaces the usual explanation where a refusal has a likelier cause.
  const fail = useCallback((err, denied = "You don't have access to that. Ask a group member for the invite link.") => {
    console.error(err);
    say(
      ['permission-denied', 'not-found'].includes(err?.code) ? denied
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

  const signIn = () => store.signIn().then(() => true, (err) => {
    if (!/popup-closed|cancelled-popup/.test(err.code)) fail(err);
    return false;
  });

  let screen;
  if (!store || user === undefined) screen = <p className="waiting" role="status">Loading…</p>;
  else if (!user) screen = <SignIn onSignIn={signIn} invite={route.page} />;
  else if (route.page === 'g' && route.id) screen = <Group key={route.id} gid={route.id} />;
  else if (route.page === 'report' && route.id) screen = <Group key={route.id} gid={route.id} report />;
  else if (route.page === 'analysis') screen = <Analysis gid={route.id} />;
  else if (route.page === 'join' && route.id) screen = <Join key={route.id} gid={route.id} mid={route.mid} cid={route.cid} />;
  else if (route.page === 'friend' && route.id) screen = <Friend key={route.id} cid={route.id} />;
  else screen = <Groups />;

  return (
    <AppContext.Provider value={{ store, user, say, fail, soft, dark, openProfile: isDemo ? null : () => setProfile(true) }}>
      <header className="topbar">
        <a href="#/" className="nameplate">EvenUp</a>
        <Key small onClick={() => setThemes(true)}>Theme</Key>
        {user && !isDemo && <Key small className="profile-key" onClick={() => setProfile(true)}>Profile</Key>}
      </header>
      <main>{screen}</main>
      {store && (user === null || (user && !route.page)) && <footer className="credit">Made by Lekharaj Fegade</footer>}
      {themes && (
        <Dialog title="Theme" onClose={() => setThemes(false)}>
          <Pictures label="Look of the whole app" name="theme" value={theme} onChange={pickTheme}
            options={Object.entries(THEMES).map(([id, { name, colors: [desk, panel, key] }]) => [id, name, (
              <span className="look" style={{ background: desk }}><i style={{ background: panel }}><i style={{ background: key }} /></i></span>
            )])} />
          <p className="hint note">Saved on this device only. Your friends keep their own. The picture inside a group is separate: change it with Edit group.</p>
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
