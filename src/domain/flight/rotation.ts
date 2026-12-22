import { minutesBetween } from '../time.ts';
import { bestTime, type Airport, type Leg } from './leg.ts';

/** A ground stop longer than this ends the Rotation: it is the Overnight Stop. */
export const OVERNIGHT_STOP_MINUTES = 6 * 60;

export interface Turnaround {
  airport: Airport;
  /** Ground time, negative when the Aircraft is due after the next Leg should leave. */
  minutes: number;
}

/** The Legs an Aircraft flies from its last Overnight Stop up to the Tracked Flight. */
export interface Rotation {
  /** In flying order, ending with the Tracked Flight's Leg. */
  legs: readonly Leg[];
  /** `turnarounds[i]` is the ground stop between `legs[i]` and `legs[i + 1]`. */
  turnarounds: readonly Turnaround[];
  trackedLeg: Leg;
  /** The Leg that brings the Aircraft to the Tracked Flight; none after an Overnight Stop. */
  inboundLeg?: Leg;
}

export type RotationResult =
  { ok: true; rotation: Rotation } | { ok: false; error: 'trackedLegNotFound' };

/**
 * Builds the Rotation ending with the Leg `trackedLegId`, from all the Legs the
 * Flight Data Provider knows for the Aircraft around that day.
 */
export function buildRotation(
  legs: readonly Leg[],
  trackedLegId: string,
): RotationResult {
  const trackedLeg = legs.find(({ id }) => id === trackedLegId);
  if (!trackedLeg) return { ok: false, error: 'trackedLegNotFound' };

  // Flying order is the airline's plan: delays never reorder it.
  const earlier = legs
    .filter(
      (candidate) =>
        candidate.status !== 'cancelled' &&
        candidate.id !== trackedLegId &&
        candidate.departure.scheduled < trackedLeg.departure.scheduled,
    )
    .sort((a, b) => b.departure.scheduled - a.departure.scheduled);

  const chain: Leg[] = [trackedLeg];
  const turnarounds: Turnaround[] = [];
  for (const previous of earlier) {
    const next = chain[0] ?? trackedLeg;
    if (previous.destination.code !== next.origin.code) break;
    const minutes = minutesBetween(
      bestTime(previous.arrival),
      bestTime(next.departure),
    );
    if (minutes > OVERNIGHT_STOP_MINUTES) break;
    chain.unshift(previous);
    turnarounds.unshift({ airport: next.origin, minutes });
  }

  const inboundLeg = chain.at(-2);
  return {
    ok: true,
    rotation: {
      legs: chain,
      turnarounds,
      trackedLeg,
      ...(inboundLeg ? { inboundLeg } : {}),
    },
  };
}
