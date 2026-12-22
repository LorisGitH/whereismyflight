import { minutesBetween, type Instant } from '../time.ts';
import { bestTime, type Leg } from './leg.ts';

/** How much of a Leg has been flown at `now`, from 0 (not left) to 1 (landed). */
export function legProgress(leg: Leg, now: Instant): number {
  if (leg.status === 'landed' || leg.status === 'diverted') return 1;
  if (leg.status !== 'departed') return 0;
  const departure = bestTime(leg.departure);
  const arrival = bestTime(leg.arrival);
  if (arrival <= departure) return 1;
  return Math.min(1, Math.max(0, (now - departure) / (arrival - departure)));
}

/** Minutes until the expected arrival while the Leg is in the air; never negative. */
export function minutesLeft(leg: Leg, now: Instant): number | undefined {
  if (leg.status !== 'departed') return undefined;
  return Math.max(0, minutesBetween(now, bestTime(leg.arrival)));
}

/** The flight time: actual once landed, else scheduled. */
export function flightMinutes(leg: Leg): number {
  const { departure, arrival } = leg;
  if (departure.actual !== undefined && arrival.actual !== undefined) {
    return minutesBetween(departure.actual, arrival.actual);
  }
  return minutesBetween(departure.scheduled, arrival.scheduled);
}
