import type { Airport } from '../domain/flight/leg';
import type { Clock } from '../domain/settings/settings';
import type { Instant } from '../domain/time';
import { formatLocalTime } from './time';

/** Shows airport events (departures, arrivals, landings) in the Traveller's chosen Clock. */
export interface TimeFormatter {
  clock: Clock;
  /** `14:05 LIS` in Airport Time; `14:05` in the phone's zone in Device Time. */
  at(instant: Instant, airport: Airport): string;
  /** `14:05`, in the same zone as `at`, for cards that already name the airports. */
  clockTime(instant: Instant, airport: Airport): string;
  /** Device Time only: the phone's zone, e.g. `GMT+1`, to name once on screen. */
  zoneName?: string;
}

export function createTimeFormatter(
  clock: Clock,
  deviceTimeZone: string,
  now: Instant,
): TimeFormatter {
  if (clock === 'airport') {
    return {
      clock,
      at: (instant, airport) =>
        `${formatLocalTime(instant, airport.timeZone)} ${airport.code}`,
      clockTime: (instant, airport) =>
        formatLocalTime(instant, airport.timeZone),
    };
  }
  return {
    clock,
    at: (instant) => formatLocalTime(instant, deviceTimeZone),
    clockTime: (instant) => formatLocalTime(instant, deviceTimeZone),
    zoneName: offsetName(deviceTimeZone, now),
  };
}

/** `GMT+1`: the zone's offset at `now`, which DST changes. */
function offsetName(timeZone: string, now: Instant): string {
  const part = new Intl.DateTimeFormat('en-GB', {
    timeZone,
    timeZoneName: 'shortOffset',
  })
    .formatToParts(now)
    .find(({ type }) => type === 'timeZoneName');
  return part?.value ?? timeZone;
}
