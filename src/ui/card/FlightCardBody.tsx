import type { CSSProperties } from 'react';
import { useTranslation } from 'react-i18next';
import type { FlightTimes } from '../../domain/flight/flightTimes';
import type { Airport, Leg } from '../../domain/flight/leg';
import {
  flightMinutes,
  legProgress,
  minutesLeft,
} from '../../domain/flight/legProgress';
import type { Instant } from '../../domain/time';
import { PlaneIcon } from '../icons';
import type { TimeFormatter } from '../timeFormat';
import type { Note } from './delayNote';
import { formatDuration } from './formatDuration';

interface FlightCardBodyProps {
  leg: Leg;
  times: FlightTimes;
  now: Instant;
  time: TimeFormatter;
  /** Under the departure; where the time comes from when absent. */
  departureNote?: Note;
  /** Under the arrival; where the time comes from when absent. */
  arrivalNote?: Note;
  /** Says how long until departure, under the flight time. */
  countdown?: boolean;
  /** Adds the scheduled time under an actual or expected time that differs from it. */
  showPlanned?: boolean;
}

/**
 * A flight as a card shows it: the two airports, a track with the plane as far along as
 * the Leg has flown, and the departure and arrival around the flight time. Only spans, so
 * it can sit inside a button.
 */
export function FlightCardBody({
  leg,
  times,
  now,
  time,
  departureNote,
  arrivalNote,
  countdown = false,
  showPlanned = false,
}: FlightCardBodyProps) {
  const { t } = useTranslation();
  const left = minutesLeft(leg, now);
  const untilDeparture = Math.round((times.departure - now) / 60_000);
  const departure = departureNote ?? {
    text: t(`card.departure.${times.departureSource}`),
  };
  const arrival = arrivalNote ?? {
    text: t(`card.arrival.${times.arrivalSource}`),
  };

  /** "Planned 08:00" when the time shown is the airline's actual or expected one, and moved. */
  const planned = (
    shown: Instant,
    source: FlightTimes['departureSource'],
    scheduled: Instant,
    airport: Airport,
  ) => {
    if (!showPlanned || source === 'scheduled' || source === 'predicted') {
      return null;
    }
    const plannedTime = time.clockTime(scheduled, airport);
    if (plannedTime === time.clockTime(shown, airport)) return null;
    return (
      <span className="note">{t('card.planned', { time: plannedTime })}</span>
    );
  };

  return (
    <span className="flight-card">
      <span className="route">
        <span className="route__end">
          <span className="route__city">{leg.origin.city}</span>
          <span className="route__code">{leg.origin.code}</span>
        </span>
        <span className="route__end route__end--to">
          <span className="route__city">{leg.destination.city}</span>
          <span className="route__code">{leg.destination.code}</span>
        </span>
      </span>
      <ProgressTrack progress={legProgress(leg, now)} />
      <span className="times">
        <span className="times__end">
          <span className="times__time">
            {time.clockTime(times.departure, leg.origin)}
          </span>
          <NoteText note={departure} />
          {planned(
            times.departure,
            times.departureSource,
            leg.departure.scheduled,
            leg.origin,
          )}
        </span>
        <span className="times__middle">
          <span className="pill">
            {left === undefined
              ? formatDuration(flightMinutes(leg), t)
              : t('card.left', { duration: formatDuration(left, t) })}
          </span>
          {countdown && leg.status === 'scheduled' && untilDeparture > 0 && (
            <span className="note">
              {t('card.leavesIn', {
                duration: formatDuration(untilDeparture, t),
              })}
            </span>
          )}
        </span>
        <span className="times__end times__end--to">
          <span className="times__time">
            {time.clockTime(times.arrival, leg.destination)}
          </span>
          <NoteText note={arrival} />
          {planned(
            times.arrival,
            times.arrivalSource,
            leg.arrival.scheduled,
            leg.destination,
          )}
        </span>
      </span>
    </span>
  );
}

function NoteText({ note }: { note: Note }) {
  const tone =
    note.tone === 'late' ? ' late' : note.tone === 'onTime' ? ' on-time' : '';
  return <span className={`note${tone}`}>{note.text}</span>;
}

/** The plane on its track: `progress` from 0 (not left) to 1 (landed). */
export function ProgressTrack({
  progress,
  pending = false,
}: {
  progress: number;
  /** Nothing known yet: a dashed track. */
  pending?: boolean;
}) {
  const style = { '--progress': String(progress) } as CSSProperties;
  return (
    <span
      className={`track${pending ? ' track--pending' : ''}`}
      style={style}
      aria-hidden="true"
    >
      <span className="track__rail" />
      <span className="track__done" />
      <span className="track__plane">
        <PlaneIcon />
      </span>
    </span>
  );
}
