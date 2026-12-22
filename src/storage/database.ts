import { Dexie, type EntityTable } from 'dexie';
import type { TrackedFlightRecord } from '../domain/flight/trackedFlightRecord';
import type { Settings } from '../domain/settings/settings';

/** An installation has one set of Settings, stored under this key. */
export const SETTINGS_KEY = 'self';

export interface SettingsRecord {
  id: typeof SETTINGS_KEY;
  settings: Settings;
}

export type Database = Dexie & {
  trackedFlights: EntityTable<TrackedFlightRecord, 'id'>;
  settings: EntityTable<SettingsRecord, 'id'>;
};

/**
 * Opens the on-device database (ADR 0005): Tracked Flights and Settings, nothing else.
 * Each schema change adds a new `version(n)` with its upgrade, never edits an existing one.
 */
export function openDatabase(name = 'whereismyflight'): Database {
  const database = new Dexie(name) as Database;
  database.version(1).stores({ trackedFlights: 'id', settings: 'id' });
  return database;
}
