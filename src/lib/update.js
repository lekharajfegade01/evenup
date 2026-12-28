/** Whether the page as the site now has it asks for files that the open page wasn't built with. */
export function isNewer(html, loaded) {
  const files = html.match(/assets\/[\w.-]+\.(?:js|css)\b/g) ?? []; // none in an error page: nothing to tell
  return files.some((file) => !loaded.some((url) => url.endsWith(file)));
}

/**
 * Calls `found` once a newer version has been published. It looks each time the app comes back to the screen:
 * a phone keeps the open page running for days, with the code it started with. Returns how to stop.
 */
export function watchForUpdate(found) {
  const look = async () => {
    if (document.visibilityState !== 'visible' || !navigator.onLine) return;
    try {
      // The time in the address gets past the copies that the browser and the site's host hold for a while.
      const res = await fetch(`./?at=${Date.now()}`, { cache: 'no-store' });
      const loaded = [...document.querySelectorAll('script[src], link[href]')].map((el) => el.src || el.href);
      if (res.ok && isNewer(await res.text(), loaded)) found();
    } catch {
      // No connection after all: it looks again next time.
    }
  };
  document.addEventListener('visibilitychange', look);
  return () => document.removeEventListener('visibilitychange', look);
}
