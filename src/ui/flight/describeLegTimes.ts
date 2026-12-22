import type { TFunction } from 'i18next';
import {
  mostReliableTime,
  type AirlineTimes,
  type Airport,
  type Leg,
} from '../../domain/flight/leg';
import type { TimeFormatter } from '../timeFormat';

/** "Departure 08:03 CDG (actual) · Arrival 10:35 LIS (actual)", in the chosen Clock. */
export function describeLegTimes(
  leg: Leg,
  t: TFunction,
  time: TimeFormatter,
): string {
  const at = (times: AirlineTimes, airport: Airport) => {
    const [kind, instant] = mostReliableTime(times);
    return t('rotation.time', {
      time: time.at(instant, airport),
      kind: t(`timeKind.${kind}`),
    });
  };
  return t('rotation.times', {
    departure: at(leg.departure, leg.origin),
    arrival: at(leg.arrival, leg.destination),
  });
}
