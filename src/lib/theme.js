import { stored } from './browser.js';
import { customLook } from './colors.js';

/**
 * The looks of the whole app. `soft` ones use the card layout with a bottom bar; `colors` paint the picker: desk, panel, main key.
 * A `custom` one starts from these colours, and each person can pick their own.
 */
export const THEMES = {
  day: { name: 'Day', bar: '#b7c3bf', colors: ['#b7c3bf', '#2b5f63', '#f0ad1d'] }, // bar: the phone's status bar
  night: { name: 'Night', dark: true, bar: '#131c1d', colors: ['#131c1d', '#1f454a', '#cc9116'] },
  wood: { name: 'Wood', bar: '#cdb287', colors: ['#cdb287', '#6b4124', '#f0ad1d'] },
  plum: { name: 'Plum', bar: '#cdc3d3', colors: ['#cdc3d3', '#5a3a6b', '#f0ad1d'] },
  soft: { name: 'Soft dark', soft: true, dark: true, bar: '#12141a', colors: ['#12141a', '#262b35', '#6fdc9f'] },
  'soft-light': { name: 'Soft light', soft: true, bar: '#e6eaf0', colors: ['#dde2ea', '#f7f9fc', '#5fce92'] },
  custom: { name: 'Custom', custom: true, colors: ['#b7c3bf', '#2b5f63', '#f0ad1d'] },
  'soft-custom': { name: 'Custom', custom: true, soft: true, colors: ['#12141a', '#262b35', '#6fdc9f'] },
};

export const FAMILIES = [['Classic', false], ['Modern', true]];
const PARTS = ['desk', 'panel', 'key'];
const isColor = (c) => /^#[0-9a-f]{6}$/i.test(c ?? '');

/** The colours picked for each custom theme on this device. */
export function savedColors() {
  const saved = stored(() => JSON.parse(localStorage.getItem('colors'))) ?? {};
  return Object.fromEntries(Object.entries(THEMES).filter(([, t]) => t.custom).map(([id, t]) =>
    [id, Object.fromEntries(PARTS.map((part, i) => [part, isColor(saved[id]?.[part]) ? saved[id][part] : t.colors[i]]))]));
}

/** What a theme looks like: the stylesheet it builds on, its colours, and whether it is soft or dark. */
export function lookOf(id, picked) {
  const theme = THEMES[id];
  if (!theme.custom) return { ...theme, base: id, vars: {} };
  const look = customLook(Boolean(theme.soft), picked[id]);
  return { ...theme, ...look, dark: look.base === 'soft', bar: look.colors[0] };
}



export function savedTheme() {
  const saved = stored(() => localStorage.getItem('theme'));
  if (Object.hasOwn(THEMES, saved ?? '')) return saved;
  const lamp = stored(() => localStorage.getItem('lamp')); // the older on/off setting
  if (lamp) return lamp === 'on' ? 'day' : 'night';
  return matchMedia('(prefers-color-scheme: dark)').matches ? 'soft' : 'soft-light';
}

let painted = []; // the colours set over the stylesheet's own

export function applyTheme({ base, vars, bar }) {
  const root = document.documentElement;
  root.dataset.theme = base;
  for (const name of painted) root.style.removeProperty(name);
  for (const [name, value] of Object.entries(vars)) root.style.setProperty(name, value);
  painted = Object.keys(vars);
  document.querySelector('meta[name="theme-color"]').content = bar;
}
