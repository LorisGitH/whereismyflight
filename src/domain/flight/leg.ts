import type { Instant } from '../time';

export interface Airport {
  /** IATA code when the airport has one (`CDG`), ICAO otherwise. */
  code: string;
  city: string;
  /** IANA time zone, e.g. `Europe/Paris`. */
  timeZone: string;
}

/**
 * The times the airline publishes for one end of a Leg, at the gate (out of the gate on
 * departure, in at the gate on arrival).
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
  /** The Operating Flight's number, as the operating airline flies it (e.g. `AFR1234`). */
  flightNumber: string;
  origin: Airport;
  destination: Airport;
  departure: AirlineTimes;
  arrival: AirlineTimes;
  status: LegStatus;
}

/** The most reliable time known: actual, else estimated, else scheduled. */
export function bestTime({
  actual,
  estimated,
  scheduled,
}: AirlineTimes): Instant {
  return actual ?? estimated ?? scheduled;
}
