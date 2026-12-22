import { bestTime, type Airport, type Leg } from '../flight/leg.ts';
import type { Rotation } from '../flight/rotation.ts';
import type { Instant } from '../time.ts';
import type { Position } from './position.ts';

/**
 * Where the Aircraft is, in terms of its Rotation: the Position from ADS-B, explained
 * with what the airline says about its Legs. The UI turns it into the status text.
 */
export type Whereabouts =
  /** `leg`: the Leg the airline says it is flying, when the Rotation knows it. */
  | { kind: 'airborne'; leg?: Leg }
  /** `since`: when it landed at `airport`, when the Rotation knows it. */
  | { kind: 'onGround'; airport?: Airport; since?: Instant }
  /** Not picked up by ADS-B: what the airline last said instead. */
  | {
      kind: 'notSeen';
      flyingLeg?: Leg;
      lastLanded?: { airport: Airport; at: Instant };
    };

export function whereabouts(
  position: Position,
  rotation: Rotation,
): Whereabouts {
  const flyingLeg = rotation.legs.findLast(
    ({ status }) => status === 'departed',
  );
  const landedLeg = rotation.legs.findLast(({ status }) => status === 'landed');
  const lastLanded = landedLeg && {
    airport: landedLeg.destination,
    at: bestTime(landedLeg.arrival),
  };

  switch (position.kind) {
    case 'airborne':
      return { kind: 'airborne', ...(flyingLeg ? { leg: flyingLeg } : {}) };
    case 'onGround': {
      // On the ground with a Leg under way: still taxiing out where that Leg starts.
      const airport =
        flyingLeg?.origin ?? lastLanded?.airport ?? rotation.legs[0]?.origin;
      const since =
        lastLanded && lastLanded.airport.code === airport?.code
          ? lastLanded.at
          : undefined;
      return {
        kind: 'onGround',
        ...(airport ? { airport } : {}),
        ...(since === undefined ? {} : { since }),
      };
    }
    case 'notSeen':
      return {
        kind: 'notSeen',
        ...(flyingLeg ? { flyingLeg } : {}),
        ...(lastLanded ? { lastLanded } : {}),
      };
  }
}
