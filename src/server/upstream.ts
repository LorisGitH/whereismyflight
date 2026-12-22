import type { CalendarDate } from '../domain/calendarDate.ts';
import type { Instant } from '../domain/time.ts';
import type { SpendingLimit } from './budget.ts';
import { ProviderError } from './providerError.ts';

export class BudgetReachedError extends Error {
  override name = 'BudgetReachedError';
  readonly until: CalendarDate;

  constructor(until: CalendarDate) {
    super(`Monthly Budget reached until ${until}`);
    this.until = until;
  }
}

export interface UpstreamRequest {
  /** Identifies the answer in the cache, e.g. `flight:AF1234:2026-12-22`. */
  key: string;
  /** What one call costs, in the unit of the Upstream's limit (US dollars, or 1 call). */
  cost: number;
  /** How long the answer is reused. */
  ttlMs: number;
}

/** Every call to a paid or rate-limited source goes through here (ADR 0002, ADR 0004). */
export interface Upstream {
  call<T>(request: UpstreamRequest, fetch: () => Promise<T>): Promise<T>;
}

/** Above this many answers, the oldest are dropped. */
const MAX_ENTRIES = 500;

export function createUpstream(options: {
  /** The Monthly Budget for AeroAPI, a daily call limit for adsb.lol. */
  budget: SpendingLimit;
  now: () => Instant;
}): Upstream {
  const { budget, now } = options;
  const answers = new Map<string, { expires: Instant; value: unknown }>();
  const inFlight = new Map<string, Promise<unknown>>();

  const remember = (key: string, value: unknown, ttlMs: number) => {
    answers.delete(key);
    answers.set(key, { expires: now() + ttlMs, value });
    for (const oldest of answers.keys()) {
      if (answers.size <= MAX_ENTRIES) break;
      answers.delete(oldest);
    }
  };

  return {
    async call<T>(
      { key, cost, ttlMs }: UpstreamRequest,
      fetch: () => Promise<T>,
    ) {
      const cached = answers.get(key);
      if (cached && cached.expires >= now()) return cached.value as T;
      const pending = inFlight.get(key);
      if (pending) return (await pending) as T;
      // The spending so far is unknown (its store isn't answering): try again later.
      if (!budget.known()) throw new ProviderError('busy');
      if (!budget.canAfford(cost))
        throw new BudgetReachedError(budget.resetsOn());

      // A failed call is neither cached nor charged: providers bill the answers they send.
      const request = fetch().then((value) => {
        budget.record(cost);
        remember(key, value, ttlMs);
        return value;
      });
      inFlight.set(key, request);
      try {
        return await request;
      } finally {
        inFlight.delete(key);
      }
    },
  };
}
