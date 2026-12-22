import type { Assignment, Registration } from '../aircraft/aircraft.ts';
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
}

/** The paid flight data service (FlightAware AeroAPI, ADR 0003). Implemented in `src/server`. */
export interface FlightDataProvider {
  /** Resolves a Tracked Flight to its Operating Flight; `undefined` when it doesn't exist. */
  findOperatingFlight(
    flight: TrackedFlight,
  ): Promise<OperatingFlight | undefined>;
  /** Every Leg the Aircraft flies or flew within about a day before `before`. */
  legsOfAircraft(
    registration: Registration,
    before: Instant,
  ): Promise<readonly Leg[]>;
}
