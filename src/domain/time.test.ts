import { describe, expect, it } from 'vitest';
import { localDate, minutesBetween } from './time.ts';

describe('minutesBetween', () => {
  it('counts whole minutes, negative when going back', () => {
    const at = Date.parse('2026-12-22T14:05Z');
    expect(minutesBetween(at, at + 35 * 60_000)).toBe(35);
    expect(minutesBetween(at, at - 15 * 60_000)).toBe(-15);
  });
});

describe('localDate', () => {
  it.each([
    ['2026-12-22T23:30Z', 'Europe/Paris', '2026-12-23'],
    ['2026-12-22T23:30Z', 'UTC', '2026-12-22'],
    ['2026-12-23T03:00Z', 'America/New_York', '2026-12-22'],
    ['2026-12-22T11:00Z', 'Pacific/Kiritimati', '2026-12-23'],
  ])('reads %s in %s as %s', (instant, timeZone, date) => {
    expect(localDate(Date.parse(instant), timeZone)).toBe(date);
  });
});
