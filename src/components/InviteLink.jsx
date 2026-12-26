import { copyText } from '../lib/browser.js';
import { Field, Key, useApp } from './ui.jsx';

/** An invite link with every way to send it. `message` is the text that goes in front of the link. */
export default function InviteLink({ link, message, copied, children }) {
  const { say, fail } = useApp();
  const copy = async () => say(await copyText(link) ? copied : "Couldn't copy. Select the link and copy it yourself.");
  const whatsapp = () => window.open(`https://wa.me/?text=${encodeURIComponent(`${message} ${link}`)}`, '_blank', 'noopener');
  // The device's own share menu: Instagram, Messages, mail and so on.
  const share = () => navigator.share({ title: 'EvenUp', text: message, url: link })
    .catch((err) => { if (err.name !== 'AbortError') fail(err); });
  return (
    <>
      <div className="inline">
        <Field label="Invite link"><input readOnly value={link} onFocus={(e) => e.target.select()} /></Field>
        <Key onClick={copy}>Copy</Key>
      </div>
      <p className="hint note">{children}</p>
      <div className="share-keys">
        <Key className="whatsapp" onClick={whatsapp}>WhatsApp</Key>
        {navigator.share && <Key onClick={share}>Share…</Key>}
      </div>
    </>
  );
}
