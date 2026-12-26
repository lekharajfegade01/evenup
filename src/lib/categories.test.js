import { expect, test } from 'vitest';
import { categoryOf, emojiFor } from './categories.js';

test('picks a picture and a category from whole words only', () => {
  const both = (desc) => [emojiFor({ desc }), categoryOf({ desc })];
  expect(both('Dinner at Beach Bistro')).toEqual(['🍽️', 'food']);
  expect(both('Villa Stay & Airbnb')).toEqual(['🏠', 'stay']);
  expect(both('Bike rent')).toEqual(['🚕', 'travel']);
  expect(both('Fuel & Tolls')).toEqual(['⛽', 'travel']);
  expect(both('Movie tickets')).toEqual(['🎟️', 'fun']);
  expect(both('Carpet')).toEqual(['🧾', 'other']);
  expect(both('')).toEqual(['🧾', 'other']);
});

test('a chosen category wins over the guess', () => {
  expect(categoryOf({ desc: 'Dinner', category: 'fun' })).toBe('fun');
  expect(emojiFor({ desc: 'Dinner', category: 'fun' })).toBe('🎟️');
  expect(emojiFor({ desc: 'Chai', category: 'food' })).toBe('☕');
  expect(categoryOf({ desc: 'Dinner', category: 'constructor' })).toBe('food'); // unknown, so guessed
});
