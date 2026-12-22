import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { predictDeparture } from '../../domain/flight/prediction';
import type { TrackedFlightRefresher } from '../../domain/flight/refresh';
import {
  isRefreshable,
  stopsRefreshing,
} from '../../domain/flight/refreshPolicy';
import { isWithinLookahead } from '../../domain/flight/lookahead';
import { buildRotation } from '../../domain/flight/rotation';
import { formatTicketedFlightNumber } from '../../domain/flight/ticketedFlightNumber';
import type { TrackedFlightRecord } from '../../domain/flight/trackedFlightRecord';
import type { TrackedFlightRepository } from '../../domain/flight/trackedFlightRepository';
import type { ProxyProblem } from '../../domain/proxyApi';
import type { Clock, TimeView } from '../../domain/settings/settings';
import { minutesBetween, type Instant } from '../../domain/time';
import { formatLocalTime } from '../time';
import { createTimeFormatter } from '../timeFormat';
import { describeProblem } from './describeProblem';
import { PlaneSection } from './PlaneSection';
import { DepartureSection } from './DepartureSection';
import {
  createRefreshLoop,
  documentVisibility,
  type PageVisibility,
  type RefreshLoop,
} from './refreshLoop';
import { RotationList } from './RotationList';
import { TimeSwitches } from './TimeSwitches';

interface FlightScreenProps {
  id: string;
  trackedFlights: TrackedFlightRepository;
  refresher: TrackedFlightRefresher;
  now: () => Instant;
  /** The phone's time zone, for when data was fetched. */
  timeZone: string;
  visibility?: PageVisibility;
  timeView: TimeView;
  clock: Clock;
  onTimeView: (timeView: TimeView) => void;
  onClock: (clock: Clock) => void;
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
 * Rotation. It is looked up on opening, then every few minutes while visible, and on
 * demand (ADR 0006); the last Snapshot shows meanwhile, and stays when a lookup fails.
 */
export function FlightScreen({
  id,
  trackedFlights,
  refresher,
  now,
  timeZone,
  visibility = documentVisibility,
  timeView,
  clock,
  onTimeView,
  onClock,
}: FlightScreenProps) {
  const { t } = useTranslation();
  const [view, setView] = useState<View>({ status: 'loading' });
  const loop = useRef<RefreshLoop>(undefined);
  // Re-renders every half minute, so "Updated 3 min ago" stays true.
  const [, setTick] = useState(0);

  useEffect(() => {
    const ticker = setInterval(() => {
      setTick((tick) => tick + 1);
    }, 30_000);
    return () => {
      clearInterval(ticker);
    };
  }, []);

  useEffect(() => {
    let active = true;
    // A function, so TypeScript doesn't assume `active` is still true after a lookup.
    const stillActive = () => active;
    let latest: TrackedFlightRecord | undefined;

    trackedFlights
      .get(id)
      .then((stored) => {
        if (!stillActive()) return;
        if (!stored) {
          setView({ status: 'missing' });
          return;
        }
        latest = stored;
        setView({ status: 'ready', record: stored });
        const refreshLoop = createRefreshLoop({
          async refresh() {
            // The stored record is the truth: it holds the Registration last seen.
            const current = await trackedFlights.get(id);
            if (!stillActive()) return 'stop';
            if (!current) {
              setView({ status: 'missing' });
              return 'stop';
            }
            setView({ status: 'refreshing', record: current });
            const { record, problem } = await refresher.refresh(current);
            latest = record;
            if (stillActive()) {
              setView({
                status: 'ready',
                record,
                ...(problem ? { problem } : {}),
              });
            }
            if (!problem) return 'ok';
            return stopsRefreshing(problem) ? 'stop' : 'failed';
          },
          canRefresh: () =>
            latest !== undefined && isRefreshable(latest, now()),
          visibility,
          lastRefreshedAt: stored.snapshot?.fetchedAt,
          now,
        });
        loop.current = refreshLoop;
        refreshLoop.start();
      })
      .catch(() => {
        if (stillActive()) setView({ status: 'storageFailed' });
      });

    return () => {
      active = false;
      loop.current?.stop();
      loop.current = undefined;
    };
  }, [id, trackedFlights, refresher, now, visibility]);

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
  const refreshable = isRefreshable(record, now());
  const time = createTimeFormatter(clock, timeZone, now());
  const beyondLookahead = !isWithinLookahead(trackedFlight.date, now());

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
                time: time.at(leg.departure.scheduled, leg.origin),
              })}
            </p>
          </>
        )}
        <div className="flight-screen__freshness">
          {dataAge() && (
            <p className="muted" role="status">
              {dataAge()}
            </p>
          )}
          {refreshable && (
            <button
              type="button"
              className="button button--quiet"
              disabled={view.status === 'refreshing'}
              onClick={() => void loop.current?.refreshNow()}
            >
              {view.status === 'refreshing'
                ? t('flight.refreshing')
                : t('flight.refresh')}
            </button>
          )}
        </div>
      </header>
      <TimeSwitches
        timeView={timeView}
        clock={clock}
        onTimeView={onTimeView}
        onClock={onClock}
      />
      {time.zoneName && (
        <p className="muted">
          {t('switches.deviceZone', { zone: time.zoneName })}
        </p>
      )}
      {beyondLookahead && !problem && (
        <p className="muted">{t('problem.beyondLookahead')}</p>
      )}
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
            time={time}
          />
          <DepartureSection
            leg={leg}
            prediction={prediction}
            timeView={timeView}
            time={time}
          />
          {assignment && rotation && (
            <RotationList rotation={rotation} time={time} />
          )}
        </>
      )}
    </article>
  );
}
