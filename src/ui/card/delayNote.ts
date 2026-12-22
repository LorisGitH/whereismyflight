import type { TFunction } from 'i18next';
import type { FlightTimes } from '../../domain/flight/flightTimes';

/** A line under a time on a card; `late` and `onTime` colour a delay. */
export interface Note {
  text: string;
  tone?: 'late' | 'onTime';
}

/** "+10 min late" or "On time", or "Departed" once the flight has left. */
export function delayNote(times: FlightTimes, t: TFunction): Note {
  if (times.departureSource === 'actual') {
    return { text: t('card.departure.actual') };
  }
  return times.delayMinutes > 0
    ? { text: t('card.late', { minutes: times.delayMinutes }), tone: 'late' }
    : { text: t('card.onTime'), tone: 'onTime' };
}
