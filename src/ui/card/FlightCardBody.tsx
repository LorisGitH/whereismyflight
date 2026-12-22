import type { CSSProperties } from 'react';
import { useTranslation } from 'react-i18next';
import type { FlightTimes } from '../../domain/flight/flightTimes';
import type { Leg } from '../../domain/flight/leg';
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
