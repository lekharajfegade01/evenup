import { expect, it } from 'vitest';
import { isSelf } from './names.js';

it('spots the signed-in person by full name, first name or "me"', () => {
  for (const typed of ['Asha Rao', ' asha  rao ', 'ASHA', 'me', 'You']) expect(isSelf(typed, 'Asha Rao')).toBe(true);
  for (const typed of ['Asha K', 'Rao', 'Ash', 'Sam', '']) expect(isSelf(typed, 'Asha Rao')).toBe(false);
  expect(isSelf('Ashu', 'Asha Rao', 'Ashu')).toBe(true);
});
