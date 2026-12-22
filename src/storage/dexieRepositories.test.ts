import 'fake-indexeddb/auto';
import { afterEach, describe, expect, it } from 'vitest';
import type { FlightAnswer } from '../domain/flight/flightAnswer';
import { leg, utc } from '../domain/flight/legFixtures';
import type { TrackedFlight } from '../domain/flight/trackedFlight';
import {
  newTrackedFlightRecord,
  recordSnapshot,
} from '../domain/flight/trackedFlightRecord';
import { DEFAULT_SETTINGS } from '../domain/settings/settings';
import { openDatabase, type Database } from './database';
import { createDexieSettingsRepository } from './dexieSettingsRepository';
import { createDexieTrackedFlightRepository } from './dexieTrackedFlightRepository';

let opened: Database[] = [];
let counter = 0;
function freshDatabase(): Database {
  counter += 1;
  const database = openDatabase(`whereismyflight-test-${String(counter)}`);
  opened.push(database);
  return database;
}

afterEach(async () => {
  await Promise.all(opened.map((database) => database.delete()));
  opened = [];
});

const flight = (number: number, date: string): TrackedFlight => ({
  flightNumber: { designator: 'AF', form: 'iata', number },
  date,
});
const ADDED = utc('2026-12-21T18:00');

function landedAnswer(): FlightAnswer {
  const own = leg({
    id: 'af1504',
    from: 'CDG',
    to: 'NCE',
    departs: '2026-12-22T11:55',
    arrives: '2026-12-22T13:30',
    status: 'landed',
    actualArrival: '2026-12-22T13:41',
  });
  return {
    operatingFlight: {
      leg: own,
      codeshare: false,
      assignment: { registration: 'F-GKXC', aircraftType: 'A320' },
    },
    legs: [own],
  };
}

describe('Dexie Tracked Flight repository', () => {
  it('starts empty', async () => {
    const repository = createDexieTrackedFlightRepository(freshDatabase());

    expect(await repository.list()).toEqual([]);
  });

  it('adds Tracked Flights and lists them by departure', async () => {
    const repository = createDexieTrackedFlightRepository(freshDatabase());

    expect(
      await repository.add(
        newTrackedFlightRecord(flight(1505, '2026-12-23'), ADDED),
      ),
    ).toBe('added');
    expect(
      await repository.add(
        newTrackedFlightRecord(flight(1504, '2026-12-22'), ADDED),
      ),
    ).toBe('added');

    expect((await repository.list()).map(({ id }) => id)).toEqual([
      'AF1504:2026-12-22',
      'AF1505:2026-12-23',
    ]);
  });

  it('refuses the same flight on the same date twice', async () => {
    const repository = createDexieTrackedFlightRepository(freshDatabase());
    await repository.add(
      newTrackedFlightRecord(flight(1504, '2026-12-22'), ADDED),
    );

    expect(
      await repository.add(
        newTrackedFlightRecord(flight(1504, '2026-12-22'), ADDED + 1),
      ),
    ).toBe('duplicate');
    expect(await repository.list()).toHaveLength(1);
    expect((await repository.get('AF1504:2026-12-22'))?.addedAt).toBe(ADDED);
  });

  it('keeps an updated Snapshot', async () => {
    const repository = createDexieTrackedFlightRepository(freshDatabase());
    const record = newTrackedFlightRecord(flight(1504, '2026-12-22'), ADDED);
    await repository.add(record);

    const updated = recordSnapshot(record, {
      fetchedAt: utc('2026-12-22T13:45'),
      flight: landedAnswer(),
      position: { kind: 'notSeen' },
    });
    await repository.save(updated);

    expect(await repository.get(record.id)).toEqual(updated);
  });

  it('removes a Tracked Flight', async () => {
    const repository = createDexieTrackedFlightRepository(freshDatabase());
    const record = newTrackedFlightRecord(flight(1504, '2026-12-22'), ADDED);
    await repository.add(record);

    await repository.remove(record.id);
    expect(await repository.get(record.id)).toBeUndefined();
  });

  it('removes the Tracked Flights that are over, and only those', async () => {
    const repository = createDexieTrackedFlightRepository(freshDatabase());
    const landed = recordSnapshot(
      newTrackedFlightRecord(flight(1504, '2026-12-22'), ADDED),
      { fetchedAt: utc('2026-12-22T13:45'), flight: landedAnswer() },
    );
    await repository.add(landed);
    await repository.add(
      newTrackedFlightRecord(flight(1505, '2026-12-23'), ADDED),
    );

    expect(await repository.removeOver(utc('2026-12-22T14:00'))).toBe(1);
    expect((await repository.list()).map(({ id }) => id)).toEqual([
      'AF1505:2026-12-23',
    ]);
  });
});

describe('Dexie Settings repository', () => {
  it('starts from the defaults', async () => {
    const repository = createDexieSettingsRepository(freshDatabase());

    expect(await repository.load()).toEqual(DEFAULT_SETTINGS);
  });

  it('loads the Settings it saved', async () => {
    const repository = createDexieSettingsRepository(freshDatabase());
    const settings = {
      accessCode: 'code',
      timeView: 'airline',
      clock: 'device',
    } as const;

    await repository.save(settings);
    expect(await repository.load()).toEqual(settings);
  });

  it('fills in a setting added after they were saved', async () => {
    const database = freshDatabase();
    await database.settings.put({
      id: 'self',
      settings: { timeView: 'airline' } as never,
    });

    expect(await createDexieSettingsRepository(database).load()).toEqual({
      timeView: 'airline',
      clock: 'airport',
    });
  });
});

describe('the database', () => {
  it('holds Tracked Flights and Settings, and nothing else', async () => {
    const database = freshDatabase();
    await database.open();

    expect(database.tables.map(({ name }) => name).sort()).toEqual([
      'settings',
      'trackedFlights',
    ]);
  });
});
