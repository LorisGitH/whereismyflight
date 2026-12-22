import type { Registration } from './aircraft/aircraft.ts';
import type { Position } from './aircraft/position.ts';
import type { CalendarDate } from './calendarDate.ts';
import type { FlightAnswer } from './flight/flightAnswer.ts';
import type { TrackedFlight } from './flight/trackedFlight.ts';

/** Why the Proxy gave no answer; mirrors its error bodies, plus no answer at all. */
export type ProxyProblem =
  | { error: 'unreachable' }
  | { error: 'accessDenied' }
  | { error: 'budgetReached'; until: CalendarDate }
  | { error: 'flightNotFound' }
  | { error: 'beyondLookahead' }
  | { error: 'providerBusy' }
  | { error: 'providerUnavailable' }
  | { error: 'invalid' };

export type ProxyResult<T> =
  { ok: true; value: T } | ({ ok: false } & ProxyProblem);

/** The Proxy's Monthly Budget: what it has spent on the Flight Data Provider this month. */
export interface MonthlyBudgetStatus {
  spentUsd: number;
  limitUsd: number;
  /** The first day of next month (UTC), when the spending goes back to zero. */
  resetsOn: CalendarDate;
}

/** What the app asks the Proxy. Implemented in `src/app` with fetch. */
export interface ProxyApi {
  /** Whether the Proxy accepts this Access Code; `unreachable` when there's no answer. */
  checkAccessCode(code: string): Promise<'valid' | 'wrong' | 'unreachable'>;
  /** `GET /api/flights/:flightNumber/:date`. */
  fetchFlight(
    accessCode: string,
    flight: TrackedFlight,
  ): Promise<ProxyResult<FlightAnswer>>;
  /** `GET /api/positions/:registration`. */
  fetchPosition(
    accessCode: string,
    registration: Registration,
  ): Promise<ProxyResult<Position>>;
  /** `GET /api/budget`. */
  fetchBudget(accessCode: string): Promise<ProxyResult<MonthlyBudgetStatus>>;
}
