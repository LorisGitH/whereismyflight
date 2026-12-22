import { describe, expect, it } from 'vitest';
import type { FlightAnswer } from '../../domain/flight/flightAnswer.ts';
import type { FlightDataProvider } from '../../domain/flight/flightDataProvider.ts';
import { AeroApiError, type AeroApiClient } from '../aeroapi/aeroApiClient.ts';
import { createAeroApiFlightDataProvider } from '../aeroapi/aeroApiFlightDataProvider.ts';
import { ApiError } from '../apiError.ts';
import { createMonthlyBudget } from '../budget.ts';
import { aeroApiFlights } from '../fixtures/fixtures.ts';
import { createUpstream } from '../upstream.ts';
import { createFlightRoute } from './flightRoute.ts';

const NOW = Date.parse('2026-12-22T10:36:00Z');

function routeAnswering(answers: Record<string, unknown[] | AeroApiError>) {
  let calls = 0;
  const client: AeroApiClient = {
    flights(ident) {
      calls += 1;
      const answer = answers[ident] ?? [];
      return answer instanceof AeroApiError
        ? Promise.reject(answer)
        : Promise.resolve(answer);
    },
  };
  const provider: FlightDataProvider = createAeroApiFlightDataProvider({
    client,
    upstream: createUpstream({
      budget: createMonthlyBudget({ limitUsd: 1, now: () => NOW }),
      now: () => NOW,
    }),
    now: () => NOW,
  });
  const route = createFlightRoute({ provider, now: () => NOW });
  return {
    path: route.path,
    get: (flightNumber: string, date: string) =>
      route.handle({ flightNumber, date }) as Promise<FlightAnswer>,
    calls: () => calls,
  };
}

const assigned = {
  AF1504: aeroApiFlights('flight-assigned'),
  'F-GKXC': aeroApiFlights('flights-by-registration-short-haul'),
};

describe('GET /api/flights/:flightNumber/:date', () => {
  it('is served at the flights path', () => {
    expect(routeAnswering({}).path).toBe('/api/flights/:flightNumber/:date');
  });

  it('returns the Operating Flight with the Aircraft’s Legs for its Rotation', async () => {
    const { get } = routeAnswering(assigned);

    const answer = await get('AF1504', '2026-12-22');

    expect(answer.operatingFlight.assignment).toEqual({
      registration: 'F-GKXC',
      aircraftType: 'A320',
    });
    expect(answer.legs.map(({ flightNumber }) => flightNumber)).toEqual([
      'AF1649',
      'AF7440',
      'AF7441',
      'AF7520',
      'AF7521',
      'AF1504',
      'AF1505',
    ]);
  });

  it('adds the Operating Flight to the Legs when the Aircraft’s list lacks it', async () => {
    const { get } = routeAnswering({
      AF1504: aeroApiFlights('flight-assigned'),
    });

    const answer = await get('AF1504', '2026-12-22');

    expect(answer.legs.map(({ id }) => id)).toEqual([
      answer.operatingFlight.leg.id,
    ]);
  });

  it('returns an Unassigned flight with its Airline Times and no Legs to chain', async () => {
    const { get, calls } = routeAnswering({
      AF1504: aeroApiFlights('flight-unassigned'),
    });

    const answer = await get('AF1504', '2026-12-23');

    expect(answer.operatingFlight.assignment).toBeUndefined();
    expect(answer.operatingFlight.leg.departure.scheduled).toBe(
      Date.parse('2026-12-23T11:55:00Z'),
    );
    expect(answer.legs).toEqual([answer.operatingFlight.leg]);
    expect(calls()).toBe(1);
  });

  it.each([
    [
      'AF',
      '2026-12-22',
      { error: 'invalidFlight', fields: { flightNumber: 'missingNumber' } },
    ],
    [
      'AF1504',
      '2026-02-30',
      { error: 'invalidFlight', fields: { date: 'invalidDate' } },
    ],
  ])('refuses %j on %s', async (flightNumber, date, body) => {
    const { get, calls } = routeAnswering(assigned);

    await expect(get(flightNumber, date)).rejects.toEqual(
      new ApiError(400, body),
    );
    expect(calls()).toBe(0);
  });

  it.each(['2027-01-05', '2026-12-10'])(
    'refuses %s, outside the Lookahead Window, without calling AeroAPI',
    async (date) => {
      const { get, calls } = routeAnswering(assigned);

      await expect(get('AF1504', date)).rejects.toEqual(
        new ApiError(422, { error: 'beyondLookahead' }),
      );
      expect(calls()).toBe(0);
    },
  );

  it('says when AeroAPI cannot see the flight yet', async () => {
    const { get } = routeAnswering({});

    await expect(get('AF1504', '2026-12-24')).rejects.toEqual(
      new ApiError(422, { error: 'beyondLookahead' }),
    );
  });

  it('says when the flight does not exist', async () => {
    const { get } = routeAnswering({});

    await expect(get('AF9999', '2026-12-22')).rejects.toEqual(
      new ApiError(404, { error: 'flightNotFound' }),
    );
  });

  it.each([
    ['rateLimited', 503, 'providerBusy'],
    ['unavailable', 502, 'providerUnavailable'],
    ['unauthorized', 502, 'providerUnavailable'],
    ['unexpectedResponse', 502, 'providerUnavailable'],
  ] as const)('turns AeroAPI’s %s into %i %s', async (kind, status, error) => {
    const { get } = routeAnswering({ AF1504: new AeroApiError(kind) });

    await expect(get('AF1504', '2026-12-22')).rejects.toEqual(
      new ApiError(status, { error }),
    );
  });
});
