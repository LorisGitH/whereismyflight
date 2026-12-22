import { formatTicketedFlightNumber } from '../domain/flight/ticketedFlightNumber';
import type { ProxyApi, ProxyProblem, ProxyResult } from '../domain/proxyApi';

const TIMEOUT_MS = 15_000;

/** The Proxy's error codes the app tells apart; any other failure is `providerUnavailable`. */
const KNOWN_ERRORS = new Set([
  'accessDenied',
  'flightNotFound',
  'beyondLookahead',
  'providerBusy',
  'providerUnavailable',
]);

/** The Proxy, reached on the app's own origin (ADR 0002). */
export function createProxyApi(
  options: { fetch?: typeof fetch } = {},
): ProxyApi {
  const send = options.fetch ?? ((input, init) => fetch(input, init));

  const get = async <T>(
    path: string,
    accessCode: string,
  ): Promise<ProxyResult<T>> => {
    let response: Response;
    try {
      response = await send(path, {
        headers: { 'X-Access-Code': accessCode },
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
    } catch {
      return { ok: false, error: 'unreachable' };
    }
    let body: unknown;
    try {
      body = await response.json();
    } catch {
      return { ok: false, error: 'providerUnavailable' };
    }
    if (response.ok) return { ok: true, value: body as T };
    return { ok: false, ...problem(response.status, body) };
  };

  return {
    async checkAccessCode(code) {
      try {
        const response = await send('/api/access', {
          headers: { 'X-Access-Code': code },
          signal: AbortSignal.timeout(TIMEOUT_MS),
        });
        if (response.status === 204) return 'valid';
        return response.status === 401 ? 'wrong' : 'unreachable';
      } catch {
        return 'unreachable';
      }
    },
    fetchFlight: (accessCode, { flightNumber, date }) =>
      get(
        `/api/flights/${encodeURIComponent(formatTicketedFlightNumber(flightNumber))}/${date}`,
        accessCode,
      ),
    fetchPosition: (accessCode, registration) =>
      get(`/api/positions/${encodeURIComponent(registration)}`, accessCode),
    fetchBudget: (accessCode) => get('/api/budget', accessCode),
  };
}

function problem(status: number, body: unknown): ProxyProblem {
  const { error, until } = (body ?? {}) as { error?: unknown; until?: unknown };
  if (status === 400) return { error: 'invalid' };
  if (error === 'budgetReached' && typeof until === 'string') {
    return { error: 'budgetReached', until };
  }
  if (typeof error === 'string' && KNOWN_ERRORS.has(error)) {
    return { error } as ProxyProblem;
  }
  return { error: 'providerUnavailable' };
}
