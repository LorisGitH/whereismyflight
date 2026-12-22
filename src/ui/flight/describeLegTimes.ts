import type { TFunction } from 'i18next';
import {
  mostReliableTime,
  type AirlineTimes,
  type Airport,
  type Leg,
} from '../../domain/flight/leg';
import { formatLocalTime } from '../time';

/** "Departure 08:03 CDG (actual) · Arrival 10:35 LIS (actual)", local to each airport. */
export function describeLegTimes(leg: Leg, t: TFunction): string {
  const time = (times: AirlineTimes, airport: Airport) => {
    const [kind, instant] = mostReliableTime(times);
    return t('rotation.time', {
      time: formatLocalTime(instant, airport.timeZone),
      airport: airport.code,
      kind: t(`timeKind.${kind}`),
    });
  };
  return t('rotation.times', {
    departure: time(leg.departure, leg.origin),
    arrival: time(leg.arrival, leg.destination),
  });
}
