import type { TFunction } from 'i18next';
import { formatTicketedFlightNumber } from '../../domain/flight/ticketedFlightNumber';
import type { TrackedFlight } from '../../domain/flight/trackedFlight';
import type { ProxyProblem } from '../../domain/proxyApi';
import { formatCalendarDate } from '../time';

/** What went wrong with a lookup, in words. */
export function describeProblem(
  problem: ProxyProblem,
  flight: TrackedFlight,
  t: TFunction,
): string {
  switch (problem.error) {
    case 'budgetReached':
      return t('problem.budgetReached', {
        date: formatCalendarDate(problem.until),
      });
    case 'flightNotFound':
      return t('problem.flightNotFound', {
        flight: formatTicketedFlightNumber(flight.flightNumber),
        date: formatCalendarDate(flight.date),
      });
    default:
      return t(`problem.${problem.error}`);
  }
}
