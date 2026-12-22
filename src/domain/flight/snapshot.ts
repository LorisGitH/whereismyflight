import type { Position } from '../aircraft/position.ts';
import type { Instant } from '../time.ts';
import type { FlightAnswer } from './flightAnswer.ts';

/**
 * The last fetched data of a Tracked Flight, kept on the phone so the app still shows
 * something offline. The Assignment is in `flight.operatingFlight`; the Rotation is built
 * from `flight.legs`.
 */
export interface Snapshot {
  fetchedAt: Instant;
  flight: FlightAnswer;
  /** Absent while the flight is Unassigned, or when the Position couldn't be fetched. */
  position?: Position;
}
