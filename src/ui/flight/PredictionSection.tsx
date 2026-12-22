import { useTranslation } from 'react-i18next';
import type { PredictionResult } from '../../domain/flight/prediction';
import { formatLocalTime } from '../time';

interface PredictionSectionProps {
  /** Absent while the flight is Unassigned. */
  prediction: PredictionResult | undefined;
  /** The departure airport's time zone. */
  timeZone: string;
}

/** The Predicted Departure and each step behind it, labelled as an estimate (ADR 0007). */
export function PredictionSection({
  prediction,
  timeZone,
}: PredictionSectionProps) {
  const { t } = useTranslation();
  const at = (instant: number) => formatLocalTime(instant, timeZone);

  const body = () => {
    if (!prediction) {
      return <p className="muted">{t('prediction.unassigned')}</p>;
    }
    if (prediction.kind === 'unavailable') {
      return <p className="muted">{t(`prediction.${prediction.reason}`)}</p>;
    }
    const { steps, departure, delayMinutes } = prediction;
    const { inboundLeg, turnaround } = steps;
    return (
      <>
        <p className="prediction__value">
          <span className="prediction__time">{at(departure)}</span>{' '}
          <span className={delayMinutes > 0 ? 'late' : 'on-time'}>
            {delayMinutes > 0
              ? t('prediction.late', { minutes: delayMinutes })
              : t('prediction.onTime')}
          </span>
        </p>
        <ol className="prediction__steps">
          <li>
            {t(`prediction.inbound_${steps.inboundArrivalKind}`, {
              flight: inboundLeg.flightNumber,
              time: formatLocalTime(
                steps.inboundArrival,
                inboundLeg.destination.timeZone,
              ),
            })}
          </li>
          <li>
            {t(
              turnaround.known
                ? 'prediction.turnaround'
                : 'prediction.turnaroundUnknownType',
              { minutes: turnaround.minutes, type: turnaround.name },
            )}
          </li>
          <li>
            {steps.heldBySchedule
              ? t('prediction.heldBySchedule', {
                  earliest: at(steps.earliestDeparture),
                  scheduled: at(steps.scheduledDeparture),
                })
              : t('prediction.result', { time: at(steps.earliestDeparture) })}
          </li>
        </ol>
      </>
    );
  };

  return (
    <section className="card" aria-labelledby="prediction-title">
      <div className="card__header">
        <h3 id="prediction-title" className="card__title">
          {t('prediction.title')}
        </h3>
        <span className="badge">{t('prediction.estimate')}</span>
      </div>
      {body()}
    </section>
  );
}
