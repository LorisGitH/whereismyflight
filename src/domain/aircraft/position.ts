import type { Instant } from '../time.ts';
import type { Registration } from './aircraft.ts';

/** Where an Aircraft is right now, from public ADS-B data. */
export type Position =
  | {
      kind: 'airborne';
      seenAt: Instant;
      latitude: number;
      longitude: number;
      altitudeFeet: number;
      groundSpeedKnots: number;
    }
  | { kind: 'onGround'; seenAt: Instant; latitude: number; longitude: number }
  | { kind: 'notSeen' };

/** The free ADS-B network (adsb.lol, ADR 0003). Implemented in `src/server`. */
export interface PositionSource {
  positionOf(registration: Registration): Promise<Position>;
}
