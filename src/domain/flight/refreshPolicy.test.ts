import { describe, expect, it } from 'vitest';
import type { LegStatus } from './leg.ts';
import { leg, utc } from './legFixtures.ts';
import {
  isRefreshable,
  isStale,
  refreshDelay,
  stopsRefreshing,
} from './refreshPolicy.ts';
import {
  newTrackedFlightRecord,
  recordSnapshot,
  type TrackedFlightRecord,
} from './trackedFlightRecord.ts';

const NOW = utc('2026-12-22T10:00');
const AF1504 = {
  flightNumber: { designator: 'AF', form: 'iata', number: 1504 },
  date: '2026-12-22',
} as const;

function fetched(
  at: string,
  status: LegStatus = 'scheduled',
): TrackedFlightRecord {
  const own = leg({
    id: 'own',
    from: 'CDG',
    to: 'NCE',
    departs: '2026-12-22T13:30',
    arrives: '2026-12-22T15:00',
    status,
  });
  return recordSnapshot(newTrackedFlightRecord(AF1504, NOW), {
    fetchedAt: utc(at),
    flight: { operatingFlight: { leg: own, codeshare: false }, legs: [own] },
  });
}

describe('isRefreshable', () => {
  it('refreshes a flight within the Lookahead Window that has not left', () => {
    expect(isRefreshable(newTrackedFlightRecord(AF1504, NOW), NOW)).toBe(true);
    expect(isRefreshable(fetched('2026-12-22T09:00'), NOW)).toBe(true);
  });

  it('does not refresh a flight beyond the Lookahead Window', () => {
    expect(
      isRefreshable(
        newTrackedFlightRecord({ ...AF1504, date: '2026-12-30' }, NOW),
        NOW,
      ),
    ).toBe(false);
  });

  it.each(['departed', 'landed', 'cancelled', 'diverted'] as const)(
    'stops refreshing a flight that is %s',
    (status) => {
      expect(isRefreshable(fetched('2026-12-22T09:00', status), NOW)).toBe(
        false,
      );
    },
  );
});

describe('isStale', () => {
  it('is stale without a Snapshot, or once it is 5 minutes old', () => {
    expect(isStale(newTrackedFlightRecord(AF1504, NOW), NOW)).toBe(true);
    expect(isStale(fetched('2026-12-22T09:56'), NOW)).toBe(false);
    expect(isStale(fetched('2026-12-22T09:55'), NOW)).toBe(true);
  });
});

describe('refreshDelay', () => {
  it('waits 5 minutes, doubling after each failure up to 30 minutes', () => {
    expect([0, 1, 2, 3, 4].map(refreshDelay)).toEqual([
      5 * 60_000,
      10 * 60_000,
      20 * 60_000,
      30 * 60_000,
      30 * 60_000,
    ]);
  });
});

describe('stopsRefreshing', () => {
  it.each(['accessDenied', 'beyondLookahead', 'invalid'] as const)(
    'stops on %s',
    (error) => {
      expect(stopsRefreshing({ error })).toBe(true);
    },
  );

  it('stops when the Monthly Budget is used up', () => {
    expect(
      stopsRefreshing({ error: 'budgetReached', until: '2027-01-01' }),
    ).toBe(true);
  });

  it.each([
    'unreachable',
    'providerBusy',
    'providerUnavailable',
    'flightNotFound',
  ] as const)('keeps trying, more slowly, on %s', (error) => {
    expect(stopsRefreshing({ error })).toBe(false);
  });
});
