import { expect, it } from 'vitest';
import { byScene, sceneLabel, sceneOf } from './scenes.js';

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

it('puts groups under their scene, keeping their order', () => {
  const groups = [{ name: 'Goa' }, { name: 'Ravi and Asha' }, { name: 'Goa food trip', scene: 'food' }, { name: 'Krabi' }];
  expect(byScene(groups).map(([label, list]) => [label, list.map((g) => g.name)])).toEqual([
    ['Beach', ['Goa', 'Krabi']], ['Other', ['Ravi and Asha']], ['Food', ['Goa food trip']],
  ]);
});
