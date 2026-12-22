import type { ProxyApi, ProxyProblem } from '../proxyApi.ts';
import type { Instant } from '../time.ts';
import { isWithinLookahead } from './lookahead.ts';
import type { TrackedFlightRepository } from './trackedFlightRepository.ts';
import {
  recordSnapshot,
  type TrackedFlightRecord,
} from './trackedFlightRecord.ts';

export interface RefreshResult {
  /** The record as saved, or unchanged when the refresh failed. */
  record: TrackedFlightRecord;
  problem?: ProxyProblem;
}

/**
 * Looks a Tracked Flight up again and saves the new Snapshot: the flight, then the
 * Aircraft's Position when one is assigned. A missing Position doesn't fail the refresh;
 * a failed flight lookup leaves the previous Snapshot as it was.
 */
export async function refreshTrackedFlight(options: {
  record: TrackedFlightRecord;
  proxy: ProxyApi;
  repository: TrackedFlightRepository;
  accessCode: string;
  now: () => Instant;
}): Promise<RefreshResult> {
  const { record, proxy, repository, accessCode, now } = options;
  if (!isWithinLookahead(record.trackedFlight.date, now())) {
    return { record, problem: { error: 'beyondLookahead' } };
  }

  const flight = await proxy.fetchFlight(accessCode, record.trackedFlight);
  if (!flight.ok) {
    const { ok: _, ...problem } = flight;
    return { record, problem };
  }

  const registration = flight.value.operatingFlight.assignment?.registration;
  const position =
    registration === undefined
      ? undefined
      : await proxy.fetchPosition(accessCode, registration);

  const updated = recordSnapshot(record, {
    fetchedAt: now(),
    flight: flight.value,
    ...(position?.ok ? { position: position.value } : {}),
  });
  await repository.save(updated);
  return { record: updated };
}

export interface TrackedFlightRefresher {
  /** refreshTrackedFlight, joining any lookup of the same Tracked Flight under way. */
  refresh(record: TrackedFlightRecord): Promise<RefreshResult>;
}

/**
 * One refresher for the whole app, so the list and a flight's screen never look the same
 * Tracked Flight up twice at once.
 */
export function createTrackedFlightRefresher(options: {
  proxy: ProxyApi;
  repository: TrackedFlightRepository;
  accessCode: string;
  now: () => Instant;
}): TrackedFlightRefresher {
  const underWay = new Map<string, Promise<RefreshResult>>();
  return {
    refresh(record) {
      const pending = underWay.get(record.id);
      if (pending) return pending;
      const lookup = refreshTrackedFlight({ ...options, record }).finally(
        () => {
          underWay.delete(record.id);
        },
      );
      underWay.set(record.id, lookup);
      return lookup;
    },
  };
}
