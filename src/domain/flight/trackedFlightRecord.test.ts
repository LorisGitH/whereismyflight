import { describe, expect, it } from 'vitest';
import type { Position } from '../aircraft/position.ts';
import type { FlightAnswer } from './flightAnswer.ts';
import { leg, utc } from './legFixtures.ts';
import type { LegStatus } from './leg.ts';
import type { TrackedFlight } from './trackedFlight.ts';
import {
  compareTrackedFlights,
  isOver,
  newTrackedFlightRecord,
  recordSnapshot,
  trackedFlightId,
  type TrackedFlightRecord,
} from './trackedFlightRecord.ts';

const AF1504: TrackedFlight = {
  flightNumber: { designator: 'AF', form: 'iata', number: 1504 },
  date: '2026-12-22',
};
const ADDED = utc('2026-12-21T18:00');

function answer(
  registration?: string,
  status: LegStatus = 'scheduled',
): FlightAnswer {
  const own = leg({
    id: 'af1504',
    from: 'CDG',
    to: 'NCE',
    departs: '2026-12-22T11:55',
    arrives: '2026-12-22T13:30',
    status,
    ...(status === 'landed' ? { actualArrival: '2026-12-22T13:41' } : {}),
  });
  return {
    operatingFlight: {
      leg: own,
      codeshare: false,
      ...(registration
        ? { assignment: { registration, aircraftType: 'A320' } }
        : {}),
    },
    legs: [own],
  };
}

const NOT_SEEN: Position = { kind: 'notSeen' };

function withSnapshot(
  registration?: string,
  status?: LegStatus,
): TrackedFlightRecord {
  return recordSnapshot(newTrackedFlightRecord(AF1504, ADDED), {
    fetchedAt: utc('2026-12-22T08:00'),
    flight: answer(registration, status),
    position: NOT_SEEN,
  });
}

describe('trackedFlightId', () => {
  it('names a Tracked Flight by its normalised number and date', () => {
    expect(trackedFlightId(AF1504)).toBe('AF1504:2026-12-22');
    expect(
      trackedFlightId({
        flightNumber: { designator: 'AF', form: 'iata', number: 1504 },
        date: '2026-12-23',
      }),
    ).toBe('AF1504:2026-12-23');
  });
});

describe('newTrackedFlightRecord', () => {
  it('starts with nothing but the Tracked Flight', () => {
    expect(newTrackedFlightRecord(AF1504, ADDED)).toEqual({
      id: 'AF1504:2026-12-22',
      trackedFlight: AF1504,
      addedAt: ADDED,
    });
  });
});

describe('recordSnapshot', () => {
  it('keeps the Snapshot and the Registration it shows', () => {
    const record = withSnapshot('F-GKXC');

    expect(record.snapshot?.fetchedAt).toBe(utc('2026-12-22T08:00'));
    expect(record.lastSeen).toEqual({
      registration: 'F-GKXC',
      at: utc('2026-12-22T08:00'),
    });
    expect(record.lastSwap).toBeUndefined();
  });

  it('records a Swap when the Registration changes', () => {
    const swapped = recordSnapshot(withSnapshot('F-GKXC'), {
      fetchedAt: utc('2026-12-22T09:12'),
      flight: answer('F-HEPB'),
    });

    expect(swapped.lastSwap).toEqual({
      from: 'F-GKXC',
      to: 'F-HEPB',
      at: utc('2026-12-22T09:12'),
    });
    expect(swapped.lastSeen).toEqual({
      registration: 'F-HEPB',
      at: utc('2026-12-22T09:12'),
    });
  });

  it('keeps the last Swap and Registration while the flight is Unassigned again', () => {
    const swapped = recordSnapshot(withSnapshot('F-GKXC'), {
      fetchedAt: utc('2026-12-22T09:12'),
      flight: answer('F-HEPB'),
    });
    const unassigned = recordSnapshot(swapped, {
      fetchedAt: utc('2026-12-22T09:30'),
      flight: answer(),
    });

    expect(unassigned.lastSwap).toEqual(swapped.lastSwap);
    expect(unassigned.lastSeen).toEqual(swapped.lastSeen);
    expect(unassigned.snapshot?.fetchedAt).toBe(utc('2026-12-22T09:30'));
  });
});

describe('isOver', () => {
  it('is over once the flight has landed', () => {
    expect(
      isOver(withSnapshot('F-GKXC', 'landed'), utc('2026-12-22T13:45')),
    ).toBe(true);
  });

  it('is over 24 h after the scheduled departure', () => {
    const record = withSnapshot('F-GKXC', 'departed');

    expect(isOver(record, utc('2026-12-23T11:55'))).toBe(false);
    expect(isOver(record, utc('2026-12-23T11:56'))).toBe(true);
  });

  it('is not over while the flight is still upcoming', () => {
    expect(isOver(withSnapshot('F-GKXC'), utc('2026-12-22T10:00'))).toBe(false);
  });

  it('without any data yet, waits 24 h after the latest departure possible on that date', () => {
    const record = newTrackedFlightRecord(AF1504, ADDED);

    // The date's last minute in the westernmost time zone (UTC−12) is 2026-12-23T11:59Z.
    expect(isOver(record, utc('2026-12-24T12:00'))).toBe(false);
    expect(isOver(record, utc('2026-12-24T12:01'))).toBe(true);
  });
});

describe('compareTrackedFlights', () => {
  it('orders by departure, then flight number', () => {
    const later = newTrackedFlightRecord(
      { ...AF1504, date: '2026-12-23' },
      ADDED,
    );
    const fetched = withSnapshot('F-GKXC');
    const sameDayNoData = newTrackedFlightRecord(
      {
        flightNumber: { designator: 'AF', form: 'iata', number: 1000 },
        date: '2026-12-22',
      },
      ADDED,
    );

    expect(
      [later, fetched, sameDayNoData]
        .sort(compareTrackedFlights)
        .map(({ id }) => id),
    ).toEqual(['AF1504:2026-12-22', 'AF1000:2026-12-22', 'AF1504:2026-12-23']);
  });
});
