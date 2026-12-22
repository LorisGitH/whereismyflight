import type { Instant } from '../domain/time';

/**
 * `14:05`: the 24-hour time of an Instant in an IANA time zone, as airports show it.
 * #14 adds the choice between Airport Time and Device Time.
 */
export function formatLocalTime(instant: Instant, timeZone: string): string {
  return new Intl.DateTimeFormat('en-GB', {
    timeZone,
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).format(instant);
}
