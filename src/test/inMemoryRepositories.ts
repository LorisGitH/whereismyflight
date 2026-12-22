import type { TrackedFlightRepository } from '../domain/flight/trackedFlightRepository';
import {
  compareTrackedFlights,
  isOver,
  type TrackedFlightRecord,
} from '../domain/flight/trackedFlightRecord';
import type { ProxyApi } from '../domain/proxyApi';
import { DEFAULT_SETTINGS, type Settings } from '../domain/settings/settings';
import type { SettingsRepository } from '../domain/settings/settingsRepository';

/** Tracked Flights kept in memory, behaving like the Dexie repository. */
export function inMemoryTrackedFlights(
  initial: TrackedFlightRecord[] = [],
): TrackedFlightRepository & { records: Map<string, TrackedFlightRecord> } {
  const records = new Map(initial.map((record) => [record.id, record]));
  return {
    records,
    list: () =>
      Promise.resolve([...records.values()].sort(compareTrackedFlights)),
    get: (id) => Promise.resolve(records.get(id)),
    add(record) {
      if (records.has(record.id)) return Promise.resolve('duplicate');
      records.set(record.id, record);
      return Promise.resolve('added');
    },
    save(record) {
      records.set(record.id, record);
      return Promise.resolve();
    },
    remove(id) {
      records.delete(id);
      return Promise.resolve();
    },
    removeOver(now) {
      const over = [...records.values()].filter((record) =>
        isOver(record, now),
      );
      for (const { id } of over) records.delete(id);
      return Promise.resolve(over.length);
    },
  };
}

export function inMemorySettings(
  initial: Partial<Settings> = {},
): SettingsRepository & { current: () => Settings } {
  let settings: Settings = { ...DEFAULT_SETTINGS, ...initial };
  return {
    current: () => settings,
    load: () => Promise.resolve(settings),
    save(next) {
      settings = next;
      return Promise.resolve();
    },
  };
}

/** A Proxy that accepts only `validCode`, or never answers when `reachable` is false. */
export function fakeProxy(validCode: string, reachable = true): ProxyApi {
  return {
    checkAccessCode: (code) =>
      Promise.resolve(
        !reachable ? 'unreachable' : code === validCode ? 'valid' : 'wrong',
      ),
  };
}
