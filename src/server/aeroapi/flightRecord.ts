import type {
  AircraftType,
  Registration,
} from '../../domain/aircraft/aircraft.ts';
import type {
  AirlineTimes,
  Airport,
  Leg,
  LegStatus,
} from '../../domain/flight/leg.ts';
import type { Instant } from '../../domain/time.ts';

/**
 * One AeroAPI flight in domain terms. This module is the only place that knows AeroAPI's
 * field names (see docs/research/flight-data-sources.md).
 */
export interface FlightRecord {
  leg: Leg;
  /** Absent while the flight is Unassigned. */
  registration?: Registration;
  /** The planned Aircraft Type, often known before the Registration. */
  aircraftType?: AircraftType;
  /** The operating airline's codes, to tell a Codeshare from the operator's own number. */
  operator: { iata?: string; icao?: string };
}

type Fields = Partial<Record<string, unknown>>;

/** Reads one raw AeroAPI flight; `undefined` when it lacks what a Leg needs. */
export function readFlightRecord(raw: unknown): FlightRecord | undefined {
  if (!isFields(raw)) return undefined;
  const id = text(raw.fa_flight_id);
  const flightNumber = text(raw.ident_iata) ?? text(raw.ident);
  const origin = readAirport(raw.origin);
  const destination = readAirport(raw.destination);
  // Gate times when known, else runway times: AeroAPI often lacks one or the other.
  const departure = airlineTimes(raw, 'out', 'off');
  const arrival = airlineTimes(raw, 'in', 'on');
  if (
    !id ||
    !flightNumber ||
    !origin ||
    !destination ||
    !departure ||
    !arrival
  ) {
    return undefined;
  }

  const registration = text(raw.registration);
  const aircraftType = text(raw.aircraft_type);
  const operatorIata = text(raw.operator_iata);
  const operatorIcao = text(raw.operator_icao);
  return {
    leg: {
      id,
      flightNumber,
      origin,
      destination,
      departure,
      arrival,
      status: status(raw, departure, arrival),
    },
    ...(registration ? { registration } : {}),
    ...(aircraftType ? { aircraftType } : {}),
    operator: {
      ...(operatorIata ? { iata: operatorIata } : {}),
      ...(operatorIcao ? { icao: operatorIcao } : {}),
    },
  };
}

function airlineTimes(
  raw: Fields,
  gate: 'out' | 'in',
  runway: 'off' | 'on',
): AirlineTimes | undefined {
  const time = (kind: string) =>
    instant(raw[`${kind}_${gate}`]) ?? instant(raw[`${kind}_${runway}`]);
  const estimated = time('estimated');
  const actual = time('actual');
  const scheduled = time('scheduled') ?? estimated ?? actual;
  if (scheduled === undefined) return undefined;
  return {
    scheduled,
    ...(estimated === undefined ? {} : { estimated }),
    ...(actual === undefined ? {} : { actual }),
  };
}

/** From the flags and times: `status` itself is free text in the account's language. */
function status(
  raw: Fields,
  departure: AirlineTimes,
  arrival: AirlineTimes,
): LegStatus {
  if (raw.cancelled === true) return 'cancelled';
  if (raw.diverted === true) return 'diverted';
  if (arrival.actual !== undefined) return 'landed';
  if (departure.actual !== undefined) return 'departed';
  return 'scheduled';
}

function readAirport(raw: unknown): Airport | undefined {
  if (!isFields(raw)) return undefined;
  const code = text(raw.code_iata) ?? text(raw.code_icao) ?? text(raw.code);
  if (!code) return undefined;
  return {
    code,
    city: text(raw.city) ?? text(raw.name) ?? code,
    timeZone: text(raw.timezone) ?? 'UTC',
  };
}

function isFields(value: unknown): value is Fields {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function text(value: unknown): string | undefined {
  return typeof value === 'string' && value.trim() !== ''
    ? value.trim()
    : undefined;
}

function instant(value: unknown): Instant | undefined {
  if (typeof value !== 'string') return undefined;
  const parsed = Date.parse(value);
  return Number.isNaN(parsed) ? undefined : parsed;
}
