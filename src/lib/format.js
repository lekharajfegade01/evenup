export const CURRENCIES = {
  INR: '₹', USD: '$', EUR: '€', GBP: '£', AED: 'AED', AUD: 'A$', CAD: 'C$', SGD: 'S$',
};

export const money = (cents, currency) =>
  new Intl.NumberFormat(currency === 'INR' ? 'en-IN' : undefined, {
    style: 'currency', currency, minimumFractionDigits: cents % 100 ? 2 : 0, maximumFractionDigits: 2,
  }).format(cents / 100);

/** The local calendar day of a moment, as YYYY-MM-DD. */
export const dayOf = (ms) => new Date(ms - new Date(ms).getTimezoneOffset() * 60000).toISOString().slice(0, 10);
export const today = () => dayOf(Date.now());

export const shortDate = (iso) =>
  new Date(iso + 'T12:00').toLocaleDateString(undefined, {
    day: 'numeric', month: 'short', ...(iso.slice(0, 4) !== today().slice(0, 4) && { year: 'numeric' }),
  });

/** A date with its weekday, such as "Tue, 22 Dec". */
export const dayTitle = (iso) => `${new Date(iso + 'T12:00').toLocaleDateString(undefined, { weekday: 'short' })}, ${shortDate(iso)}`;

/** "20 Dec", "Dec" or "2026", for a key made by overTime. */
export function when(key) {
  if (key.length === 10) return shortDate(key);
  if (key.length === 4) return key;
  const year = key.slice(0, 4) !== today().slice(0, 4) && { year: '2-digit' };
  return new Date(`${key}-01T12:00`).toLocaleDateString(undefined, { month: 'short', ...year });
}

export const defaultCurrency = () => {
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone ?? '';
  if (/Kolkata|Calcutta/.test(zone)) return 'INR';
  if (zone === 'Europe/London') return 'GBP';
  if (zone.startsWith('Europe/')) return 'EUR';
  return 'USD';
};
