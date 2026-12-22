import type { CalendarDate } from './calendarDate.ts';

/** A moment in time, in milliseconds since the Unix epoch (UTC). */
export type Instant = number;

const MINUTE = 60_000;

/** Whole minutes from `from` to `to`, negative when `to` is earlier. */
export function minutesBetween(from: Instant, to: Instant): number {
  return Math.round((to - from) / MINUTE);
}

/** The calendar date `YYYY-MM-DD` that an Instant falls on in an IANA time zone. */
export function localDate(instant: Instant, timeZone: string): CalendarDate {
  // en-CA formats dates as YYYY-MM-DD.
  return new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(instant);
}
