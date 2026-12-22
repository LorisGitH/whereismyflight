import { useTranslation } from 'react-i18next';
import type { Registration } from '../../domain/aircraft/aircraft';
import { flightTimes, type FlightTimes } from '../../domain/flight/flightTimes';
import type { Leg } from '../../domain/flight/leg';
import type { Rotation, Turnaround } from '../../domain/flight/rotation';
import type { Instant } from '../../domain/time';
import { FlightCardBody } from '../card/FlightCardBody';
import type { TimeFormatter } from '../timeFormat';

interface RotationListProps {
  rotation: Rotation;
  registration: Registration;
  /** The Tracked Flight's times in the chosen Time View. */
  trackedTimes: FlightTimes;
  /** The Minimum Turnaround the Aircraft needs before the Tracked Flight. */
  minimumTurnaround: number;
  /** Where the Aircraft is now, with the credit for the Position Source. */
  whereabouts?: string;
  now: Instant;
  time: TimeFormatter;
}

/**
 * The plane's day: a card per Leg since the Overnight Stop, the Turnaround between
 * them, and the Tracked Flight at the end.
 */
export function RotationList({
  rotation,
  registration,
  trackedTimes,
  minimumTurnaround,
  whereabouts,
  now,
  time,
}: RotationListProps) {
  const { t } = useTranslation();
  const { legs, turnarounds, trackedLeg, inboundLeg } = rotation;
  const overnightStop = legs[0]?.origin ?? trackedLeg.origin;

  const legItem = (leg: Leg) => {
    const inbound = leg.id === inboundLeg?.id;
    const status = t(`legStatus.${leg.status}`);
    return (
      <li
        key={leg.id}
        className={`card leg-card${inbound ? ' leg-card--inbound' : ''}`}
      >
        <FlightCardBody
          leg={leg}
          times={flightTimes(leg, undefined, 'airline')}
          now={now}
          time={time}
          showPlanned
        />
        <p className="leg-card__footer">
          <span className="leg-card__flight">{leg.flightNumber}</span>
          <span className={inbound ? undefined : 'muted'}>
            {inbound ? t('rotation.inbound', { status }) : status}
          </span>
        </p>
      </li>
    );
  };

  const turnaroundItem = (turnaround: Turnaround, before: Leg) => {
    const beforeTracked = before.id === trackedLeg.id;
    const tight =
      beforeTracked &&
      turnaround.minutes >= 0 &&
      turnaround.minutes < minimumTurnaround;
    const airport = turnaround.airport.code;
    const text =
      turnaround.minutes < 0
        ? t('rotation.short', { minutes: -turnaround.minutes, airport })
        : tight
          ? t('rotation.tight', {
              minutes: turnaround.minutes,
              airport,
              needed: minimumTurnaround,
            })
          : t('rotation.onGround', { minutes: turnaround.minutes, airport });
    return (
      <li key={`${before.id}-turnaround`} className="turnaround">
        <span
          className={`turnaround__chip${tight || turnaround.minutes < 0 ? ' turnaround__chip--warn' : ''}`}
        >
          {text}
        </span>
      </li>
    );
  };

  return (
    <section className="rotation-section" aria-labelledby="rotation-title">
      <div>
        <h2 id="rotation-title" className="section-title">
          {t('rotation.title')}
        </h2>
        <p className="muted">
          {t('rotation.since', { registration, city: overnightStop.city })}
        </p>
      </div>
      {whereabouts && <p className="whereabouts">{whereabouts}</p>}
      <ol className="rotation" aria-label={t('rotation.title')}>
        {legs.flatMap((leg, index) => {
          const items =
            leg.id === trackedLeg.id
              ? [
                  <li key={leg.id} className="card yours">
                    <span className="pill pill--accent">
                      {t('rotation.yours')}
                    </span>
                    <span className="yours__route">
                      {t('rotation.yoursRoute', {
                        flight: leg.flightNumber,
                        from: leg.origin.code,
                        to: leg.destination.code,
                      })}
                    </span>
                    <span
                      className={
                        trackedTimes.delayMinutes > 0 ? 'late' : 'on-time'
                      }
                    >
                      {time.clockTime(trackedTimes.departure, leg.origin)}
                    </span>
                  </li>,
                ]
              : [legItem(leg)];
          const turnaround = turnarounds[index];
          const next = legs[index + 1];
          return turnaround && next
            ? [...items, turnaroundItem(turnaround, next)]
            : items;
        })}
      </ol>
      {whereabouts && <p className="credit">{t('plane.positionCredit')}</p>}
    </section>
  );
}
