import type { Instant } from '../time.ts';

export interface Airport {
  /** IATA code when the airport has one (`CDG`), ICAO otherwise. */
  code: string;
  city: string;
  /** IANA time zone, e.g. `Europe/Paris`. */
  timeZone: string;
}

/**
 * The times the airline publishes for one end of a Leg: at the gate (out of the gate on
 * departure, in at the gate on arrival) when known, else on the runway.
 */
export interface AirlineTimes {
  scheduled: Instant;
  estimated?: Instant;
  actual?: Instant;
}

export type LegStatus =
  'scheduled' | 'departed' | 'landed' | 'cancelled' | 'diverted';

/** One flight of an Aircraft from one airport to another. */
export interface Leg {
  /** The Flight Data Provider's identifier for this Leg; opaque to the domain. */
  id: string;
  /** The Operating Flight's number, IATA form when known (e.g. `AF1504`), else ICAO. */
  flightNumber: string;
  origin: Airport;
  destination: Airport;
  departure: AirlineTimes;
  arrival: AirlineTimes;
  status: LegStatus;
}

/** Which of the Airline Times a value came from. */
export type AirlineTimeKind = keyof AirlineTimes;

/** The most reliable time known and where it came from: actual, else estimated, else scheduled. */
export function mostReliableTime(
  times: AirlineTimes,
): [AirlineTimeKind, Instant] {
  if (times.actual !== undefined) return ['actual', times.actual];
  if (times.estimated !== undefined) return ['estimated', times.estimated];
  return ['scheduled', times.scheduled];
}

/** The most reliable time known: actual, else estimated, else scheduled. */
export function bestTime(times: AirlineTimes): Instant {
  return mostReliableTime(times)[1];
}
