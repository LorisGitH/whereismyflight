import type { Registration } from '../../domain/aircraft/aircraft.ts';
import type {
  Position,
  PositionSource,
} from '../../domain/aircraft/position.ts';
import { ProviderError } from '../providerError.ts';
import { BudgetReachedError, type Upstream } from '../upstream.ts';

/**
 * Positions are looked up by Registration, never by callsign: air-traffic callsigns
 * often aren't flight numbers (docs/research/flight-data-sources.md).
 */
const BASE_URL = 'https://api.adsb.lol/v2/registration/';
const TIMEOUT_MS = 10_000;
/** An Aircraft moves about 4 km in 30 s: fresh enough for a status line. */
const TTL_MS = 30_000;

class AdsbLolError extends Error {
  override name = 'AdsbLolError';
  readonly busy: boolean;

  constructor(busy: boolean) {
    super(busy ? 'adsb.lol: rate limited' : 'adsb.lol: unavailable');
    this.busy = busy;
  }
}

/**
 * PositionSource on adsb.lol (ADR 0003). Its data is under ODbL, so wherever a Position
 * is shown the app credits "adsb.lol contributors". Calls go through an Upstream whose
 * limit is a number of calls a day, inside adsb.lol's free quota.
 */
export function createAdsbLolPositionSource(options: {
  upstream: Upstream;
  fetch?: typeof fetch;
}): PositionSource {
  const { upstream, fetch: send = fetch } = options;

  const fetchPosition = async (registration: Registration) => {
    let response: Response;
    try {
      response = await send(BASE_URL + encodeURIComponent(registration), {
        headers: {
          'User-Agent': 'WhereIsMyFlight',
          Accept: 'application/json',
        },
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
    } catch {
      throw new AdsbLolError(false);
    }
    if (!response.ok) throw new AdsbLolError(response.status === 429);
    try {
      return readPosition(await response.json());
    } catch {
      throw new AdsbLolError(false);
    }
  };

  return {
    async positionOf(registration) {
      const normalised = registration.trim().toUpperCase();
      try {
        return await upstream.call(
          { key: `adsblol:${normalised}`, cost: 1, ttlMs: TTL_MS },
          () => fetchPosition(normalised),
        );
      } catch (error) {
        if (error instanceof BudgetReachedError)
          throw new ProviderError('busy');
        if (error instanceof AdsbLolError) {
          throw new ProviderError(error.busy ? 'busy' : 'unavailable');
        }
        throw error;
      }
    },
  };
}

type Fields = Partial<Record<string, unknown>>;

/** Reads an adsb.lol answer; throws when it isn't one. */
function readPosition(body: unknown): Position {
  const { now, ac } = (body ?? {}) as Fields;
  if (typeof now !== 'number' || !Array.isArray(ac)) {
    throw new Error('Not an adsb.lol answer');
  }
  const reports = (ac as unknown[])
    .filter(
      (report): report is Fields =>
        typeof report === 'object' && report !== null,
    )
    .filter(
      ({ lat, lon }) => typeof lat === 'number' && typeof lon === 'number',
    )
    .sort((a, b) => age(a) - age(b));
  const latest = reports[0];
  if (!latest) return { kind: 'notSeen' };

  const seenAt = now - Math.round(age(latest) * 1000);
  const latitude = latest.lat as number;
  const longitude = latest.lon as number;
  // alt_baro is a number of feet in the air, and the string "ground" on the ground.
  if (latest.alt_baro === 'ground' || typeof latest.alt_baro !== 'number') {
    return { kind: 'onGround', seenAt, latitude, longitude };
  }
  return {
    kind: 'airborne',
    seenAt,
    latitude,
    longitude,
    altitudeFeet: latest.alt_baro,
    groundSpeedKnots: typeof latest.gs === 'number' ? latest.gs : 0,
  };
}

/** Seconds since the position was received. */
function age({ seen_pos, seen }: Fields): number {
  if (typeof seen_pos === 'number') return seen_pos;
  return typeof seen === 'number' ? seen : Number.POSITIVE_INFINITY;
}
