import { describe, expect, it } from 'vitest';
import { parseTrackedFlight } from './trackedFlight.ts';

describe('parseTrackedFlight', () => {
  it('pairs a Ticketed Flight Number with its departure date', () => {
    expect(
      parseTrackedFlight({ flightNumber: 'af 1234', date: '2026-12-24' }),
    ).toEqual({
      ok: true,
      value: {
        flightNumber: { designator: 'AF', form: 'iata', number: 1234 },
        date: '2026-12-24',
      },
    });
  });

  it('reports what is wrong with each field', () => {
    expect(
      parseTrackedFlight({ flightNumber: 'AF', date: '2026-02-30' }),
    ).toEqual({
      ok: false,
      errors: { flightNumber: 'missingNumber', date: 'invalidDate' },
    });
  });

  it('requires a date', () => {
    expect(parseTrackedFlight({ flightNumber: 'AF1234', date: '' })).toEqual({
      ok: false,
      errors: { date: 'empty' },
    });
  });
});
