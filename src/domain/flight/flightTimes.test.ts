import { describe, expect, it } from 'vitest';
import { flightTimes } from './flightTimes.ts';
import { leg, utc } from './legFixtures.ts';
import { predictDeparture } from './prediction.ts';
import { buildRotation } from './rotation.ts';

const inbound = leg({
  id: 'inbound',
  from: 'LIS',
  to: 'CDG',
  departs: '2026-12-22T11:30',
  arrives: '2026-12-22T13:50',
  estimatedArrival: '2026-12-22T14:05',
});
const tracked = leg({
  id: 'tracked',
  from: 'CDG',
  to: 'NCE',
  departs: '2026-12-22T14:30',
  arrives: '2026-12-22T16:00',
  estimatedArrival: '2026-12-22T16:05',
});

function prediction() {
  const built = buildRotation([inbound, tracked], 'tracked');
  if (!built.ok) throw new Error(built.error);
  return predictDeparture(built.rotation, 'A20N');
}

describe('flightTimes', () => {
  it('gives the Predicted Departure and Arrival in the Predicted Time View', () => {
    expect(flightTimes(tracked, prediction(), 'predicted')).toEqual({
      departure: utc('2026-12-22T14:40'),
      departureSource: 'predicted',
      arrival: utc('2026-12-22T16:10'),
      arrivalSource: 'predicted',
      delayMinutes: 10,
    });
  });

  it('gives the most reliable Airline Times in the Airline Time View', () => {
    expect(flightTimes(tracked, prediction(), 'airline')).toEqual({
      departure: utc('2026-12-22T14:30'),
      departureSource: 'scheduled',
      arrival: utc('2026-12-22T16:05'),
      arrivalSource: 'estimated',
      delayMinutes: 0,
    });
  });

  it('falls back to the Airline Times without a prediction', () => {
    const late = leg({
      id: 'late',
      from: 'CDG',
      to: 'NCE',
      departs: '2026-12-22T14:30',
      arrives: '2026-12-22T16:00',
      actualDeparture: '2026-12-22T14:52',
      status: 'departed',
    });

    expect(
      flightTimes(
        late,
        { kind: 'unavailable', reason: 'alreadyDeparted' },
        'predicted',
      ),
    ).toEqual({
      departure: utc('2026-12-22T14:52'),
      departureSource: 'actual',
      arrival: utc('2026-12-22T16:00'),
      arrivalSource: 'scheduled',
      delayMinutes: 22,
    });
    expect(flightTimes(late, undefined, 'predicted').departureSource).toBe(
      'actual',
    );
  });
});
