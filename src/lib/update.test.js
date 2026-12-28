import { expect, it } from 'vitest';
import { isNewer } from './update.js';

const loaded = ['https://example.test/app/assets/index-AAA.js', 'https://example.test/app/assets/index-BBB.css'];
const page = (js, css) => `<script type="module" src="./assets/index-${js}.js"></script><link rel="stylesheet" href="./assets/index-${css}.css">`;

it('notices new code or new looks, and nothing else', () => {
  expect(isNewer(page('AAA', 'BBB'), loaded)).toBe(false);
  expect(isNewer(page('CCC', 'BBB'), loaded)).toBe(true);
  expect(isNewer(page('AAA', 'CCC'), loaded)).toBe(true);
  expect(isNewer('<h1>Not found</h1>', loaded)).toBe(false);
});
