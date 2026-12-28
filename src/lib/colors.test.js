import { describe, expect, it } from 'vitest';
import { contrast, customLook, mix } from './colors.js';

// Every corner and middle of the colour range.
const steps = ['00', '80', 'ff'];
const every = steps.flatMap((r) => steps.flatMap((g) => steps.map((b) => `#${r}${g}${b}`)));
const pick = (i) => ({ desk: every[i % 27], panel: every[(i * 7 + 3) % 27], key: every[(i * 11 + 5) % 27] });
const picks = [...Array(27).keys()].map(pick);

describe('custom colours', () => {
  it('mixes two colours', () => expect(mix('#000000', '#ffffff', 0.5)).toBe('#808080'));

  it('keeps classic writing readable whatever is picked', () => {
    for (const picked of picks) {
      const { vars } = customLook(false, picked);
      expect(contrast(vars['--body-hi'], '#eef6f3')).toBeGreaterThanOrEqual(4.5);
      expect(contrast(vars['--desk'], vars['--desk-ink'])).toBeGreaterThanOrEqual(4.3);
      expect(contrast(vars['--amber'], vars['--primary-ink'])).toBeGreaterThanOrEqual(4.3);
    }
  });

  it('keeps modern writing readable whatever is picked', () => {
    for (const picked of picks) {
      const { base, vars } = customLook(true, picked);
      const [ink, dim] = base === 'soft' ? ['#eceff4', '#a3abb8'] : ['#232936', '#525c6d'];
      expect(contrast(vars['--sheet'], ink)).toBeGreaterThanOrEqual(7);
      expect(contrast(vars['--desk'], dim)).toBeGreaterThanOrEqual(4.3);
      expect(contrast(vars['--primary-face'], vars['--primary-ink'])).toBeGreaterThanOrEqual(4.3);
    }
  });

  it('leaves readable colours as picked', () => {
    const picked = { desk: '#b7c3bf', panel: '#2b5f63', key: '#f0ad1d' };
    expect(customLook(false, picked).colors).toEqual(Object.values(picked));
  });
});
