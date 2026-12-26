import { stored } from './browser.js';

/** The looks of the whole app. `soft` ones use the card layout with a bottom bar; `colors` paint the picker: desk, panel, main key. */
export const THEMES = {
  day: { name: 'Day', bar: '#b7c3bf', colors: ['#b7c3bf', '#2b5f63', '#f0ad1d'] }, // bar: the phone's status bar
  night: { name: 'Night', dark: true, bar: '#131c1d', colors: ['#131c1d', '#1f454a', '#cc9116'] },
  wood: { name: 'Wood', bar: '#cdb287', colors: ['#cdb287', '#6b4124', '#f0ad1d'] },
  plum: { name: 'Plum', bar: '#cdc3d3', colors: ['#cdc3d3', '#5a3a6b', '#f0ad1d'] },
  soft: { name: 'Soft dark', soft: true, dark: true, bar: '#12141a', colors: ['#12141a', '#262b35', '#6fdc9f'] },
  'soft-light': { name: 'Soft light', soft: true, bar: '#e6eaf0', colors: ['#dde2ea', '#f7f9fc', '#5fce92'] },
};

export function savedTheme() {
  const saved = stored(() => localStorage.getItem('theme'));
  if (Object.hasOwn(THEMES, saved ?? '')) return saved;
  const lamp = stored(() => localStorage.getItem('lamp')); // the older on/off setting
  if (lamp) return lamp === 'on' ? 'day' : 'night';
  return matchMedia('(prefers-color-scheme: dark)').matches ? 'night' : 'day';
}

export function applyTheme(theme) {
  document.documentElement.dataset.theme = theme;
  document.querySelector('meta[name="theme-color"]').content = THEMES[theme].bar;
}
