import type { TFunction } from 'i18next';
import type { TrackedFlightSummary } from '../../domain/flight/trackedFlightSummary';
import type { TimeFormatter } from '../timeFormat';

/** The list's status line, e.g. "Plane F-HBXA · predicted 14:40, +10 min". */
export function describeSummary(
  summary: TrackedFlightSummary,
  t: TFunction,
  time: TimeFormatter,
): string {
  switch (summary.kind) {
    case 'beyondLookahead':
    case 'notFetched':
    case 'cancelled':
    case 'unassigned':
      return t(`summary.${summary.kind}`);
    case 'assigned': {
      const at = time.at(summary.departure, summary.route.from);
      const { registration, delayMinutes } = summary;
      if (!summary.predicted)
        return t('summary.departs', { registration, time: at });
      return delayMinutes !== undefined && delayMinutes > 0
        ? t('summary.predictedLate', {
            registration,
            time: at,
            delay: delayMinutes,
          })
        : t('summary.predictedOnTime', { registration, time: at });
    }
  }
}
