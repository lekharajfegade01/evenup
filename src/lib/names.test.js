import { describe, expect, it } from 'vitest';
import { asYou, verb, isSelf } from './names.js';

it('spots the signed-in person by full name, first name or "me"', () => {
  for (const typed of ['Asha Rao', ' asha  rao ', 'ASHA', 'me', 'You']) expect(isSelf(typed, 'Asha Rao')).toBe(true);
  for (const typed of ['Asha K', 'Rao', 'Ash', 'Sam', '']) expect(isSelf(typed, 'Asha Rao')).toBe(false);
  expect(isSelf('Ashu', 'Asha Rao', 'Ashu')).toBe(true);
});

describe('your own name', () => {
  it('never says "Me (you)", and keeps the grammar right', () => {
    expect(asYou('Me')).toBe('You');
    expect(asYou('Asha')).toBe('Asha (you)');
    expect(verb('You', 'pay')).toBe('pay');
    expect(verb('Asha (you)', 'pay')).toBe('pays');
    expect(verb('You and Asha', 'pay', ['a', 'b'])).toBe('pay');
  });
});
