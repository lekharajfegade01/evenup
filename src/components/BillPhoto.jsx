import { useEffect, useState } from 'react';
import { shrinkPhoto } from '../lib/photo.js';
import { Dialog, Key, useApp } from './ui.jsx';

/** Loads a saved photo only when it is looked at. null: still loading. */
function useSaved(gid, entry) {
  const { store } = useApp();
  const [found, setFound] = useState(null);
  const { id, photo } = entry ?? {};
  useEffect(() => {
    if (!photo) return;
    let gone = false;
    setFound(null);
    store.getPhoto(gid, id).then(
      (src) => !gone && setFound(src ? { src } : { problem: "The photo isn't there any more." }),
      () => !gone && setFound({ problem: "Couldn't load the photo. Check your connection and try again." }),
    );
    return () => { gone = true; };
  }, [store, gid, id, photo]);
  return photo ? found : {};
}

const View = ({ src, onClose }) => (
  <Dialog title="Bill photo" className="photo-view" onClose={onClose}><img src={src} alt="The bill" /></Dialog>
);

/** The photo on its own, opened from the expense list. */
export function PhotoDialog({ gid, entry, onClose }) {
  const saved = useSaved(gid, entry);
  if (saved?.src) return <View src={saved.src} onClose={onClose} />;
  return (
    <Dialog title="Bill photo" onClose={onClose}>
      <p className="panel-text" role="status">{!saved ? 'Loading the photo…' : saved.problem ?? "The photo isn't there any more."}</p>
    </Dialog>
  );
}

/** Adds, shows or takes out the photo of a bill. `draft` is undefined until something changes; null takes it out. */
export default function BillPhoto({ gid, entry, draft, onChange }) {
  const saved = useSaved(gid, entry);
  const [problem, setProblem] = useState('');
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState(false);
  const has = draft === undefined ? Boolean(entry?.photo) : draft !== null;
  const src = draft ?? (has ? saved?.src : null);

  const pick = async (e) => {
    const [file] = e.target.files;
    e.target.value = ''; // so that the same picture can be picked again
    if (!file) return;
    setProblem('');
    setBusy(true);
    try {
      onChange(await shrinkPhoto(file));
    } catch {
      setProblem("That picture couldn't be opened. Try a JPG or PNG, or a screenshot of it.");
    }
    setBusy(false);
  };

  return (
    <section className="bill-photo" aria-label="Bill photo">
      {src && (
        <button type="button" className="thumb" onClick={() => setOpen(true)}><img src={src} alt="Bill photo, open it" /></button>
      )}
      <div>
        <label className={`key small ${busy ? 'busy' : ''}`}>
          <input type="file" accept="image/*" className="sr-only" onChange={pick} disabled={busy} />
          <span>{busy ? 'Adding…' : has ? 'Change photo' : 'Add bill photo'}</span>
        </label>
        {has && <Key small onClick={() => onChange(null)}>Remove photo</Key>}
        {has && !src && <p className="hint note" role="status">{saved?.problem ?? 'Loading the photo…'}</p>}
        <p className="hint note">Everyone in the group can see it. It's deleted once the group is settled up.</p>
        {problem && <p className="hint" role="alert">{problem}</p>}
      </div>
      {open && src && <View src={src} onClose={() => setOpen(false)} />}
    </section>
  );
}
