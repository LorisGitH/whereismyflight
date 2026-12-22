/** A moment in time, in milliseconds since the Unix epoch (UTC). */
export type Instant = number;

const MINUTE = 60_000;

/** Whole minutes from `from` to `to`, negative when `to` is earlier. */
export function minutesBetween(from: Instant, to: Instant): number {
  return Math.round((to - from) / MINUTE);
}
