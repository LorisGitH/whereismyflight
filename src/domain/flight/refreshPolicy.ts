import type { ProxyProblem } from '../proxyApi.ts';
import type { Instant } from '../time.ts';
import { isWithinLookahead } from './lookahead.ts';
import type { TrackedFlightRecord } from './trackedFlightRecord.ts';

/**
 * How often a Tracked Flight is looked up while the app is open (ADR 0006). It matches the
 * Proxy's cache, so refreshing sooner would only get the same answer back.
 */
export const REFRESH_INTERVAL_MS = 5 * 60_000;
/** The longest wait between attempts after repeated failures. */
export const MAX_REFRESH_INTERVAL_MS = 30 * 60_000;

/**
 * Whether a Tracked Flight is worth looking up at all: within the Lookahead Window, and
 * not yet gone. Once it has left, the Traveller is on board and the plan no longer matters.
 */
export function isRefreshable(
  record: TrackedFlightRecord,
  now: Instant,
): boolean {
  if (!isWithinLookahead(record.trackedFlight.date, now)) return false;
  const leg = record.snapshot?.flight.operatingFlight.leg;
  return !leg || leg.status === 'scheduled';
}

/** Whether the Snapshot is old enough, or missing, to look the flight up again. */
export function isStale(record: TrackedFlightRecord, now: Instant): boolean {
  const fetchedAt = record.snapshot?.fetchedAt;
  return fetchedAt === undefined || now - fetchedAt >= REFRESH_INTERVAL_MS;
}

/** The wait before the next attempt: doubled after each failure in a row, up to a cap. */
export function refreshDelay(failures: number): number {
  return Math.min(REFRESH_INTERVAL_MS * 2 ** failures, MAX_REFRESH_INTERVAL_MS);
}

/**
 * Problems that trying again won't fix on its own: a refused Access Code, a used-up
 * Monthly Budget, a date too far ahead, or a flight that can't be looked up.
 */
export function stopsRefreshing(problem: ProxyProblem): boolean {
  return (
    problem.error === 'accessDenied' ||
    problem.error === 'budgetReached' ||
    problem.error === 'beyondLookahead' ||
    problem.error === 'invalid'
  );
}
