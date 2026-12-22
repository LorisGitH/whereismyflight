import type { TFunction } from 'i18next';

/** `2h 05m`, or `53m` under an hour. */
export function formatDuration(minutes: number, t: TFunction): string {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (hours === 0) return t('duration.minutes', { minutes: rest });
  return t('duration.hoursMinutes', {
    hours,
    minutes: String(rest).padStart(2, '0'),
  });
}
