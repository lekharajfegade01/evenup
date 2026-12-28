// Turns the three colours someone picks into a whole theme, shading them where text would be hard to read.
const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const hex = (parts) => `#${parts.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('')}`;

/** `amount` of the way from one colour to another. */
export const mix = (from, to, amount) => hex(rgb(from).map((v, i) => v + (rgb(to)[i] - v) * amount));

/** How light a colour looks, 0 to 1. */
export function luminance(color) {
  const [r, g, b] = rgb(color).map((v) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export const contrast = (a, b) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

/** `color`, moved towards `to` only as far as `fine` needs. */
function until(color, to, fine) {
  for (let step = 0; step < 20; step++) {
    const next = mix(color, to, step / 20);
    if (fine(next)) return next;
  }
  return to;
}

const inkOn = (color) => (contrast(color, '#111111') >= contrast(color, '#ffffff') ? '#111111' : '#ffffff');

/** The classic look: a coloured machine with light writing, on a desk of any colour. */
function classic({ desk, panel, key }) {
  const body = until(panel, '#000000', (c) => contrast(mix(c, '#ffffff', 0.1), '#eef6f3') >= 4.5);
  const face = until(key, inkOn(key) === '#ffffff' ? '#000000' : '#ffffff', (c) => contrast(c, inkOn(key)) >= 4.5);
  return {
    base: 'day',
    colors: [desk, body, face],
    vars: {
      '--desk': desk, '--desk-ink': inkOn(desk),
      '--body': body, '--body-hi': mix(body, '#ffffff', 0.1), '--body-lo': mix(body, '#000000', 0.22), '--well': mix(body, '#000000', 0.55),
      '--amber': face, '--amber-hi': mix(face, '#ffffff', 0.3), '--amber-side': mix(face, '#000000', 0.4), '--primary-ink': inkOn(face),
    },
  };
}

/** The modern look: soft cards, either dark or light according to the card colour picked. */
function modern({ desk, panel, key }) {
  const dark = luminance(panel) < 0.18;
  const end = dark ? '#000000' : '#ffffff';
  const card = until(panel, end, (c) => (dark ? luminance(c) <= 0.025 : luminance(c) >= 0.8));
  const ground = until(desk, end, (c) => (dark ? luminance(c) <= 0.04 : luminance(c) >= 0.65));
  const face = until(key, inkOn(key) === '#ffffff' ? '#000000' : '#ffffff', (c) => contrast(c, inkOn(key)) >= 4.5);
  const ring = until(face, dark ? '#ffffff' : '#000000', (c) => contrast(c, card) >= 3);
  const lift = (amount) => mix(card, '#ffffff', amount);
  const sink = (amount) => mix(card, '#000000', amount);
  const sheet = (from, to) => `linear-gradient(145deg, ${from}, ${to})`;
  return {
    base: dark ? 'soft' : 'soft-light',
    colors: [ground, card, face],
    vars: {
      '--desk': ground, '--glare': mix(ground, '#ffffff', dark ? 0.05 : 0.4),
      '--sheet': card, '--paper': card, '--raised': lift(dark ? 0.05 : 0.6), '--well': sink(dark ? 0.3 : 0.08),
      '--face-sheet': sheet(lift(dark ? 0.02 : 0.3), sink(0.04)), '--face-hover': sheet(lift(dark ? 0.05 : 0.6), card),
      '--key-hi': lift(dark ? 0.08 : 0.7), '--key-lo': lift(dark ? 0.04 : 0.1),
      '--primary-hi': mix(face, '#ffffff', 0.25), '--primary-face': face, '--primary-ink': inkOn(face),
      '--amber': ring, '--amber-hi': ring, '--amber-side': mix(ring, '#000000', 0.3),
    },
  };
}

export const customLook = (soft, picked) => (soft ? modern : classic)(picked);
