import { useTranslation } from 'react-i18next';
import { mostReliableTime, type Leg } from '../../domain/flight/leg';
import type { PredictionResult } from '../../domain/flight/prediction';
import type { TimeView } from '../../domain/settings/settings';
import { minutesBetween } from '../../domain/time';
import type { TimeFormatter } from '../timeFormat';

interface DepartureSectionProps {
  /** The Tracked Flight's own Leg. */
  leg: Leg;
  /** Absent while the flight is Unassigned. */
  prediction: PredictionResult | undefined;
  timeView: TimeView;
  time: TimeFormatter;
}

/**
 * When the Tracked Flight leaves. The Time View picks the headline: the Predicted
 * Departure, labelled as an estimate with its steps (ADR 0007), or the Airline Times;
 * the other shows smaller below. Without a prediction, the airline's time leads.
 */
export function DepartureSection({
  leg,
  prediction,
  timeView,
  time,
}: DepartureSectionProps) {
  const { t } = useTranslation();
  const at = (instant: number) => time.at(instant, leg.origin);

  const [airlineKind, airlineTime] = mostReliableTime(leg.departure);
  const airlineDelay = minutesBetween(leg.departure.scheduled, airlineTime);
  const predicted = prediction?.kind === 'predicted' ? prediction : undefined;
  const predictedLeads = timeView === 'predicted' && predicted !== undefined;

  const delay = (minutes: number) => (
    <span className={minutes > 0 ? 'late' : 'on-time'}>
      {minutes > 0 ? t('departure.late', { minutes }) : t('departure.onTime')}
    </span>
  );

  const predictedAside = () => {
    if (!prediction) return t('prediction.unassigned');
    if (!predicted) {
      return prediction.kind === 'unavailable'
        ? t(`prediction.${prediction.reason}`)
        : undefined;
    }
    return predicted.delayMinutes > 0
      ? t('departure.predictedAsideLate', {
          time: at(predicted.departure),
          minutes: predicted.delayMinutes,
        })
      : t('departure.predictedAsideOnTime', { time: at(predicted.departure) });
  };

  return (
    <section className="card" aria-labelledby="departure-title">
      <div className="card__header">
        <h3 id="departure-title" className="card__title">
          {t('departure.title')}
        </h3>
        {predictedLeads && (
          <span className="badge">{t('departure.estimate')}</span>
        )}
      </div>
      <p className="prediction__value">
        <span className="prediction__time">
          {predictedLeads ? at(predicted.departure) : at(airlineTime)}
        </span>{' '}
        {delay(predictedLeads ? predicted.delayMinutes : airlineDelay)}
      </p>
      <p className="muted">
        {predictedLeads ? t('departure.predicted') : t('departure.airline')}
      </p>
      {predictedLeads ? (
        <>
          <ol className="prediction__steps">
            <li>
              {t(`prediction.inbound_${predicted.steps.inboundArrivalKind}`, {
                flight: predicted.steps.inboundLeg.flightNumber,
                time: time.at(
                  predicted.steps.inboundArrival,
                  predicted.steps.inboundLeg.destination,
                ),
              })}
            </li>
            <li>
              {t(
                predicted.steps.turnaround.known
                  ? 'prediction.turnaround'
                  : 'prediction.turnaroundUnknownType',
                {
                  minutes: predicted.steps.turnaround.minutes,
                  type: predicted.steps.turnaround.name,
                },
              )}
            </li>
            <li>
              {predicted.steps.heldBySchedule
                ? t('prediction.heldBySchedule', {
                    earliest: at(predicted.steps.earliestDeparture),
                    scheduled: at(predicted.steps.scheduledDeparture),
                  })
                : t('prediction.result', {
                    time: at(predicted.steps.earliestDeparture),
                  })}
            </li>
          </ol>
          <p className="muted">
            {t('departure.airlineAside', {
              time: at(airlineTime),
              kind: t(`timeKind.${airlineKind}`),
            })}
          </p>
        </>
      ) : (
        predictedAside() && <p className="muted">{predictedAside()}</p>
      )}
    </section>
  );
}
