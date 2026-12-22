import { describe, expect, it } from 'vitest';
import { isCalendarDate } from './calendarDate.ts';

describe('isCalendarDate', () => {
  it.each(['2026-12-22', '2028-02-29', '2027-01-01'])('accepts %s', (value) => {
    expect(isCalendarDate(value)).toBe(true);
  });

  it.each([
    '2027-02-29',
    '2026-13-01',
    '2026-12-32',
    '2026-1-05',
    '22/12/2026',
    '',
  ])('rejects %j', (value) => {
    expect(isCalendarDate(value)).toBe(false);
  });
});
