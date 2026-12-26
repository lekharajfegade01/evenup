/**
 * Browsers built into apps like WhatsApp and Instagram often break Google sign-in.
 * Returns the phone's own browser to open instead, or null outside such an app.
 */
export function inApp(agent, standalone = false) {
  const app = /FBAN|FBAV|FB_IAB|Instagram|WhatsApp|Snapchat|LinkedInApp|Line\/|Twitter|MicroMessenger|GSA\//.test(agent);
  if (/Android/.test(agent)) return app || /; wv\)/.test(agent) ? 'Chrome' : null;
  // On iPhones only real browsers name Safari. An app added to the home screen doesn't either.
  if (/iPhone|iPad|iPod/.test(agent)) return app || (!standalone && !/Safari\//.test(agent)) ? 'Safari' : null;
  return null;
}

/** An address that makes the phone open `url` in that browser. */
export const outside = (url, browser) => (browser === 'Chrome'
  ? `${url.replace(/^https?:/, 'intent:')}#Intent;scheme=${url.split(':')[0]};package=com.android.chrome;end`
  : `x-safari-${url}`);
