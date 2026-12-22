import type { Instant } from '../time.ts';
import type { TrackedFlightRecord } from './trackedFlightRecord.ts';

/** Where Tracked Flights are kept on the phone. Implemented by the storage layer. */
export interface TrackedFlightRepository {
  /** Every Tracked Flight, in compareTrackedFlights order. */
  list(): Promise<TrackedFlightRecord[]>;
  get(id: string): Promise<TrackedFlightRecord | undefined>;
  /** Adds a new Tracked Flight; refuses one with the same flight number and date. */
  add(record: TrackedFlightRecord): Promise<'added' | 'duplicate'>;
  /** Replaces a stored Tracked Flight, e.g. after recordSnapshot. */
  save(record: TrackedFlightRecord): Promise<void>;
  remove(id: string): Promise<void>;
  /** Deletes every Tracked Flight that isOver, and says how many went. */
  removeOver(now: Instant): Promise<number>;
}
