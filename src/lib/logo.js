import { stored } from './browser.js';

export const LOGOS = { a: 'Level scale', b: 'Split coin', c: 'Two friends' };

/** The files of one logo, in public/. The first one has the plain names. */
export function logoFiles(id) {
  const end = id === 'a' ? '' : `-${id}`;
  return { icon: `./icon${end}.svg`, touch: `./icon${end}-180.png`, manifest: `./manifest${end}.webmanifest` };
}

export const savedLogo = () => {
  const id = stored(() => localStorage.getItem('logo'));
  return Object.hasOwn(LOGOS, id ?? '') ? id : 'a';
};

/** Tells the browser which pictures to use: on the tab now, and on the home screen the next time it is added there. */
export function applyLogo(id) {
  const files = logoFiles(id);
  for (const [rel, href] of [['icon', files.icon], ['apple-touch-icon', files.touch], ['manifest', files.manifest]]) {
    document.querySelector(`link[rel="${rel}"]`)?.setAttribute('href', href);
  }
}
