import type { Registration } from '../aircraft/aircraft.ts';
import type { Instant } from '../time.ts';
import { mostReliableTime, type Airport } from './leg.ts';
import { isWithinLookahead } from './lookahead.ts';
import { predictDeparture } from './prediction.ts';
import { buildRotation } from './rotation.ts';
import type { TrackedFlightRecord } from './trackedFlightRecord.ts';

export interface Route {
  from: Airport;
  to: Airport;
}

/** The one line the list shows for a Tracked Flight, from its Snapshot. */
export type TrackedFlightSummary =
  | { kind: 'beyondLookahead' }
  | { kind: 'notFetched' }
  | { kind: 'cancelled'; route: Route }
  | { kind: 'unassigned'; route: Route }
  | {
      kind: 'assigned';
      route: Route;
      registration: Registration;
      /** The Predicted Departure, else the airline's most reliable departure time. */
      departure: Instant;
      /** The departure airport's time zone, to show `departure` in. */
      timeZone: string;
      predicted: boolean;
      /** Minutes after the scheduled departure, when predicted. */
      delayMinutes?: number;
    };

export function summarizeTrackedFlight(
  record: TrackedFlightRecord,
  now: Instant,
): TrackedFlightSummary {
  const { snapshot, trackedFlight } = record;
  if (!snapshot) {
    return isWithinLookahead(trackedFlight.date, now)
      ? { kind: 'notFetched' }
      : { kind: 'beyondLookahead' };
  }

  const { leg, assignment } = snapshot.flight.operatingFlight;
  const route = { from: leg.origin, to: leg.destination };
  if (leg.status === 'cancelled') return { kind: 'cancelled', route };
  if (!assignment) return { kind: 'unassigned', route };

  const base = {
    kind: 'assigned' as const,
    route,
    registration: assignment.registration,
    timeZone: leg.origin.timeZone,
  };
  const rotation = buildRotation(snapshot.flight.legs, leg.id);
  const prediction = rotation.ok
    ? predictDeparture(rotation.rotation, assignment.aircraftType)
    : undefined;
  if (prediction?.kind === 'predicted') {
    return {
      ...base,
      departure: prediction.departure,
      predicted: true,
      delayMinutes: prediction.delayMinutes,
    };
  }
  return {
    ...base,
    departure: mostReliableTime(leg.departure)[1],
    predicted: false,
  };
}
