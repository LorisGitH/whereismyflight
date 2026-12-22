import type {
  AircraftType,
  Assignment,
  Registration,
} from '../aircraft/aircraft.ts';
import type { Instant } from '../time.ts';
import type { Leg } from './leg.ts';
import type { TrackedFlight } from './trackedFlight.ts';

/** What a Tracked Flight resolves to. */
export interface OperatingFlight {
  leg: Leg;
  /** True when the Ticketed Flight Number is a Codeshare of this flight. */
  codeshare: boolean;
  /** Absent while the flight is Unassigned. */
  assignment?: Assignment;
  /** The Aircraft Type the airline plans, often known before the Assignment. */
  plannedAircraftType?: AircraftType;
}

export type OperatingFlightLookup =
  | { found: true; operatingFlight: OperatingFlight }
  /**
   * `beyondLookahead`: the provider can't see that far ahead yet, so the flight may
   * still exist.
   */
  | { found: false; reason: 'notFound' | 'beyondLookahead' };

/** The paid flight data service (FlightAware AeroAPI, ADR 0003). Implemented in `src/server`. */
export interface FlightDataProvider {
  findOperatingFlight(flight: TrackedFlight): Promise<OperatingFlightLookup>;
  /** Every Leg the Aircraft flies or flew in the 30 hours or so before `before`. */
  legsOfAircraft(
    registration: Registration,
    before: Instant,
  ): Promise<readonly Leg[]>;
}
