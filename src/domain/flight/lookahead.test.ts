import { describe, expect, it } from 'vitest';
import { isWithinLookahead } from './lookahead.ts';

const NOW = Date.parse('2026-12-22T10:30Z');

describe('isWithinLookahead', () => {
  it.each(['2026-12-21', '2026-12-22', '2026-12-23', '2026-12-24'])(
    'looks up a flight on %s',
    (date) => {
      expect(isWithinLookahead(date, NOW)).toBe(true);
    },
  );

  it.each(['2026-12-25', '2027-01-15', '2026-12-20', '2026-11-30'])(
    'does not look up a flight on %s',
    (date) => {
      expect(isWithinLookahead(date, NOW)).toBe(false);
    },
  );
});
