import type { TimeView } from '../settings/settings.ts';
import { minutesBetween, type Instant } from '../time.ts';
import { mostReliableTime, type AirlineTimeKind, type Leg } from './leg.ts';
import type { PredictionResult } from './prediction.ts';

/** Where a time shown for a flight comes from: the app's prediction, or the airline. */
export type TimeSource = 'predicted' | AirlineTimeKind;

/** The departure and arrival a flight is shown with. */
export interface FlightTimes {
  departure: Instant;
  departureSource: TimeSource;
  arrival: Instant;
  arrivalSource: TimeSource;
  /** Minutes after the scheduled departure; zero or less is on time. */
  delayMinutes: number;
}

/**
 * The Predicted Departure and Arrival in the Predicted Time View when there is a
 * prediction, else the most reliable Airline Times.
 */
export function flightTimes(
  leg: Leg,
  prediction: PredictionResult | undefined,
  timeView: TimeView,
): FlightTimes {
  if (timeView === 'predicted' && prediction?.kind === 'predicted') {
    return {
      departure: prediction.departure,
      departureSource: 'predicted',
      arrival: prediction.arrival,
      arrivalSource: 'predicted',
      delayMinutes: prediction.delayMinutes,
    };
  }
  const [departureSource, departure] = mostReliableTime(leg.departure);
  const [arrivalSource, arrival] = mostReliableTime(leg.arrival);
  return {
    departure,
    departureSource,
    arrival,
    arrivalSource,
    delayMinutes: minutesBetween(leg.departure.scheduled, departure),
  };
}
