import type { Airport, Leg, LegStatus } from './leg.ts';

/** Airports and Legs for tests. Not used by the app. */
export const AIRPORTS = {
  CDG: { code: 'CDG', city: 'Paris', timeZone: 'Europe/Paris' },
  LIS: { code: 'LIS', city: 'Lisbon', timeZone: 'Europe/Lisbon' },
  NCE: { code: 'NCE', city: 'Nice', timeZone: 'Europe/Paris' },
  MAD: { code: 'MAD', city: 'Madrid', timeZone: 'Europe/Madrid' },
  JFK: { code: 'JFK', city: 'New York', timeZone: 'America/New_York' },
} satisfies Record<string, Airport>;

export type AirportCode = keyof typeof AIRPORTS;

/** An Instant from a UTC time written `2026-12-22T14:05`. */
export function utc(time: string): number {
  return Date.parse(`${time}Z`);
}

export interface LegSpec {
  id: string;
  /** `AFR<id>` when absent. */
  flightNumber?: string;
  from: AirportCode;
  to: AirportCode;
  /** Scheduled departure and arrival, UTC, `2026-12-22T14:05`. */
  departs: string;
  arrives: string;
  status?: LegStatus;
  estimatedDeparture?: string;
  estimatedArrival?: string;
  actualDeparture?: string;
  actualArrival?: string;
}

export function leg(spec: LegSpec): Leg {
  const at = (time: string | undefined) =>
    time === undefined ? {} : { estimated: utc(time) };
  const actual = (time: string | undefined) =>
    time === undefined ? {} : { actual: utc(time) };
  return {
    id: spec.id,
    flightNumber: spec.flightNumber ?? `AFR${spec.id}`,
    origin: AIRPORTS[spec.from],
    destination: AIRPORTS[spec.to],
    departure: {
      scheduled: utc(spec.departs),
      ...at(spec.estimatedDeparture),
      ...actual(spec.actualDeparture),
    },
    arrival: {
      scheduled: utc(spec.arrives),
      ...at(spec.estimatedArrival),
      ...actual(spec.actualArrival),
    },
    status: spec.status ?? 'scheduled',
  };
}
