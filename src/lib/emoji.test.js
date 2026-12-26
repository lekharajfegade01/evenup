import { expect, test } from 'vitest';
import { emojiFor } from './emoji.js';

test('picks a picture from whole words only', () => {
  expect(emojiFor('Dinner at Beach Bistro')).toBe('🍽️');
  expect(emojiFor('Villa Stay & Airbnb')).toBe('🏠');
  expect(emojiFor('Fuel & Tolls')).toBe('⛽');
  expect(emojiFor('Movie tickets')).toBe('🎟️');
  expect(emojiFor('Carpet')).toBe('🧾');
  expect(emojiFor('')).toBe('🧾');
});
