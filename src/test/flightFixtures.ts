import type { Position } from '../domain/aircraft/position';
import type { FlightAnswer } from '../domain/flight/flightAnswer';
import { leg } from '../domain/flight/legFixtures';
import type { Leg } from '../domain/flight/leg';
import type { TrackedFlight } from '../domain/flight/trackedFlight';

export const AF1504: TrackedFlight = {
  flightNumber: { designator: 'AF', form: 'iata', number: 1504 },
  date: '2026-12-22',
};

/** The plane's first flight of the day: Paris → Lisbon, landed. */
export const AF7520 = leg({
  id: '7520',
  flightNumber: 'AF7520',
  from: 'CDG',
  to: 'LIS',
  departs: '2026-12-22T07:00',
  arrives: '2026-12-22T09:30',
  actualDeparture: '2026-12-22T07:03',
  actualArrival: '2026-12-22T09:35',
  status: 'landed',
});

/** The Inbound Leg: Lisbon → Paris, in the air, expected 5 minutes late (14:05 in Paris). */
export const AF7521 = leg({
  id: '7521',
  flightNumber: 'AF7521',
  from: 'LIS',
  to: 'CDG',
  departs: '2026-12-22T10:30',
  arrives: '2026-12-22T13:00',
  actualDeparture: '2026-12-22T10:41',
  estimatedArrival: '2026-12-22T13:05',
  status: 'departed',
});

/** The Tracked Flight: Paris → Nice, scheduled 14:30 in Paris. */
export const OWN_LEG = leg({
  id: '1504',
  flightNumber: 'AF1504',
  from: 'CDG',
  to: 'NCE',
  departs: '2026-12-22T13:30',
  arrives: '2026-12-22T15:00',
});

export function assignedAnswer(
  registration = 'F-GKXC',
  legs: Leg[] = [AF7520, AF7521, OWN_LEG],
): FlightAnswer {
  return {
    operatingFlight: {
      leg: OWN_LEG,
      codeshare: false,
      assignment: { registration, aircraftType: 'A20N' },
      plannedAircraftType: 'A20N',
    },
    legs,
  };
}

export function unassignedAnswer(): FlightAnswer {
  return {
    operatingFlight: {
      leg: OWN_LEG,
      codeshare: false,
      plannedAircraftType: 'A318',
    },
    legs: [OWN_LEG],
  };
}

export const AIRBORNE_INBOUND: Position = {
  kind: 'airborne',
  seenAt: Date.parse('2026-12-22T09:59:30Z'),
  latitude: 44.1,
  longitude: -3.2,
  altitudeFeet: 36000,
  groundSpeedKnots: 460,
};
