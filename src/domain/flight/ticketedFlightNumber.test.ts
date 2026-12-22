import { describe, expect, it } from 'vitest';
import {
  formatTicketedFlightNumber,
  parseTicketedFlightNumber,
  type TicketedFlightNumber,
} from './ticketedFlightNumber.ts';

function parsed(input: string): TicketedFlightNumber {
  const result = parseTicketedFlightNumber(input);
  if (!result.ok) {
    throw new Error(`expected ${input} to parse, got ${result.error}`);
  }
  return result.value;
}

describe('parseTicketedFlightNumber', () => {
  it('reads an IATA flight number', () => {
    expect(parsed('AF1234')).toEqual({
      designator: 'AF',
      form: 'iata',
      number: 1234,
    });
  });

  it('reads an ICAO flight number', () => {
    expect(parsed('AFR1234')).toEqual({
      designator: 'AFR',
      form: 'icao',
      number: 1234,
    });
  });

  it.each([
    ['U21234', 'U2', 1234],
    ['3U8888', '3U', 8888],
    ['A3601', 'A3', 601],
  ])(
    'reads the alphanumeric IATA designator of %s',
    (input, designator, number) => {
      expect(parsed(input)).toEqual({ designator, form: 'iata', number });
    },
  );

  it.each(['AF 1234', ' AF1234 ', 'AF-1234', 'af1234', 'Af 1234'])(
    'ignores case, spaces and a hyphen in %j',
    (input) => {
      expect(parsed(input)).toEqual({
        designator: 'AF',
        form: 'iata',
        number: 1234,
      });
    },
  );

  it.each([
    ['AF012', 12],
    ['AF0007', 7],
    ['KLM0643', 643],
  ])('drops the leading zeros of %s', (input, number) => {
    expect(parsed(input).number).toBe(number);
  });

  it.each([
    ['', 'empty'],
    ['   ', 'empty'],
    ['AF12#4', 'unexpectedCharacters'],
    ['AF12.4', 'unexpectedCharacters'],
    ['12345', 'invalidAirline'],
    ['A', 'invalidAirline'],
    ['AF', 'missingNumber'],
    ['AFR', 'missingNumber'],
    ['AF12345', 'numberTooLong'],
    ['AF0', 'numberZero'],
    ['AF0000', 'numberZero'],
    ['AF12A', 'unexpectedCharacters'],
    ['AFRK123', 'unexpectedCharacters'],
  ])('rejects %j as %s', (input, error) => {
    expect(parseTicketedFlightNumber(input)).toEqual({ ok: false, error });
  });
});

describe('formatTicketedFlightNumber', () => {
  it.each([
    ['AF1234', 'AF1234'],
    ['af 012', 'AF12'],
    ['U21234', 'U21234'],
    ['AFR 0643', 'AFR643'],
  ])('writes %j as %s', (input, expected) => {
    expect(formatTicketedFlightNumber(parsed(input))).toBe(expected);
  });
});
