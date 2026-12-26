export const THEMES = [['day', 'Day'], ['night', 'Night'], ['soft', 'Soft dark']];
const BAR = { day: '#b7c3bf', night: '#131c1d', soft: '#12141a' }; // the phone's status bar

export function savedTheme() {
  const saved = localStorage.getItem('theme');
  if (THEMES.some(([id]) => id === saved)) return saved;
  const lamp = localStorage.getItem('lamp'); // the older on/off setting
  if (lamp) return lamp === 'on' ? 'day' : 'night';
  return matchMedia('(prefers-color-scheme: dark)').matches ? 'night' : 'day';
}

export function applyTheme(theme) {
  document.documentElement.dataset.theme = theme;
  document.querySelector('meta[name="theme-color"]').content = BAR[theme];
}
