import { useTranslation } from 'react-i18next';
import { formatTicketedFlightNumber } from '../../domain/flight/ticketedFlightNumber';
import type { TrackedFlightRecord } from '../../domain/flight/trackedFlightRecord';
import { summarizeTrackedFlight } from '../../domain/flight/trackedFlightSummary';
import type { Instant } from '../../domain/time';
import { formatCalendarDate } from '../time';
import type { TimeFormatter } from '../timeFormat';
import { describeSummary } from './describeSummary';

interface TrackedFlightListProps {
  records: readonly TrackedFlightRecord[];
  now: Instant;
  time: TimeFormatter;
  onOpen: (id: string) => void;
  onRemove: (id: string) => void;
}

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
      <section className="empty" aria-labelledby="empty-title">
        <h2 id="empty-title" className="empty__title">
          {t('trackedFlights.emptyTitle')}
        </h2>
        <p className="empty__body">{t('trackedFlights.emptyBody')}</p>
      </section>
    );
  }

  return (
    <ul className="flights" aria-label={t('trackedFlights.listTitle')}>
      {records.map((record) => {
        const flight = formatTicketedFlightNumber(
          record.trackedFlight.flightNumber,
        );
        const date = formatCalendarDate(record.trackedFlight.date);
        const summary = summarizeTrackedFlight(record, now);
        const route = 'route' in summary ? summary.route : undefined;
        return (
          <li key={record.id} className="flight">
            <button
              type="button"
              className="flight__main"
              aria-label={t('flight.openLabel', { flight, date })}
              onClick={() => {
                onOpen(record.id);
              }}
            >
              <span className="flight__heading">
                <span className="flight__number">{flight}</span>
                <span className="flight__date">{date}</span>
              </span>
              {route && (
                <span className="flight__route">
                  {t('trackedFlights.route', {
                    from: route.from.code,
                    to: route.to.code,
                  })}
                </span>
              )}
              <span className="flight__status">
                {describeSummary(summary, t, time)}
              </span>
            </button>
            <button
              type="button"
              className="button button--quiet"
              aria-label={t('trackedFlights.removeLabel', { flight, date })}
              onClick={() => {
                onRemove(record.id);
              }}
            >
              {t('trackedFlights.remove')}
            </button>
          </li>
        );
      })}
    </ul>
  );
}
