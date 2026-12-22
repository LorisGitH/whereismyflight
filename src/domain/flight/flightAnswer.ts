import type { OperatingFlight } from './flightDataProvider.ts';
import type { Leg } from './leg.ts';

/**
 * What the Proxy answers for a Tracked Flight (`GET /api/flights/:flightNumber/:date`):
 * the Operating Flight and the Aircraft's Legs to build its Rotation from. The Legs
 * always include the Operating Flight's own Leg; while the flight is Unassigned, they
 * hold only that Leg.
 */
export interface FlightAnswer {
  operatingFlight: OperatingFlight;
  legs: readonly Leg[];
}
