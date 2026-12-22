import type { Registration } from '../aircraft/aircraft.ts';
import type { Instant } from '../time.ts';
import { flightTimes, type FlightTimes } from './flightTimes.ts';
import type { Leg } from './leg.ts';
import { isWithinLookahead } from './lookahead.ts';
import { predictDeparture } from './prediction.ts';
import { buildRotation } from './rotation.ts';
import type { TrackedFlightRecord } from './trackedFlightRecord.ts';

/** What the list shows for a Tracked Flight, from its Snapshot. */
export type TrackedFlightSummary =
  | { kind: 'beyondLookahead' }
  | { kind: 'notFetched' }
  | { kind: 'cancelled'; leg: Leg }
  /** `times`: the Airline Times. */
  | { kind: 'unassigned'; leg: Leg; times: FlightTimes }
  /** `times`: the Predicted Departure and Arrival when there is a prediction, else the Airline Times. */
  | {
      kind: 'assigned';
      leg: Leg;
      registration: Registration;
      times: FlightTimes;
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
  if (leg.status === 'cancelled') return { kind: 'cancelled', leg };
  if (!assignment) {
    return {
      kind: 'unassigned',
      leg,
      times: flightTimes(leg, undefined, 'airline'),
    };
  }

  const rotation = buildRotation(snapshot.flight.legs, leg.id);
  const prediction = rotation.ok
    ? predictDeparture(rotation.rotation, assignment.aircraftType)
    : undefined;
  return {
    kind: 'assigned',
    leg,
    registration: assignment.registration,
    times: flightTimes(leg, prediction, 'predicted'),
  };
}
