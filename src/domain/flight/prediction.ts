import type { AircraftType } from '../aircraft/aircraft.ts';
import {
  minimumTurnaround,
  type MinimumTurnaround,
} from '../aircraft/minimumTurnaround.ts';
import { minutesBetween, type Instant } from '../time.ts';
import { mostReliableTime, type AirlineTimeKind, type Leg } from './leg.ts';
import type { Rotation } from './rotation.ts';

/** How each step of the Predicted Departure was reached, for the UI to show. */
export interface PredictionSteps {
  inboundLeg: Leg;
  inboundArrival: Instant;
  /** Which of the Inbound Leg's Airline Times was used. */
  inboundArrivalKind: AirlineTimeKind;
  turnaround: MinimumTurnaround;
  /** Inbound arrival + Minimum Turnaround. */
  earliestDeparture: Instant;
  scheduledDeparture: Instant;
  /** True when the earliest departure is before the schedule, so the schedule wins. */
  heldBySchedule: boolean;
}

export interface Prediction {
  kind: 'predicted';
  departure: Instant;
  /** Minutes after the scheduled departure; never negative. */
  delayMinutes: number;
  /** The Predicted Arrival: the Predicted Departure plus the scheduled flight time. */
  arrival: Instant;
  steps: PredictionSteps;
}

export type NoPredictionReason =
  | 'noInboundLeg'
  | 'inboundLegCancelled'
  | 'trackedFlightCancelled'
  | 'alreadyDeparted';

export type PredictionResult =
  Prediction | { kind: 'unavailable'; reason: NoPredictionReason };

/**
 * The earliest realistic departure of the Tracked Flight: its Inbound Leg's arrival plus
 * the Minimum Turnaround for the Aircraft Type, never earlier than the schedule (ADR 0007).
 */
export function predictDeparture(
  rotation: Rotation,
  aircraftType: AircraftType,
): PredictionResult {
  const { trackedLeg, inboundLeg } = rotation;
  if (trackedLeg.status === 'cancelled')
    return unavailable('trackedFlightCancelled');
  if (trackedLeg.departure.actual !== undefined)
    return unavailable('alreadyDeparted');
  if (!inboundLeg) return unavailable('noInboundLeg');
  if (inboundLeg.status === 'cancelled')
    return unavailable('inboundLegCancelled');

  const [inboundArrivalKind, inboundArrival] = mostReliableTime(
    inboundLeg.arrival,
  );
  const turnaround = minimumTurnaround(aircraftType);
  const earliestDeparture = inboundArrival + turnaround.minutes * 60_000;
  const scheduledDeparture = trackedLeg.departure.scheduled;
  const heldBySchedule = earliestDeparture <= scheduledDeparture;
  const departure = heldBySchedule ? scheduledDeparture : earliestDeparture;

  const scheduledFlightTime =
    trackedLeg.arrival.scheduled - trackedLeg.departure.scheduled;

  return {
    kind: 'predicted',
    departure,
    delayMinutes: minutesBetween(scheduledDeparture, departure),
    arrival: departure + scheduledFlightTime,
    steps: {
      inboundLeg,
      inboundArrival,
      inboundArrivalKind,
      turnaround,
      earliestDeparture,
      scheduledDeparture,
      heldBySchedule,
    },
  };
}

function unavailable(reason: NoPredictionReason): PredictionResult {
  return { kind: 'unavailable', reason };
}
