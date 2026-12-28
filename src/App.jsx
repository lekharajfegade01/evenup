import { useCallback, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react';
import { stored } from './lib/browser.js';
import { isDemo, loadStore } from './lib/store.js';
import { endSplash } from './lib/splash.js';
import { watchForUpdate } from './lib/update.js';
import { applyLogo, logoFiles, LOGOS, savedLogo } from './lib/logo.js';
import { applyTheme, FAMILIES, lookOf, savedColors, savedTheme, THEMES } from './lib/theme.js';
import { AppContext, Dialog, Key, Notice, Pictures, Waiting, Photo } from './components/ui.jsx';
import HelpDialog from './components/HelpDialog.jsx';
import { Broken } from './components/Broken.jsx';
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

const watchLine = (onChange) => {
  addEventListener('online', onChange);
  addEventListener('offline', onChange);
  return () => {
    removeEventListener('online', onChange);
    removeEventListener('offline', onChange);
  };
};

const OFFLINE = "You're offline. Try again when you're connected.";
const REASONS = {
  unavailable: OFFLINE,
  'auth/network-request-failed': OFFLINE,
  'auth/popup-blocked': 'Your browser blocked the Google window. Allow pop-ups for this site, then try again.',
  'auth/web-storage-unsupported': 'Your browser blocks cookies, which Google sign-in needs. Allow them, then try again.',
};

export default function App() {
  const [store, setStore] = useState(null);
  const [broken, setBroken] = useState(false); // the part that keeps the data couldn't be loaded
  const [user, setUser] = useState(undefined); // undefined: still checking, null: signed out
  const [route, setRoute] = useState(parseHash);
  const [notice, setNotice] = useState(null);
  const [profile, setProfile] = useState(false);
  const [theme, setTheme] = useState(savedTheme);
  const [themes, setThemes] = useState(false);
  const [help, setHelp] = useState(false);
  const [colors, setColors] = useState(savedColors);
  const [logo, setLogo] = useState(savedLogo);
  useLayoutEffect(() => applyLogo(logo), [logo]);
  const pickLogo = (id) => { stored(() => localStorage.setItem('logo', id)); setLogo(id); };
  const { soft = false, dark = false } = lookOf(theme, colors);
  useLayoutEffect(() => applyTheme(lookOf(theme, colors)), [theme, colors]);
  // The theme also goes on the account, to follow the person to their other devices.
  const account = isDemo ? null : user?.uid;
  const keep = (prefs) => { if (account) store.savePrefs(account, prefs).catch(console.error); };
  const later = useRef();
  const paint = (part, color) => {
    const next = { ...colors, [theme]: { ...colors[theme], [part]: color } };
    stored(() => localStorage.setItem('colors', JSON.stringify(next)));
    setColors(next);
    // A colour picker reports every step of a drag, so only where it stops is sent.
    clearTimeout(later.current);
    later.current = setTimeout(() => keep({ colors: next }), 800);
  };
  const pickTheme = (id) => { stored(() => localStorage.setItem('theme', id)); setTheme(id); keep({ theme: id }); };
  // What the account has wins over this device. A theme picked here that the account lacks is put on it.
  useEffect(() => {
    if (!account) return;
    return store.watchPrefs(account, (prefs, sure) => {
      if (prefs?.colors) {
        stored(() => localStorage.setItem('colors', JSON.stringify(prefs.colors)));
        setColors(savedColors());
      }
      if (Object.hasOwn(THEMES, prefs?.theme ?? '')) {
        stored(() => localStorage.setItem('theme', prefs.theme));
        setTheme(prefs.theme);
      } else if (sure) {
        const picked = stored(() => localStorage.getItem('theme'));
        if (Object.hasOwn(THEMES, picked ?? '')) store.savePrefs(account, { theme: picked, colors: savedColors() }).catch(console.error);
      }
    }, console.error);
  }, [store, account]);
  const [newer, setNewer] = useState(false);
  // Only the published app has versions; while developing, changes show by themselves.
  useEffect(() => (import.meta.env.PROD ? watchForUpdate(() => setNewer(true)) : undefined), []);
  const online = useSyncExternalStore(watchLine, () => navigator.onLine);

  const say = useCallback((text) => setNotice({ text, at: Date.now() }), []);
  // `denied` replaces the usual explanation where a refusal has a likelier cause.
  const fail = useCallback((err, denied = "You don't have access to that. Ask a group member for the invite link.") => {
    console.error(err);
    say(
      ['permission-denied', 'not-found'].includes(err?.code) ? denied
      : REASONS[err?.code] ?? `That didn't work: ${err?.message ?? err}`);
  }, [say]);

  useEffect(() => {
    let stop;
    let gone = false;
    loadStore().then((s) => {
      if (gone) return;
      setStore(s);
      stop = s.onUser(setUser);
    }).catch((err) => {
      console.error(err);
      setBroken(true);
    });
    return () => { gone = true; stop?.(); };
  }, []);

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

  const ready = Boolean(broken || (store && user !== undefined));
  useEffect(() => { if (ready) endSplash(); }, [ready]);

  const signIn = () => store.signIn().then(() => true, (err) => {
    if (!/popup-closed|cancelled-popup/.test(err.code)) fail(err);
    return false;
  });

  let screen;
  if (broken) screen = <Broken title="EvenUp couldn't open" text="Check your internet connection, then try again. If that doesn't help, update your browser." />;
  else if (!store || user === undefined) screen = <Waiting>Loading…</Waiting>;
  else if (!user) screen = <SignIn onSignIn={signIn} invite={route.page} />;
  else if (route.page === 'g' && route.id) screen = <Group key={route.id} gid={route.id} />;
  else if (route.page === 'report' && route.id) screen = <Group key={route.id} gid={route.id} report />;
  else if (route.page === 'analysis') screen = <Analysis gid={route.id} />;
  else if (route.page === 'join' && route.id) screen = <Join key={route.id} gid={route.id} mid={route.mid} cid={route.cid} />;
  else if (route.page === 'friend' && route.id) screen = <Friend key={route.id} cid={route.id} />;
  else screen = <Groups />;

  return (
    <AppContext.Provider value={{ store, user, notice, say, fail, soft, dark, openProfile: isDemo ? null : () => setProfile(true) }}>
      <header className="topbar">
        <a href="#/" className="nameplate"><img src={logoFiles(logo).icon} alt="" width="26" height="26" />EvenUp</a>
        {!route.page && <Key small className="help-key" aria-label="Help" onClick={() => setHelp(true)}>?</Key>}
        <Key small onClick={() => setThemes(true)}>Theme</Key>
        {user && !isDemo && <Key small className="profile-key" onClick={() => setProfile(true)}><Photo src={user.photo} />Profile</Key>}
      </header>
      <div role="status">
        {!online && user && !isDemo && (
          <p className="offline">You're offline. You see what was last saved on this device, and what you add is sent once you're back online.</p>
        )}
      </div>
      <div role="status">
        {newer && <p className="update">A new version of EvenUp is ready. <Key small primary onClick={() => location.reload()}>Update</Key></p>}
      </div>
      <main>{screen}</main>
      {store && (user === null || (user && !route.page)) && <footer className="credit">Made by Lekharaj Fegade</footer>}
      {help && <HelpDialog onClose={() => setHelp(false)} />}
      {themes && (
        <Dialog title="Theme" onClose={() => setThemes(false)}>
          {FAMILIES.map(([family, isSoft]) => (
            <Pictures key={family} label={family} name="theme" value={theme} onChange={pickTheme}
              options={Object.entries(THEMES).filter(([, t]) => Boolean(t.soft) === isSoft).map(([id, t]) => {
                const [desk, panel, key] = lookOf(id, colors).colors;
                return [id, t.name, (
                  <span className="look" style={{ background: desk }}><i style={{ background: panel }}><i style={{ background: key }} /></i></span>
                )];
              })} />
          ))}
          {THEMES[theme].custom && (
            <fieldset className="colors">
              <legend>Your colours</legend>
              {[['desk', 'Background'], ['panel', 'Cards'], ['key', 'Main button']].map(([part, label]) => (
                <label key={part}>
                  <input type="color" value={colors[theme][part]} onChange={(e) => paint(part, e.target.value)} />
                  <span>{label}</span>
                </label>
              ))}
              <p className="hint note">A colour that would make the writing hard to read is shaded a little.</p>
            </fieldset>
          )}
          <p className="hint note">{account ? 'Your theme is saved to your account, so it follows you to your other devices.' : 'Saved on this device only.'} Your friends keep their own. The picture inside a group is separate: change it with Edit group.</p>
          <Pictures label="Logo" name="logo" value={logo} onChange={pickLogo}
            options={Object.entries(LOGOS).map(([id, text]) => [id, text, <img src={logoFiles(id).icon} alt="" width="100%" />])} />
          <p className="hint note">The logo is saved on this device only. An icon already on your home screen doesn't change. Remove it and add EvenUp again.</p>
        </Dialog>
      )}
      {profile && user && (
        <Dialog title="Profile" onClose={() => setProfile(false)}>
          <Photo src={user.photo} className="large" />
          <dl className="profile">
            <div><dt>Name</dt><dd>{user.name}</dd></div>
            <div><dt>Email</dt><dd>{user.email}</dd></div>
          </dl>
          <p className="panel-text">Your contacts and people in your groups see your name. They don't see your email.</p>
          <Key wide onClick={() => { setProfile(false); store.signOut().catch(fail); }}>Sign out</Key>
        </Dialog>
      )}
      {isDemo && <p className="demo-note">Demo mode: saved in this browser only, not shared with friends.</p>}
      <Notice />
    </AppContext.Provider>
  );
}
