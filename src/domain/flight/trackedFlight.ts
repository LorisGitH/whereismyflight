import { isCalendarDate, type CalendarDate } from '../calendarDate.ts';
import {
  parseTicketedFlightNumber,
  type TicketedFlightNumber,
  type TicketedFlightNumberError,
} from './ticketedFlightNumber.ts';

/**
 * A flight the Traveller follows: the Ticketed Flight Number and the departure date,
 * as the local date at the departure airport (what the ticket shows).
 */
export interface TrackedFlight {
  flightNumber: TicketedFlightNumber;
  date: CalendarDate;
}

export type DateError = 'empty' | 'invalidDate';

export interface TrackedFlightErrors {
  flightNumber?: TicketedFlightNumberError;
  date?: DateError;
}

export type TrackedFlightResult =
  | { ok: true; value: TrackedFlight }
  | { ok: false; errors: TrackedFlightErrors };

/** Reads what the Traveller typed into the "Add flight" form. */
export function parseTrackedFlight(input: {
  flightNumber: string;
  date: string;
}): TrackedFlightResult {
  const flightNumber = parseTicketedFlightNumber(input.flightNumber);
  const date = input.date.trim();
  const dateError = checkDate(date);

  if (flightNumber.ok && dateError === undefined) {
    return { ok: true, value: { flightNumber: flightNumber.value, date } };
  }
  const errors: TrackedFlightErrors = {};
  if (!flightNumber.ok) errors.flightNumber = flightNumber.error;
  if (dateError !== undefined) errors.date = dateError;
  return { ok: false, errors };
}

function checkDate(date: string): DateError | undefined {
  if (date === '') return 'empty';
  return isCalendarDate(date) ? undefined : 'invalidDate';
}
