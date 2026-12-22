/**
 * Which airline code the Traveller typed: IATA uses two characters (`AF`, `U2`, `3U`),
 * ICAO three letters (`AFR`).
 */
export type DesignatorForm = 'iata' | 'icao';

/** A flight number as printed on a ticket, normalised. It may be a Codeshare. */
export interface TicketedFlightNumber {
  /** The airline designator, upper case. */
  designator: string;
  form: DesignatorForm;
  /** 1 to 9999, without leading zeros. */
  number: number;
}

export type TicketedFlightNumberError =
  | 'empty'
  | 'unexpectedCharacters'
  | 'invalidAirline'
  | 'missingNumber'
  | 'numberTooLong'
  | 'numberZero';

export type TicketedFlightNumberResult =
  | { ok: true; value: TicketedFlightNumber }
  | { ok: false; error: TicketedFlightNumberError };

const ICAO = /^([A-Z]{3})(.*)$/;
// Two characters, at least one of them a letter.
const IATA = /^([A-Z][A-Z0-9]|[0-9][A-Z])(.*)$/;
const DIGITS = /^\d+$/;
const MAX_DIGITS = 4;

/** Reads a flight number typed as `AF1234`, `af 1234`, `U2 1234` or `AFR1234`. */
export function parseTicketedFlightNumber(
  input: string,
): TicketedFlightNumberResult {
  const compact = input.toUpperCase().replace(/[\s-]/g, '');
  if (compact === '') return failure('empty');
  if (!/^[A-Z0-9]+$/.test(compact)) return failure('unexpectedCharacters');

  const icao = ICAO.exec(compact);
  const iata = icao ? null : IATA.exec(compact);
  const match = icao ?? iata;
  if (!match) return failure('invalidAirline');
  const [, designator = '', digits = ''] = match;

  if (digits === '') return failure('missingNumber');
  if (!DIGITS.test(digits)) return failure('unexpectedCharacters');
  const number = Number(digits);
  if (number === 0) return failure('numberZero');
  if (String(number).length > MAX_DIGITS) return failure('numberTooLong');

  return {
    ok: true,
    value: { designator, form: icao ? 'icao' : 'iata', number },
  };
}

/** Writes a Ticketed Flight Number the way providers expect it, e.g. `AF12`. */
export function formatTicketedFlightNumber({
  designator,
  number,
}: TicketedFlightNumber): string {
  return `${designator}${String(number)}`;
}

function failure(error: TicketedFlightNumberError): TicketedFlightNumberResult {
  return { ok: false, error };
}
