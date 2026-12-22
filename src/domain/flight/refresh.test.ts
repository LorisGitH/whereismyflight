import { describe, expect, it } from 'vitest';
import type { Position } from '../aircraft/position.ts';
import type { ProxyApi, ProxyResult } from '../proxyApi.ts';
import type { FlightAnswer } from './flightAnswer.ts';
import { leg, utc } from './legFixtures.ts';
import {
  createTrackedFlightRefresher,
  refreshTrackedFlight,
} from './refresh.ts';
import type { TrackedFlightRepository } from './trackedFlightRepository.ts';
import {
  newTrackedFlightRecord,
  type TrackedFlightRecord,
} from './trackedFlightRecord.ts';

const NOW = utc('2026-12-22T10:00');
const AF1504 = {
  flightNumber: { designator: 'AF', form: 'iata', number: 1504 },
  date: '2026-12-22',
} as const;
const own = leg({
  id: 'own',
  from: 'CDG',
  to: 'NCE',
  departs: '2026-12-22T13:30',
  arrives: '2026-12-22T15:00',
});
const AIRBORNE: Position = {
  kind: 'airborne',
  seenAt: NOW,
  latitude: 45,
  longitude: 2,
  altitudeFeet: 35000,
  groundSpeedKnots: 450,
};

const answer = (registration?: string): FlightAnswer => ({
  operatingFlight: {
    leg: own,
    codeshare: false,
    ...(registration
      ? { assignment: { registration, aircraftType: 'A20N' } }
      : {}),
  },
  legs: [own],
});

function setUp(
  flight: ProxyResult<FlightAnswer>,
  position: ProxyResult<Position> = { ok: true, value: AIRBORNE },
) {
  const calls: string[] = [];
  const saved: TrackedFlightRecord[] = [];
  const proxy: ProxyApi = {
    checkAccessCode: () => Promise.resolve('valid'),
    fetchFlight: (code, tracked) => {
      calls.push(`flight ${code} ${String(tracked.flightNumber.number)}`);
      return Promise.resolve(flight);
    },
    fetchPosition: (code, registration) => {
      calls.push(`position ${code} ${registration}`);
      return Promise.resolve(position);
    },
    fetchBudget: () =>
      Promise.resolve({ ok: false, error: 'providerUnavailable' }),
  };
  const repository = {
    save: (record: TrackedFlightRecord) => {
      saved.push(record);
      return Promise.resolve();
    },
  } as Pick<TrackedFlightRepository, 'save'> as TrackedFlightRepository;
  const refresh = (record = newTrackedFlightRecord(AF1504, NOW)) =>
    refreshTrackedFlight({
      record,
      proxy,
      repository,
      accessCode: 'code',
      now: () => NOW,
    });
  return { refresh, calls, saved };
}

describe('refreshTrackedFlight', () => {
  it('fetches the flight and the plane’s Position, and saves the Snapshot', async () => {
    const { refresh, calls, saved } = setUp({
      ok: true,
      value: answer('F-GKXC'),
    });

    const { record, problem } = await refresh();

    expect(problem).toBeUndefined();
    expect(calls).toEqual(['flight code 1504', 'position code F-GKXC']);
    expect(record.snapshot).toEqual({
      fetchedAt: NOW,
      flight: answer('F-GKXC'),
      position: AIRBORNE,
    });
    expect(record.lastSeen).toEqual({ registration: 'F-GKXC', at: NOW });
    expect(saved).toEqual([record]);
  });

  it('does not ask for a Position while the flight is Unassigned', async () => {
    const { refresh, calls } = setUp({ ok: true, value: answer() });

    const { record } = await refresh();

    expect(calls).toEqual(['flight code 1504']);
    expect(record.snapshot?.position).toBeUndefined();
  });

  it('keeps the flight data when only the Position fails', async () => {
    const { refresh, saved } = setUp(
      { ok: true, value: answer('F-GKXC') },
      { ok: false, error: 'providerBusy' },
    );

    const { record, problem } = await refresh();

    expect(problem).toBeUndefined();
    expect(record.snapshot?.position).toBeUndefined();
    expect(saved).toHaveLength(1);
  });

  it('reports a problem and keeps the previous Snapshot', async () => {
    const { refresh, saved } = setUp({
      ok: false,
      error: 'budgetReached',
      until: '2027-01-01',
    });
    const before = newTrackedFlightRecord(AF1504, NOW);

    const result = await refresh(before);

    expect(result).toEqual({
      record: before,
      problem: { error: 'budgetReached', until: '2027-01-01' },
    });
    expect(saved).toEqual([]);
  });

  it('does not ask the Proxy about a flight beyond the Lookahead Window', async () => {
    const { refresh, calls } = setUp({ ok: true, value: answer('F-GKXC') });

    const { problem } = await refresh(
      newTrackedFlightRecord({ ...AF1504, date: '2026-12-30' }, NOW),
    );

    expect(problem).toEqual({ error: 'beyondLookahead' });
    expect(calls).toEqual([]);
  });
});

describe('createTrackedFlightRefresher', () => {
  it('shares one lookup between simultaneous refreshes of the same flight', async () => {
    let calls = 0;
    const proxy: ProxyApi = {
      checkAccessCode: () => Promise.resolve('valid'),
      fetchFlight: () => {
        calls += 1;
        return Promise.resolve({ ok: true, value: answer() });
      },
      fetchPosition: () => Promise.resolve({ ok: true, value: AIRBORNE }),
      fetchBudget: () =>
        Promise.resolve({ ok: false, error: 'providerUnavailable' }),
    };
    const repository = { save: () => Promise.resolve() } as Pick<
      TrackedFlightRepository,
      'save'
    > as TrackedFlightRepository;
    const refresher = createTrackedFlightRefresher({
      proxy,
      repository,
      accessCode: 'code',
      now: () => NOW,
    });
    const record = newTrackedFlightRecord(AF1504, NOW);

    const [first, second] = await Promise.all([
      refresher.refresh(record),
      refresher.refresh(record),
    ]);
    expect(calls).toBe(1);
    expect(second).toBe(first);

    await refresher.refresh(record);
    expect(calls).toBe(2);
  });
});
