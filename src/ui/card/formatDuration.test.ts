import { describe, expect, it } from 'vitest';
import { createI18n } from '../i18n/i18n';
import { formatDuration } from './formatDuration';

const { t } = createI18n();

describe('formatDuration', () => {
  it('shows hours and two-digit minutes', () => {
    expect(formatDuration(155, t)).toBe('2h 35m');
    expect(formatDuration(65, t)).toBe('1h 05m');
    expect(formatDuration(120, t)).toBe('2h 00m');
  });

  it('shows minutes alone under an hour', () => {
    expect(formatDuration(53, t)).toBe('53m');
    expect(formatDuration(0, t)).toBe('0m');
  });
});
