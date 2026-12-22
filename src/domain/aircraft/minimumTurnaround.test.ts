import { describe, expect, it } from 'vitest';
import { minimumTurnaround } from './minimumTurnaround.ts';

describe('minimumTurnaround', () => {
  it.each([
    ['A20N', 'A320neo', 35],
    ['B738', '737-800', 35],
    ['A318', 'A318', 35],
    ['AT76', 'ATR 72-600', 25],
    ['E190', 'E190', 25],
    ['B789', '787-9', 75],
    ['A359', 'A350-900', 75],
  ])('knows %s (%s): %i min', (aircraftType, name, minutes) => {
    expect(minimumTurnaround(aircraftType)).toEqual({
      aircraftType,
      name,
      minutes,
      known: true,
    });
  });

  it('reads the designator case-insensitively', () => {
    expect(minimumTurnaround(' a20n ').name).toBe('A320neo');
  });

  it('assumes a narrowbody for a type it does not know', () => {
    expect(minimumTurnaround('ZZZZ')).toEqual({
      aircraftType: 'ZZZZ',
      name: 'ZZZZ',
      minutes: 35,
      known: false,
    });
  });
});
