import type { TrackedFlightRepository } from '../domain/flight/trackedFlightRepository';
import {
  compareTrackedFlights,
  isOver,
} from '../domain/flight/trackedFlightRecord';
import type { Database } from './database';

export function createDexieTrackedFlightRepository(
  database: Database,
): TrackedFlightRepository {
  const table = database.trackedFlights;

  return {
    async list() {
      return (await table.toArray()).sort(compareTrackedFlights);
    },
    get: (id) => table.get(id),
    async add(record) {
      try {
        await table.add(record);
        return 'added';
      } catch (error) {
        // The id is the flight number and date, so a second one breaks the key.
        if (error instanceof Error && error.name === 'ConstraintError') {
          return 'duplicate';
        }
        throw error;
      }
    },
    async save(record) {
      await table.put(record);
    },
    async remove(id) {
      await table.delete(id);
    },
    removeOver: (now) =>
      database.transaction('rw', table, async () => {
        const over = (await table.toArray())
          .filter((record) => isOver(record, now))
          .map(({ id }) => id);
        await table.bulkDelete(over);
        return over.length;
      }),
  };
}
