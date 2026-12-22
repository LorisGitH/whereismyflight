import { describe, expect, it } from 'vitest';
import { buildRotation } from '../../domain/flight/rotation.ts';
import { aeroApiFlights } from '../fixtures/fixtures.ts';
import { readFlightRecord, type FlightRecord } from './flightRecord.ts';

const at = (time: string) => Date.parse(time);

function records(name: string): FlightRecord[] {
  return aeroApiFlights(name).flatMap((raw) => readFlightRecord(raw) ?? []);
}

function record(name: string, flightNumber: string): FlightRecord {
  const found = records(name).find(
    ({ leg }) => leg.flightNumber === flightNumber,
  );
  if (!found) throw new Error(`${flightNumber} not in ${name}`);
  return found;
}

describe('readFlightRecord', () => {
  it('maps an AeroAPI flight to a Leg, with its Assignment and operator', () => {
    expect(record('flight-assigned', 'AF1504')).toEqual({
      leg: {
        id: 'AFR1504-1797757071-airline-1363p',
        flightNumber: 'AF1504',
        origin: { code: 'CDG', city: 'Paris', timeZone: 'Europe/Paris' },
        destination: { code: 'FCO', city: 'Rome', timeZone: 'Europe/Rome' },
        departure: {
          scheduled: at('2026-12-22T11:55:00Z'),
          estimated: at('2026-12-22T11:55:00Z'),
        },
        arrival: {
          scheduled: at('2026-12-22T14:00:00Z'),
          estimated: at('2026-12-22T14:00:00Z'),
        },
        status: 'scheduled',
      },
      registration: 'F-GKXC',
      aircraftType: 'A320',
      operator: { iata: 'AF', icao: 'AFR' },
    });
  });

  it('keeps an Unassigned flight’s Airline Times and planned type, without a Registration', () => {
    const unassigned = record('flight-unassigned', 'AF1504');

    expect(unassigned.registration).toBeUndefined();
    expect(unassigned.aircraftType).toBe('A318');
    expect(unassigned.leg.departure.scheduled).toBe(at('2026-12-23T11:55:00Z'));
  });

  it('falls back to runway times where gate times are missing', () => {
    const adHoc = record('flights-by-registration-long-haul', 'AF4080');
    expect(adHoc.leg.departure).toEqual({
      scheduled: at('2026-12-21T10:57:07Z'),
      estimated: at('2026-12-21T10:53:14Z'),
      actual: at('2026-12-21T10:53:00Z'),
    });

    const landedWithoutGateTime = record(
      'flights-by-registration-long-haul',
      'AF4081',
    );
    expect(landedWithoutGateTime.leg.arrival.actual).toBe(
      at('2026-12-22T07:17:25Z'),
    );
    expect(landedWithoutGateTime.leg.status).toBe('landed');
  });

  it('derives the status from the times, not the localised status text', () => {
    const statuses = Object.fromEntries(
      records('flights-by-registration-short-haul').map(({ leg }) => [
        leg.flightNumber,
        leg.status,
      ]),
    );

    expect(statuses).toEqual({
      AF1649: 'landed',
      AF7440: 'landed',
      AF7441: 'landed',
      AF7520: 'landed',
      AF7521: 'departed',
      AF1504: 'scheduled',
      AF1505: 'scheduled',
    });
  });

  it.each([
    ['cancelled', { cancelled: true }],
    ['diverted', { diverted: true }],
  ])('reads a %s flight', (status, flags) => {
    const [raw] = aeroApiFlights('flight-assigned');
    expect(readFlightRecord({ ...(raw as object), ...flags })?.leg.status).toBe(
      status,
    );
  });

  it.each([
    [
      'no departure time at all',
      {
        scheduled_out: null,
        scheduled_off: null,
        estimated_out: null,
        estimated_off: null,
      },
    ],
    ['no origin', { origin: null }],
    ['no id', { fa_flight_id: null }],
  ])('skips a flight with %s', (_, broken) => {
    const [raw] = aeroApiFlights('flight-assigned');
    expect(readFlightRecord({ ...(raw as object), ...broken })).toBeUndefined();
  });

  it.each([null, 'flight', 42, []])('skips %j', (raw) => {
    expect(readFlightRecord(raw)).toBeUndefined();
  });

  it('gives Legs that chain into the recorded Rotations', () => {
    const shortHaul = records('flights-by-registration-short-haul').map(
      ({ leg }) => leg,
    );
    const af1504 = shortHaul.find(
      ({ flightNumber }) => flightNumber === 'AF1504',
    );
    const shortRotation = buildRotation(shortHaul, af1504?.id ?? '');
    expect(
      shortRotation.ok &&
        shortRotation.rotation.legs.map(({ flightNumber }) => flightNumber),
    ).toEqual(['AF7520', 'AF7521', 'AF1504']);

    const longHaul = records('flights-by-registration-long-haul').map(
      ({ leg }) => leg,
    );
    const af412 = longHaul.find(({ flightNumber }) => flightNumber === 'AF412');
    const longRotation = buildRotation(longHaul, af412?.id ?? '');
    expect(
      longRotation.ok &&
        longRotation.rotation.legs.map(({ flightNumber }) => flightNumber),
    ).toEqual(['AF4080', 'AF4081', 'AF412']);
  });
});
