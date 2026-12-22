import { useTranslation } from 'react-i18next';
import { mostReliableTime, type Leg } from '../../domain/flight/leg';
import type { PredictionResult } from '../../domain/flight/prediction';
import type { TimeView } from '../../domain/settings/settings';
import type { TimeFormatter } from '../timeFormat';

interface PredictionCardProps {
  /** The Tracked Flight's own Leg. */
  leg: Leg;
  /** Absent while the flight is Unassigned. */
  prediction: PredictionResult | undefined;
  timeView: TimeView;
  time: TimeFormatter;
}

/**
 * How the Predicted Departure was reached, step by step and labelled as an estimate
 * (ADR 0007), next to the airline's time; or why there is none.
 */
export function PredictionCard({
  leg,
  prediction,
  timeView,
  time,
}: PredictionCardProps) {
  const { t } = useTranslation();
  const at = (instant: number) => time.clockTime(instant, leg.origin);

  if (prediction?.kind !== 'predicted') {
    return (
      <section className="card" aria-labelledby="prediction-title">
        <h2 id="prediction-title" className="card__title">
          {t('prediction.title')}
        </h2>
        <p className="muted">
          {prediction
            ? t(`prediction.${prediction.reason}`)
            : t('prediction.unassigned')}
        </p>
      </section>
    );
  }

  const { steps } = prediction;
  const [airlineKind, airlineTime] = mostReliableTime(leg.departure);
  return (
    <section className="card" aria-labelledby="prediction-title">
      <div className="card__header">
        <h2 id="prediction-title" className="card__title">
          {timeView === 'predicted'
            ? t('prediction.why', { time: at(prediction.departure) })
            : t('prediction.title')}
        </h2>
        <span className="pill pill--small">{t('prediction.estimate')}</span>
      </div>
      <dl className="steps">
        <div>
          <dt>
            {t(`prediction.inbound_${steps.inboundArrivalKind}`, {
              flight: steps.inboundLeg.flightNumber,
            })}
          </dt>
          <dd>
            {time.clockTime(steps.inboundArrival, steps.inboundLeg.destination)}
          </dd>
        </div>
        <div>
          <dt>
            {t(
              steps.turnaround.known
                ? 'prediction.turnaround'
                : 'prediction.turnaroundUnknownType',
              { type: steps.turnaround.name },
            )}
          </dt>
          <dd>
            {t('prediction.turnaroundMinutes', {
              minutes: steps.turnaround.minutes,
            })}
          </dd>
        </div>
        <div className="steps__result">
          <dt>{t('prediction.result')}</dt>
          <dd className={prediction.delayMinutes > 0 ? 'late' : 'on-time'}>
            {at(prediction.departure)}
          </dd>
        </div>
        <div>
          <dt>
            {t('prediction.airline', { kind: t(`timeKind.${airlineKind}`) })}
          </dt>
          <dd className="muted">{at(airlineTime)}</dd>
        </div>
      </dl>
      {steps.heldBySchedule && (
        <p className="muted">
          {t('prediction.heldBySchedule', {
            earliest: at(steps.earliestDeparture),
          })}
        </p>
      )}
    </section>
  );
}
