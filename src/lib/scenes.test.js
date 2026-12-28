import { describe, expect, it } from 'vitest';
import { byType, sceneFor, typeOf, sceneLabel, sceneOf } from './scenes.js';

it('guesses a scene from the group name', () => {
  const guess = (name) => sceneOf({ name });
  expect(guess('GOA 2026')).toBe('beach');
  expect(guess('Goa road trip')).toBe('beach');
  expect(guess('Mumbai flat')).toBe('home');
  expect(guess('Flatmates')).toBe('home');
  expect(guess('Manali with friends')).toBe('snow');
  expect(guess('Leh bike trip')).toBe('mountain');
  expect(guess('Weekend trips')).toBe('road');
  expect(guess('Office lunch')).toBe('food');
  expect(guess('Ravi and Asha')).toBe(null);
  expect(guess('Goal setters')).toBe(null); // not Goa
  expect(guess('Jaipur and Udaipur')).toBe('desert');
  expect(guess('Port Blair')).toBe('beach');
  expect(guess('NewYork 2027')).toBe('city');
  expect(guess('Kuala Lumpur')).toBe('city');
  expect(guess('Manali trek')).toBe('snow'); // a place or thing earlier in the list wins
});

it('lets a choice win over the guess', () => {
  expect(sceneOf({ name: 'Goa', scene: 'city' })).toBe('city');
  expect(sceneOf({ name: 'Goa', scene: 'none' })).toBe(null);
  expect(sceneOf({ name: 'Goa', scene: 'auto' })).toBe('beach');
  expect(sceneOf({ name: 'Goa', scene: 'toString' })).toBe('beach');
});

it('names each choice', () => {
  expect(['beach', 'none', 'auto', undefined].map(sceneLabel)).toEqual(['Beach', 'None', 'Match the name', 'Match the name']);
});

it('puts groups under their type, keeping their order', () => {
  const groups = [{ name: 'Pune flat' }, { name: 'Goa' }, { name: 'Office lunch', kind: 'flat' }, { name: 'Krabi' }];
  expect(byType(groups).map(([label, list]) => [label, list.map((g) => g.name)])).toEqual([
    ['Trips & events', ['Goa', 'Krabi']], ['Monthly expenses', ['Pune flat', 'Office lunch']],
  ]);
  expect(byType([{ name: 'Goa' }]).map(([label]) => label)).toEqual(['Trips & events']);
});

describe('typeOf', () => {
  it('keeps what was chosen, and goes by the picture otherwise', () => {
    expect(typeOf({ name: 'Pune flat' })).toBe('flat');
    expect(typeOf({ name: 'Family trip', kind: 'trip' })).toBe('trip');
    expect(typeOf({ name: 'Bachelors 302', kind: 'flat' })).toBe('flat');
    expect(typeOf({ name: 'Goa' })).toBe('trip');
  });
  it('picks a picture only when the name would mislead', () => {
    expect(sceneFor('flat', 'Bachelors 302')).toBe('home');
    expect(sceneFor('flat', 'Goa house')).toBe('home');
    expect(sceneFor('flat', 'Pune flat')).toBeUndefined();
    expect(sceneFor('trip', 'Family trip')).toBe('road');
    expect(sceneFor('trip', 'Goa')).toBeUndefined();
  });
});
