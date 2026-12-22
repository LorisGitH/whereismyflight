import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { predictDeparture } from '../../domain/flight/prediction';
import { refreshTrackedFlight } from '../../domain/flight/refresh';
import { buildRotation } from '../../domain/flight/rotation';
import { formatTicketedFlightNumber } from '../../domain/flight/ticketedFlightNumber';
import type { TrackedFlightRecord } from '../../domain/flight/trackedFlightRecord';
import type { TrackedFlightRepository } from '../../domain/flight/trackedFlightRepository';
import type { ProxyApi, ProxyProblem } from '../../domain/proxyApi';
import { minutesBetween, type Instant } from '../../domain/time';
import { formatLocalTime } from '../time';
import { describeProblem } from './describeProblem';
import { PlaneSection } from './PlaneSection';
import { PredictionSection } from './PredictionSection';
import { RotationList } from './RotationList';

interface FlightScreenProps {
  id: string;
  trackedFlights: TrackedFlightRepository;
  proxy: ProxyApi;
  accessCode: string;
  now: () => Instant;
  /** The phone's time zone, for when data was fetched. */
  timeZone: string;
}

type View =
  | { status: 'loading' }
  | { status: 'missing' }
  | { status: 'storageFailed' }
  | {
      status: 'refreshing' | 'ready';
      record: TrackedFlightRecord;
      problem?: ProxyProblem;
    };

/**
 * One Tracked Flight: its plane, where that plane is, the Predicted Departure and the
 * Rotation. It is looked up again on opening; the last Snapshot shows meanwhile, and
 * stays when the lookup fails.
 */
export function FlightScreen({
  id,
  trackedFlights,
  proxy,
  accessCode,
  now,
  timeZone,
}: FlightScreenProps) {
  const { t } = useTranslation();
  const [view, setView] = useState<View>({ status: 'loading' });

  useEffect(() => {
    let active = true;
    // A function, so TypeScript doesn't assume `active` is still true after the lookup.
    const stillActive = () => active;
    trackedFlights
      .get(id)
      .then(async (stored) => {
        if (!stillActive()) return;
        if (!stored) {
          setView({ status: 'missing' });
          return;
        }
        setView({ status: 'refreshing', record: stored });
        const { record, problem } = await refreshTrackedFlight({
          record: stored,
          proxy,
          repository: trackedFlights,
          accessCode,
          now,
        });
        if (stillActive()) {
          setView({ status: 'ready', record, ...(problem ? { problem } : {}) });
        }
      })
      .catch(() => {
        if (stillActive()) setView({ status: 'storageFailed' });
      });
    return () => {
      active = false;
    };
  }, [id, trackedFlights, proxy, accessCode, now]);

  if (view.status === 'loading') {
    return <p role="status">{t('app.loading')}</p>;
  }
  if (view.status === 'missing' || view.status === 'storageFailed') {
    return (
      <p role="alert" className="field__error">
        {view.status === 'missing'
          ? t('flight.missing')
          : t('app.storageUnavailable')}
      </p>
    );
  }

  const { record, problem } = view;
  const { snapshot, trackedFlight } = record;
  const operatingFlight = snapshot?.flight.operatingFlight;
  const leg = operatingFlight?.leg;
  const built = snapshot && leg && buildRotation(snapshot.flight.legs, leg.id);
  const rotation = built?.ok ? built.rotation : undefined;
  const assignment = operatingFlight?.assignment;
  const prediction =
    rotation && assignment
      ? predictDeparture(rotation, assignment.aircraftType)
      : undefined;

  const dataAge = () => {
    if (!snapshot) {
      return view.status === 'refreshing' ? t('flight.lookingUp') : undefined;
    }
    const fetchedAt = formatLocalTime(snapshot.fetchedAt, timeZone);
    if (problem?.error === 'unreachable') {
      return t('flight.offlineUpdated', { time: fetchedAt });
    }
    const minutes = minutesBetween(snapshot.fetchedAt, now());
    if (minutes < 1) return t('flight.updatedJustNow');
    if (minutes < 60) return t('flight.updatedMinutesAgo', { minutes });
    return t('flight.updatedAt', { time: fetchedAt });
  };
  // Offline with a Snapshot, the "Offline · updated" line says it all.
  const showProblem = problem && !(problem.error === 'unreachable' && snapshot);

  return (
    <article className="flight-screen" aria-labelledby="flight-title">
      <header className="flight-screen__header">
        <h2 id="flight-title" className="flight-screen__title">
          {formatTicketedFlightNumber(trackedFlight.flightNumber)}
        </h2>
        {leg && (
          <>
            {operatingFlight.codeshare && (
              <p className="muted">
                {t('flight.operatedAs', { flight: leg.flightNumber })}
              </p>
            )}
            <p>
              {t('flight.route', {
                fromCity: leg.origin.city,
                from: leg.origin.code,
                toCity: leg.destination.city,
                to: leg.destination.code,
              })}
            </p>
            <p>
              {t('flight.scheduledDeparture', {
                time: formatLocalTime(
                  leg.departure.scheduled,
                  leg.origin.timeZone,
                ),
              })}
            </p>
          </>
        )}
        {dataAge() && (
          <p className="muted" role="status">
            {dataAge()}
          </p>
        )}
      </header>
      {showProblem && (
        <p role="alert" className="field__error">
          {describeProblem(problem, trackedFlight, t)}
        </p>
      )}
      {snapshot && leg && (
        <>
          <PlaneSection
            record={record}
            rotation={rotation}
            timeZone={timeZone}
          />
          <PredictionSection
            prediction={prediction}
            timeZone={leg.origin.timeZone}
          />
          {assignment && rotation && <RotationList rotation={rotation} />}
        </>
      )}
    </article>
  );
}
