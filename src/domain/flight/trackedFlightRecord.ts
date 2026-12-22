import type { Registration } from '../aircraft/aircraft.ts';
import { detectSwap, type Swap } from '../aircraft/swap.ts';
import type { Instant } from '../time.ts';
import type { Snapshot } from './snapshot.ts';
import { formatTicketedFlightNumber } from './ticketedFlightNumber.ts';
import type { TrackedFlight } from './trackedFlight.ts';

/**
 * Everything kept on the phone about one Tracked Flight (ADR 0005), and nothing more.
 * It is deleted, whole, once the flight is over.
 */
export interface TrackedFlightRecord {
  /** `AF1504:2026-12-22`; two entries of the same flight and date share it. */
  id: string;
  trackedFlight: TrackedFlight;
  addedAt: Instant;
  /** The Registration last seen, to detect a Swap. */
  lastSeen?: { registration: Registration; at: Instant };
  /** The most recent Swap, kept so its alert survives later refreshes. */
  lastSwap?: Swap & { at: Instant };
  snapshot?: Snapshot;
}

const HOUR = 3_600_000;
/** A Tracked Flight is kept this long after its scheduled departure at most. */
const KEPT_AFTER_DEPARTURE = 24 * HOUR;
/** A local date ends this long after midnight UTC in the westernmost zone (UTC−12). */
const LATEST_DAY_END = 36 * HOUR;

export function trackedFlightId({ flightNumber, date }: TrackedFlight): string {
  return `${formatTicketedFlightNumber(flightNumber)}:${date}`;
}

export function newTrackedFlightRecord(
  trackedFlight: TrackedFlight,
  now: Instant,
): TrackedFlightRecord {
  return { id: trackedFlightId(trackedFlight), trackedFlight, addedAt: now };
}

/** Keeps a new Snapshot, updating the Registration last seen and noting any Swap. */
export function recordSnapshot(
  record: TrackedFlightRecord,
  snapshot: Snapshot,
): TrackedFlightRecord {
  const registration = snapshot.flight.operatingFlight.assignment?.registration;
  if (registration === undefined) return { ...record, snapshot };

  const swap = detectSwap(record.lastSeen?.registration, registration);
  const at = snapshot.fetchedAt;
  return {
    ...record,
    snapshot,
    lastSeen: { registration, at },
    ...(swap ? { lastSwap: { ...swap, at } } : {}),
  };
}

/**
 * Whether the Tracked Flight is over and gets deleted: it has landed, or its scheduled
 * departure is more than 24 h ago. Before any data, the latest departure possible on its
 * date counts.
 */
export function isOver(record: TrackedFlightRecord, now: Instant): boolean {
  const leg = record.snapshot?.flight.operatingFlight.leg;
  if (leg?.status === 'landed') return true;
  return now > latestDeparture(record) + KEPT_AFTER_DEPARTURE;
}

/** By departure (unknown ones last on their date), then by id. */
export function compareTrackedFlights(
  a: TrackedFlightRecord,
  b: TrackedFlightRecord,
): number {
  return (
    a.trackedFlight.date.localeCompare(b.trackedFlight.date) ||
    knownDeparture(a) - knownDeparture(b) ||
    a.id.localeCompare(b.id)
  );
}

function latestDeparture(record: TrackedFlightRecord): Instant {
  return (
    record.snapshot?.flight.operatingFlight.leg.departure.scheduled ??
    Date.parse(`${record.trackedFlight.date}T00:00:00Z`) + LATEST_DAY_END
  );
}

function knownDeparture(record: TrackedFlightRecord): number {
  return (
    record.snapshot?.flight.operatingFlight.leg.departure.scheduled ??
    Number.POSITIVE_INFINITY
  );
}
