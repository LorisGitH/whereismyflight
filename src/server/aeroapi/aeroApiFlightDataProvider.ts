import type { Registration } from '../../domain/aircraft/aircraft.ts';
import type {
  FlightDataProvider,
  OperatingFlightLookup,
} from '../../domain/flight/flightDataProvider.ts';
import type { Leg } from '../../domain/flight/leg.ts';
import { LOOKAHEAD_DAYS } from '../../domain/flight/lookahead.ts';
import {
  formatTicketedFlightNumber,
  type TicketedFlightNumber,
} from '../../domain/flight/ticketedFlightNumber.ts';
import { localDate, type Instant } from '../../domain/time.ts';
import { ProviderError } from '../providerError.ts';
import type { Upstream } from '../upstream.ts';
import {
  AEROAPI_COST_PER_RESULT_SET_USD,
  AeroApiError,
  type AeroApiClient,
  type FlightsQuery,
} from './aeroApiClient.ts';
import { readFlightRecord, type FlightRecord } from './flightRecord.ts';

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;

/** Answers are reused this long: the app refreshes about every 5 minutes. */
const TTL_MS = 5 * MINUTE;
/** A Rotation starts after a ground stop of over 6 h, so 30 h back holds any of them. */
const ROTATION_LOOKBACK_MS = 30 * HOUR;
/**
 * Local dates run from UTC−12 to UTC+14, so a local day D lies within D 00:00 UTC − 14 h
 * and D 24:00 UTC + 12 h.
 */
const EARLIEST_OFFSET_MS = 14 * HOUR;
const LATEST_OFFSET_MS = 12 * HOUR;

/** FlightDataProvider on FlightAware AeroAPI (ADR 0003). */
export function createAeroApiFlightDataProvider(options: {
  client: AeroApiClient;
  upstream: Upstream;
  now: () => Instant;
}): FlightDataProvider {
  const { client, upstream, now } = options;

  /** AeroAPI refuses an end bound more than 2 days ahead; keep a minute's margin. */
  const latestEnd = () => now() + LOOKAHEAD_DAYS * 24 * HOUR - MINUTE;

  const records = async (key: string, ident: string, query: FlightsQuery) => {
    const raw = await upstream.call(
      { key, costUsd: AEROAPI_COST_PER_RESULT_SET_USD, ttlMs: TTL_MS },
      () => client.flights(ident, { ...query, maxPages: 1 }),
    );
    return raw.flatMap((flight) => readFlightRecord(flight) ?? []);
  };

  return {
    findOperatingFlight: ({ flightNumber, date }) =>
      providerErrors(async (): Promise<OperatingFlightLookup> => {
        const ident = formatTicketedFlightNumber(flightNumber);
        const dayStart = Date.parse(`${date}T00:00:00Z`);
        const start = dayStart - EARLIEST_OFFSET_MS;
        const wholeDayEnd = dayStart + 24 * HOUR + LATEST_OFFSET_MS;
        const end = Math.min(wholeDayEnd, latestEnd());
        if (end <= start) return { found: false, reason: 'beyondLookahead' };

        const found = (
          await records(`aeroapi:flight:${ident}:${date}`, ident, {
            start,
            end,
          })
        )
          .filter(
            ({ leg }) =>
              localDate(leg.departure.scheduled, leg.origin.timeZone) === date,
          )
          .sort(byDeparture)[0];
        if (!found) {
          return {
            found: false,
            reason: end < wholeDayEnd ? 'beyondLookahead' : 'notFound',
          };
        }
        return {
          found: true,
          operatingFlight: {
            leg: found.leg,
            codeshare: isCodeshare(flightNumber, found),
            ...(found.registration && found.aircraftType
              ? {
                  assignment: {
                    registration: found.registration,
                    aircraftType: found.aircraftType,
                  },
                }
              : {}),
            ...(found.aircraftType
              ? { plannedAircraftType: found.aircraftType }
              : {}),
          },
        };
      }),

    legsOfAircraft: (registration: Registration, before: Instant) =>
      providerErrors(async (): Promise<readonly Leg[]> => {
        const legs = await records(
          `aeroapi:legs:${registration}:${String(before)}`,
          registration,
          {
            identType: 'registration',
            start: before - ROTATION_LOOKBACK_MS,
            end: Math.min(before + HOUR, latestEnd()),
          },
        );
        return legs.sort(byDeparture).map(({ leg }) => leg);
      }),
  };
}

/** A Codeshare when the typed airline code isn't the operator's own, in the same form. */
function isCodeshare(
  typed: TicketedFlightNumber,
  { operator, leg }: FlightRecord,
): boolean {
  const operatorCode =
    typed.form === 'iata'
      ? (operator.iata ?? leg.flightNumber.slice(0, 2))
      : operator.icao;
  return operatorCode !== undefined && operatorCode !== typed.designator;
}

function byDeparture(a: FlightRecord, b: FlightRecord): number {
  return a.leg.departure.scheduled - b.leg.departure.scheduled;
}

async function providerErrors<T>(work: () => Promise<T>): Promise<T> {
  try {
    return await work();
  } catch (error) {
    if (!(error instanceof AeroApiError)) throw error;
    throw new ProviderError(
      error.kind === 'rateLimited' ? 'busy' : 'unavailable',
    );
  }
}
