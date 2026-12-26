import { useState } from 'react';
import { copyText, inApp, outside, stored } from '../lib/browser.js';
import { Key, Screws, useApp } from './ui.jsx';

const WELCOME = {
  join: ["You're invited to a group", 'Sign in to join it and see the shared expenses.'],
  friend: ['A friend invited you', 'Sign in to connect with them and split costs together.'],
};
const TRIED = 'signing-in';

/** `onSignIn` resolves to whether it worked. */
export default function SignIn({ onSignIn, invite }) {
  const { say } = useApp();
  // Some phones reload this page when sign-in breaks off, so the attempt is remembered.
  const [stuck, setStuck] = useState(() => stored(() => sessionStorage.getItem(TRIED)) !== null);
  const [title, text] = WELCOME[invite] ?? ['Split costs with friends', 'Add what everyone paid, and see who owes whom.'];
  const browser = inApp(navigator.userAgent, navigator.standalone);

  const signIn = async () => {
    stored(() => sessionStorage.setItem(TRIED, '1'));
    if (await onSignIn()) stored(() => sessionStorage.removeItem(TRIED));
    else setStuck(true);
  };
  const copy = async () => say(await copyText(location.href)
    ? 'Link copied. Paste it into Chrome or Safari.'
    : "Couldn't copy. Open the link from your message in Chrome or Safari.");

  return (
    <section className="machine narrow">
      <Screws />
      <h1 className="engraved">{title}</h1>
      <p className="panel-text">{text}</p>
      {browser ? (
        <>
          <p className="panel-text">This page opened inside another app, where Google sign-in often fails. Open it in {browser} first.</p>
          <Key primary wide onClick={() => { location.href = outside(location.href, browser); }}>Open in {browser}</Key>
          <Key wide onClick={copy}>Copy link</Key>
          <p className="hint note">If {browser} doesn't open, copy the link and paste it there.</p>
          <Key wide onClick={signIn}>Sign in here anyway</Key>
        </>
      ) : (
        <>
          <Key primary wide onClick={signIn}>Sign in with Google</Key>
          {stuck && (
            <>
              <p className="hint note" role="status">Sign-in didn't finish. Try again, or copy this link and open it in Chrome or Safari.</p>
              <Key wide onClick={copy}>Copy link</Key>
            </>
          )}
        </>
      )}
    </section>
  );
}
