import { expect, it } from 'vitest';
import { copyText, inApp, outside, stored } from './browser.js';

const android = (rest) => `Mozilla/5.0 (Linux; Android 14; Pixel 8${rest}`;
const iphone = (rest) => `Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) ${rest}`;

it('spots browsers built into other apps', () => {
  expect(inApp(android('; wv) AppleWebKit/537.36 Version/4.0 Chrome/126.0 Mobile Safari/537.36'))).toBe('Chrome');
  expect(inApp(android(') AppleWebKit/537.36 Chrome/126.0 Mobile Safari/537.36 [FB_IAB/FB4A;FBAV/470.0]'))).toBe('Chrome');
  expect(inApp(iphone('Mobile/15E148 Instagram 330.0'))).toBe('Safari');
  expect(inApp(iphone('Mobile/15E148'))).toBe('Safari');
});

it('leaves real browsers alone', () => {
  expect(inApp(android(') AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Mobile Safari/537.36'))).toBe(null);
  expect(inApp(iphone('Version/17.5 Mobile/15E148 Safari/604.1'))).toBe(null);
  expect(inApp(iphone('CriOS/126.0 Mobile/15E148 Safari/604.1'))).toBe(null);
  expect(inApp(iphone('Mobile/15E148'), true)).toBe(null); // added to the home screen
  expect(inApp('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Version/17.5 Safari/605.1.15')).toBe(null);
});

it('keeps the whole invite in the address', () => {
  expect(outside('https://a.test/evenup/#/friend/x1', 'Chrome')).toBe('intent://a.test/evenup/#/friend/x1#Intent;scheme=https;package=com.android.chrome;end');
  expect(outside('https://a.test/evenup/#/friend/x1', 'Safari')).toBe('x-safari-https://a.test/evenup/#/friend/x1');
});

it('carries on where the browser blocks storage or has no clipboard', async () => {
  expect(stored(() => 'night')).toBe('night');
  expect(stored(() => undefined)).toBeNull();
  expect(stored(() => { throw new Error('SecurityError'); })).toBeNull();
  expect(await copyText('link')).toBe(false); // there is no clipboard here
});
