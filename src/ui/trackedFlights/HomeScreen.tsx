import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { CalendarDate } from '../../domain/calendarDate';
import type { TrackedFlight } from '../../domain/flight/trackedFlight';
import {
  newTrackedFlightRecord,
  type TrackedFlightRecord,
} from '../../domain/flight/trackedFlightRecord';
import type { TrackedFlightRepository } from '../../domain/flight/trackedFlightRepository';
import type { Instant } from '../../domain/time';
import { AddFlightForm } from './AddFlightForm';
import { TrackedFlightList } from './TrackedFlightList';

interface HomeScreenProps {
  trackedFlights: TrackedFlightRepository;
  now: () => Instant;
  today: CalendarDate;
  onOpen: (id: string) => void;
}

/** The Tracked Flights, and the form to add one. */
export function HomeScreen({
  trackedFlights,
  now,
  today,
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

  const add = async (flight: TrackedFlight) => {
    const added = await trackedFlights.add(
      newTrackedFlightRecord(flight, now()),
    );
    if (added === 'added') reload();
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
          onOpen={onOpen}
          onRemove={(id) => void remove(id)}
        />
      ) : (
        problem === undefined && <p role="status">{t('app.loading')}</p>
      )}
    </>
  );
}
