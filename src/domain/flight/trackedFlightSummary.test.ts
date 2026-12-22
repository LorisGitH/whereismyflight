import { describe, expect, it } from 'vitest';
import { leg, utc } from './legFixtures.ts';
import type { FlightAnswer } from './flightAnswer.ts';
import type { LegStatus } from './leg.ts';
import {
  newTrackedFlightRecord,
  recordSnapshot,
  type TrackedFlightRecord,
} from './trackedFlightRecord.ts';
import { summarizeTrackedFlight } from './trackedFlightSummary.ts';

const NOW = utc('2026-12-22T10:00');
const AF1504 = {
  flightNumber: { designator: 'AF', form: 'iata', number: 1504 },
  date: '2026-12-22',
} as const;

const inbound = (estimatedArrival?: string) =>
  leg({
    id: 'inbound',
    from: 'LIS',
    to: 'CDG',
    departs: '2026-12-22T10:30',
    arrives: '2026-12-22T13:00',
    ...(estimatedArrival ? { estimatedArrival } : {}),
  });
const own = (status: LegStatus = 'scheduled') =>
  leg({
    id: 'own',
    from: 'CDG',
    to: 'NCE',
    departs: '2026-12-22T13:30',
    arrives: '2026-12-22T15:00',
    status,
  });

function fetched(flight: FlightAnswer): TrackedFlightRecord {
  return recordSnapshot(newTrackedFlightRecord(AF1504, NOW), {
    fetchedAt: NOW,
    flight,
  });
}

const assigned = (
  legs: FlightAnswer['legs'],
  status?: LegStatus,
): FlightAnswer => ({
  operatingFlight: {
    leg: own(status),
    codeshare: false,
    assignment: { registration: 'F-GKXC', aircraftType: 'A20N' },
  },
  legs,
});

const airlineTimes = {
  departure: utc('2026-12-22T13:30'),
  departureSource: 'scheduled',
  arrival: utc('2026-12-22T15:00'),
  arrivalSource: 'scheduled',
  delayMinutes: 0,
} as const;

describe('summarizeTrackedFlight', () => {
  it('says a flight beyond the Lookahead Window is not looked up yet', () => {
    const later = newTrackedFlightRecord(
      { ...AF1504, date: '2026-12-30' },
      NOW,
    );

    expect(summarizeTrackedFlight(later, NOW)).toEqual({
      kind: 'beyondLookahead',
    });
  });

  it('says a flight without a Snapshot has not been looked up', () => {
    expect(
      summarizeTrackedFlight(newTrackedFlightRecord(AF1504, NOW), NOW),
    ).toEqual({
      kind: 'notFetched',
    });
  });

  it('says an Unassigned flight has no plane yet, with its route', () => {
    const record = fetched({
      operatingFlight: { leg: own(), codeshare: false },
      legs: [own()],
    });

    expect(summarizeTrackedFlight(record, NOW)).toEqual({
      kind: 'unassigned',
      leg: own(),
      times: airlineTimes,
    });
  });

  it('gives the plane and the Predicted Departure and Arrival', () => {
    const record = fetched(assigned([inbound('2026-12-22T13:05'), own()]));

    expect(summarizeTrackedFlight(record, NOW)).toEqual({
      kind: 'assigned',
      leg: own(),
      registration: 'F-GKXC',
      times: {
        departure: utc('2026-12-22T13:40'),
        departureSource: 'predicted',
        arrival: utc('2026-12-22T15:10'),
        arrivalSource: 'predicted',
        delayMinutes: 10,
      },
    });
  });

  it('falls back to the Airline Times without an Inbound Leg', () => {
    const record = fetched(assigned([own()]));

    expect(summarizeTrackedFlight(record, NOW)).toEqual({
      kind: 'assigned',
      leg: own(),
      registration: 'F-GKXC',
      times: airlineTimes,
    });
  });

  it('says a cancelled flight is cancelled', () => {
    const record = fetched(assigned([own('cancelled')], 'cancelled'));

    expect(summarizeTrackedFlight(record, NOW)).toEqual({
      kind: 'cancelled',
      leg: own('cancelled'),
    });
  });
});
