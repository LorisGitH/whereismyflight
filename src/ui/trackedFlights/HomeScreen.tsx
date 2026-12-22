import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { CalendarDate } from '../../domain/calendarDate';
import type { TrackedFlightRefresher } from '../../domain/flight/refresh';
import { isRefreshable, isStale } from '../../domain/flight/refreshPolicy';
import type { TrackedFlight } from '../../domain/flight/trackedFlight';
import {
  newTrackedFlightRecord,
  type TrackedFlightRecord,
} from '../../domain/flight/trackedFlightRecord';
import type { TrackedFlightRepository } from '../../domain/flight/trackedFlightRepository';
import type { Clock } from '../../domain/settings/settings';
import type { Instant } from '../../domain/time';
import { createTimeFormatter } from '../timeFormat';
import { AddFlightForm } from './AddFlightForm';
import { TrackedFlightList } from './TrackedFlightList';

interface HomeScreenProps {
  trackedFlights: TrackedFlightRepository;
  refresher: TrackedFlightRefresher;
  now: () => Instant;
  today: CalendarDate;
  clock: Clock;
  /** The phone's time zone, for Device Time. */
  timeZone: string;
  onOpen: (id: string) => void;
}

/**
 * The Tracked Flights, and the form to add one. Opening it looks up the stale flights
 * within the Lookahead Window, one after another; a flight is looked up once added.
 */
export function HomeScreen({
  trackedFlights,
  refresher,
  now,
  today,
  clock,
  timeZone,
  onOpen,
}: HomeScreenProps) {
  const { t } = useTranslation();
  const [records, setRecords] = useState<TrackedFlightRecord[]>();
  const [problem, setProblem] = useState<'loadFailed' | 'saveFailed'>();
  // Bumped after each change, so the list is read again.
  const [version, setVersion] = useState(0);
  const reload = () => {
    setVersion((current) => current + 1);
  };

  useEffect(() => {
    let active = true;
    trackedFlights.list().then(
      (listed) => {
        if (active) setRecords(listed);
      },
      () => {
        if (active) setProblem('loadFailed');
      },
    );
    return () => {
      active = false;
    };
  }, [trackedFlights, version]);

  useEffect(() => {
    let active = true;
    // A function, so TypeScript doesn't assume `active` is still true after a lookup.
    const stillActive = () => active;
    const refreshStale = async () => {
      for (const record of await trackedFlights.list()) {
        if (!stillActive()) return;
        if (!isRefreshable(record, now()) || !isStale(record, now())) continue;
        await refresher.refresh(record);
        if (stillActive()) setVersion((current) => current + 1);
      }
    };
    // A failed lookup leaves the flight as it was; its own screen says why.
    refreshStale().catch(() => undefined);
    return () => {
      active = false;
    };
  }, [trackedFlights, refresher, now]);

  const add = async (flight: TrackedFlight) => {
    const record = newTrackedFlightRecord(flight, now());
    const added = await trackedFlights.add(record);
    if (added !== 'added') return added;
    reload();
    if (isRefreshable(record, now())) {
      void refresher
        .refresh(record)
        .then(reload)
        .catch(() => undefined);
    }
    return added;
  };

  const remove = async (id: string) => {
    try {
      await trackedFlights.remove(id);
      setProblem(undefined);
      reload();
    } catch {
      setProblem('saveFailed');
    }
  };

  return (
    <>
      <AddFlightForm today={today} onAdd={add} />
      {problem && (
        <p role="alert" className="field__error">
          {problem === 'loadFailed'
            ? t('app.storageUnavailable')
            : t('app.saveFailed')}
        </p>
      )}
      {records ? (
        <TrackedFlightList
          records={records}
          now={now()}
          time={createTimeFormatter(clock, timeZone, now())}
          onOpen={onOpen}
          onRemove={(id) => void remove(id)}
        />
      ) : (
        problem === undefined && <p role="status">{t('app.loading')}</p>
      )}
    </>
  );
}
