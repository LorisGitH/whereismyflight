import { describe, expect, it } from 'vitest';
import { parseRegistration } from './aircraft.ts';

describe('parseRegistration', () => {
  it.each([
    ['F-HTYA', 'F-HTYA'],
    [' f-htya ', 'F-HTYA'],
    ['N12345', 'N12345'],
    ['9H-ABC', '9H-ABC'],
    ['JA123A', 'JA123A'],
  ])('reads %j as %s', (input, registration) => {
    expect(parseRegistration(input)).toBe(registration);
  });

  it.each(['', 'F', 'F HTYA', 'F-HTYA!', '-FHTYA', '../x', 'ABCDEFGHIJKL'])(
    'refuses %j',
    (input) => {
      expect(parseRegistration(input)).toBeUndefined();
    },
  );
});
