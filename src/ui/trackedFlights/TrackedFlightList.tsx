import { useTranslation } from 'react-i18next';
import { flightTimes } from '../../domain/flight/flightTimes';
import { formatTicketedFlightNumber } from '../../domain/flight/ticketedFlightNumber';
import type { TrackedFlightRecord } from '../../domain/flight/trackedFlightRecord';
import {
  summarizeTrackedFlight,
  type TrackedFlightSummary,
} from '../../domain/flight/trackedFlightSummary';
import type { Instant } from '../../domain/time';
import { delayNote } from '../card/delayNote';
import { FlightCardBody, ProgressTrack } from '../card/FlightCardBody';
import { RemoveIcon } from '../icons';
import { formatCalendarDate } from '../time';
import type { TimeFormatter } from '../timeFormat';

interface TrackedFlightListProps {
  records: readonly TrackedFlightRecord[];
  now: Instant;
  time: TimeFormatter;
  onOpen: (id: string) => void;
  onRemove: (id: string) => void;
}

/** One card per Tracked Flight: tapping it opens the flight. */
export function TrackedFlightList({
  records,
  now,
  time,
  onOpen,
  onRemove,
}: TrackedFlightListProps) {
  const { t } = useTranslation();

  if (records.length === 0) {
    return (
      <section className="card empty" aria-labelledby="empty-title">
        <h2 id="empty-title" className="card__title">
          {t('trackedFlights.emptyTitle')}
        </h2>
        <p className="muted">{t('trackedFlights.emptyBody')}</p>
      </section>
    );
  }

  /** The footer tag: the plane once known. */
  const tag = (flight: string, summary: TrackedFlightSummary) => {
    switch (summary.kind) {
      case 'beyondLookahead':
      case 'notFetched':
        return undefined;
      case 'cancelled':
        return t('trackedFlights.tag', {
          flight,
          detail: t('summary.cancelled'),
        });
      case 'unassigned':
        return t('trackedFlights.tag', {
          flight,
          detail: t('trackedFlights.noPlane'),
        });
      case 'assigned':
        return t('trackedFlights.tag', {
          flight,
          detail: summary.registration,
        });
    }
  };

  /** A cancelled flight has no prediction: the airline's times. */
  const cardTimes = (
    summary: Extract<TrackedFlightSummary, { leg: unknown }>,
  ) =>
    'times' in summary
      ? summary.times
      : flightTimes(summary.leg, undefined, 'airline');

  return (
    <ul className="flights" aria-label={t('trackedFlights.listTitle')}>
      {records.map((record) => {
        const flight = formatTicketedFlightNumber(
          record.trackedFlight.flightNumber,
        );
        const date = formatCalendarDate(record.trackedFlight.date);
        const summary = summarizeTrackedFlight(record, now);
        const footer = tag(flight, summary);
        return (
          <li key={record.id} className="card flight">
            <button
              type="button"
              className="flight__open"
              aria-label={t('flight.openLabel', { flight, date })}
              onClick={() => {
                onOpen(record.id);
              }}
            >
              {'leg' in summary ? (
                <FlightCardBody
                  leg={summary.leg}
                  times={cardTimes(summary)}
                  now={now}
                  time={time}
                  departureNote={
                    summary.kind === 'cancelled'
                      ? { text: t('summary.cancelled'), tone: 'late' }
                      : delayNote(cardTimes(summary), t)
                  }
                  arrivalNote={{ text: date }}
                  countdown
                />
              ) : (
                <span className="flight-card">
                  <span className="route">
                    <span className="route__code">{flight}</span>
                    <span className="route__city">{date}</span>
                  </span>
                  <ProgressTrack progress={0} pending />
                  <span className="muted">{t(`summary.${summary.kind}`)}</span>
                </span>
              )}
            </button>
            <div className="flight__footer">
              {footer === undefined ? (
                <span className="tag tag--pending">
                  {t('trackedFlights.planeNotKnown')}
                </span>
              ) : (
                <span className="tag">{footer}</span>
              )}
              <button
                type="button"
                className="icon-button"
                aria-label={t('trackedFlights.removeLabel', { flight, date })}
                onClick={() => {
                  onRemove(record.id);
                }}
              >
                <RemoveIcon />
              </button>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
