import type { CalendarDate } from '../calendarDate.ts';
import type { Instant } from '../time.ts';

/** How many days ahead Tracked Flights are looked up: AeroAPI sees no further (ADR 0003). */
export const LOOKAHEAD_DAYS = 2;

/**
 * Whether a Tracked Flight departing on `date` (local at its airport) is looked up now:
 * from yesterday, for a flight still in the air, to LOOKAHEAD_DAYS ahead. Dates are
 * compared with today in UTC, which is close enough a day either side.
 */
export function isWithinLookahead(date: CalendarDate, now: Instant): boolean {
  return date >= utcDate(now, -1) && date <= utcDate(now, LOOKAHEAD_DAYS);
}

function utcDate(now: Instant, offsetDays: number): CalendarDate {
  return new Date(now + offsetDays * 86_400_000).toISOString().slice(0, 10);
}
