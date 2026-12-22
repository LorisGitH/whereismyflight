import type { Instant } from '../../domain/time.ts';

/** What one AeroAPI result set (up to 15 records) costs on every tier. */
export const AEROAPI_COST_PER_RESULT_SET_USD = 0.005;

export type AeroApiErrorKind =
  | 'rateLimited'
  | 'badRequest'
  | 'unauthorized'
  | 'unavailable'
  | 'unexpectedResponse';

export class AeroApiError extends Error {
  override name = 'AeroApiError';
  readonly kind: AeroApiErrorKind;

  constructor(kind: AeroApiErrorKind) {
    super(`AeroAPI: ${kind}`);
    this.kind = kind;
  }
}

export interface FlightsQuery {
  /** How AeroAPI reads the ident; it guesses when absent. */
  identType?: 'designator' | 'registration';
  /** Bounds on departure. AeroAPI refuses an `end` more than 2 days ahead. */
  start: Instant;
  end: Instant;
  /** Caps the result sets, and so the cost, of one query. */
  maxPages?: number;
}

/** The AeroAPI endpoints the app uses, returning raw records. */
export interface AeroApiClient {
  /** `GET /flights/{ident}`: the `flights` of the answer, unread. */
  flights(ident: string, query: FlightsQuery): Promise<readonly unknown[]>;
}

const BASE_URL = 'https://aeroapi.flightaware.com/aeroapi';
const TIMEOUT_MS = 10_000;

export function createAeroApiClient(options: {
  apiKey: string;
  fetch?: typeof fetch;
}): AeroApiClient {
  const { apiKey, fetch: send = fetch } = options;

  return {
    async flights(ident, { identType, start, end, maxPages }) {
      const params = new URLSearchParams();
      if (identType) params.set('ident_type', identType);
      params.set('start', isoSeconds(start));
      params.set('end', isoSeconds(end));
      if (maxPages !== undefined) params.set('max_pages', String(maxPages));
      const url = `${BASE_URL}/flights/${encodeURIComponent(ident)}?${params.toString()}`;

      let response: Response;
      try {
        response = await send(url, {
          headers: { 'x-apikey': apiKey, Accept: 'application/json' },
          signal: AbortSignal.timeout(TIMEOUT_MS),
        });
      } catch {
        throw new AeroApiError('unavailable');
      }
      if (!response.ok) throw new AeroApiError(errorKind(response.status));

      let body: unknown;
      try {
        body = await response.json();
      } catch {
        throw new AeroApiError('unexpectedResponse');
      }
      const flights = (body as { flights?: unknown } | null)?.flights;
      if (!Array.isArray(flights)) throw new AeroApiError('unexpectedResponse');
      return flights as unknown[];
    },
  };
}

function errorKind(status: number): AeroApiErrorKind {
  if (status === 429) return 'rateLimited';
  if (status === 400) return 'badRequest';
  if (status === 401 || status === 403) return 'unauthorized';
  return 'unavailable';
}

/** `2026-12-22T10:36:00Z`: AeroAPI's format, without milliseconds. */
function isoSeconds(instant: Instant): string {
  return new Date(instant).toISOString().replace(/\.\d{3}Z$/, 'Z');
}
