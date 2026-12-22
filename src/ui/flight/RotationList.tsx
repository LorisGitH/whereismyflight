import { useTranslation } from 'react-i18next';
import type { Leg } from '../../domain/flight/leg';
import type { Rotation } from '../../domain/flight/rotation';
import type { TimeFormatter } from '../timeFormat';
import { describeLegTimes } from './describeLegTimes';

/** Each Leg since the Overnight Stop, with the Turnaround between them. */
export function RotationList({
  rotation,
  time,
}: {
  rotation: Rotation;
  time: TimeFormatter;
}) {
  const { t } = useTranslation();

  const legItem = (leg: Leg) => {
    const inbound = leg.id === rotation.inboundLeg?.id;
    const yours = leg.id === rotation.trackedLeg.id;
    return (
      <li
        key={leg.id}
        className={`leg${inbound ? ' leg--inbound' : ''}${yours ? ' leg--yours' : ''}`}
      >
        <p className="leg__heading">
          <span>
            {t('rotation.leg', {
              flight: leg.flightNumber,
              from: leg.origin.code,
              to: leg.destination.code,
            })}
          </span>{' '}
          {inbound && <span className="badge">{t('rotation.inbound')}</span>}
          {yours && <span className="badge">{t('rotation.yours')}</span>}
        </p>
        <p className="leg__times">{describeLegTimes(leg, t, time)}</p>
        <p className="leg__status">{t(`legStatus.${leg.status}`)}</p>
      </li>
    );
  };

  return (
    <section className="card" aria-labelledby="rotation-title">
      <h3 id="rotation-title" className="card__title">
        {t('rotation.title')}
      </h3>
      <ol className="rotation" aria-label={t('rotation.title')}>
        {rotation.legs.flatMap((leg, index) => {
          const turnaround = rotation.turnarounds[index];
          return turnaround
            ? [
                legItem(leg),
                <li key={`${leg.id}-turnaround`} className="turnaround">
                  {turnaround.minutes >= 0
                    ? t('rotation.onGround', {
                        minutes: turnaround.minutes,
                        airport: turnaround.airport.code,
                      })
                    : t('rotation.short', {
                        minutes: -turnaround.minutes,
                        airport: turnaround.airport.code,
                      })}
                </li>,
              ]
            : [legItem(leg)];
        })}
      </ol>
    </section>
  );
}
