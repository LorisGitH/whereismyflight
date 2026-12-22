import { describe, expect, it } from 'vitest';
import { parseTicketedFlightNumber } from '../../domain/flight/ticketedFlightNumber.ts';
import type { TrackedFlight } from '../../domain/flight/trackedFlight.ts';
import { createMonthlyBudget } from '../budget.ts';
import { ProviderError } from '../providerError.ts';
import { aeroApiFlights } from '../fixtures/fixtures.ts';
import { createUpstream } from '../upstream.ts';
import {
  AeroApiError,
  type AeroApiClient,
  type FlightsQuery,
} from './aeroApiClient.ts';
import { createAeroApiFlightDataProvider } from './aeroApiFlightDataProvider.ts';

const NOW = Date.parse('2026-12-22T10:36:00Z');
const iso = (instant: number) => new Date(instant).toISOString();

function tracked(flightNumber: string, date: string): TrackedFlight {
  const parsed = parseTicketedFlightNumber(flightNumber);
  if (!parsed.ok) throw new Error(parsed.error);
  return { flightNumber: parsed.value, date };
}

/** An AeroAPI client answering from the recorded responses. */
function setUp(answers: Record<string, unknown[] | AeroApiError>) {
  const queries: ({ ident: string } & FlightsQuery)[] = [];
  const client: AeroApiClient = {
    flights(ident, query) {
      queries.push({ ident, ...query });
      const answer = answers[ident] ?? [];
      return answer instanceof AeroApiError
        ? Promise.reject(answer)
        : Promise.resolve(answer);
    },
  };
  const budget = createMonthlyBudget({ limitUsd: 1, now: () => NOW });
  const provider = createAeroApiFlightDataProvider({
    client,
    upstream: createUpstream({ budget, now: () => NOW }),
    now: () => NOW,
  });
  return { provider, queries, budget };
}

describe('findOperatingFlight', () => {
  it('resolves a flight number to its Operating Flight and Assignment', async () => {
    const { provider } = setUp({ AF1504: aeroApiFlights('flight-assigned') });

    const lookup = await provider.findOperatingFlight(
      tracked('AF1504', '2026-12-22'),
    );

    expect(lookup).toMatchObject({
      found: true,
      operatingFlight: {
        codeshare: false,
        assignment: { registration: 'F-GKXC', aircraftType: 'A320' },
        plannedAircraftType: 'A320',
        leg: { id: 'AFR1504-1797757071-airline-1363p', flightNumber: 'AF1504' },
      },
    });
  });

  it('resolves a Codeshare to its Operating Flight', async () => {
    const { provider } = setUp({ DL8299: aeroApiFlights('flight-codeshare') });

    const lookup = await provider.findOperatingFlight(
      tracked('DL8299', '2026-12-22'),
    );

    expect(lookup).toMatchObject({
      found: true,
      operatingFlight: { codeshare: true, leg: { flightNumber: 'AF1504' } },
    });
  });

  it('recognises the operator’s own ICAO number as no Codeshare', async () => {
    const { provider } = setUp({ AFR1504: aeroApiFlights('flight-assigned') });

    const lookup = await provider.findOperatingFlight(
      tracked('AFR1504', '2026-12-22'),
    );

    expect(lookup).toMatchObject({
      found: true,
      operatingFlight: { codeshare: false },
    });
  });

  it('returns an Unassigned flight with its planned Aircraft Type', async () => {
    const { provider } = setUp({ AF1504: aeroApiFlights('flight-unassigned') });

    const lookup = await provider.findOperatingFlight(
      tracked('AF1504', '2026-12-23'),
    );

    expect(lookup.found).toBe(true);
    if (!lookup.found) return;
    expect(lookup.operatingFlight.assignment).toBeUndefined();
    expect(lookup.operatingFlight.plannedAircraftType).toBe('A318');
  });

  it('looks wide enough for any time zone, and keeps the flight of the local date', async () => {
    const { provider, queries } = setUp({
      AF1504: [
        ...aeroApiFlights('flight-assigned'),
        ...aeroApiFlights('flight-unassigned'),
      ],
    });

    const lookup = await provider.findOperatingFlight(
      tracked('AF1504', '2026-12-23'),
    );

    expect(lookup).toMatchObject({
      found: true,
      operatingFlight: { leg: { id: 'AFR1504-1797835750-airline-338p' } },
    });
    expect(queries).toHaveLength(1);
    expect(iso(queries[0]?.start ?? 0)).toBe('2026-12-22T10:00:00.000Z');
    expect(iso(queries[0]?.end ?? 0)).toBe('2026-12-24T10:35:00.000Z');
  });

  it('reports an unknown flight as not found', async () => {
    const { provider } = setUp({});

    await expect(
      provider.findOperatingFlight(tracked('AF9999', '2026-12-22')),
    ).resolves.toEqual({
      found: false,
      reason: 'notFound',
    });
  });

  it('says the flight may not be visible yet when the look-up was cut at 2 days ahead', async () => {
    const { provider, queries } = setUp({});

    await expect(
      provider.findOperatingFlight(tracked('AF1504', '2026-12-24')),
    ).resolves.toEqual({
      found: false,
      reason: 'beyondLookahead',
    });
    expect(iso(queries[0]?.end ?? 0)).toBe('2026-12-24T10:35:00.000Z');
  });

  it('does not call AeroAPI for a date it cannot see at all', async () => {
    const { provider, queries } = setUp({});

    await expect(
      provider.findOperatingFlight(tracked('AF1504', '2026-12-26')),
    ).resolves.toEqual({
      found: false,
      reason: 'beyondLookahead',
    });
    expect(queries).toHaveLength(0);
  });

  it('charges each call to the Monthly Budget, and serves a repeat from the cache', async () => {
    const { provider, queries, budget } = setUp({
      AF1504: aeroApiFlights('flight-assigned'),
    });

    await provider.findOperatingFlight(tracked('AF1504', '2026-12-22'));
    await provider.findOperatingFlight(tracked('af 1504', '2026-12-22'));

    expect(queries).toHaveLength(1);
    expect(budget.spentUsd()).toBeCloseTo(0.005);
  });

  it.each([
    ['rateLimited', 'busy'],
    ['unavailable', 'unavailable'],
    ['badRequest', 'unavailable'],
  ] as const)(
    'turns AeroAPI’s %s into a %s ProviderError',
    async (kind, providerKind) => {
      const { provider } = setUp({ AF1504: new AeroApiError(kind) });

      await expect(
        provider.findOperatingFlight(tracked('AF1504', '2026-12-22')),
      ).rejects.toEqual(new ProviderError(providerKind));
    },
  );
});

describe('legsOfAircraft', () => {
  it('fetches the Aircraft’s Legs of the 30 hours before, in one result set', async () => {
    const { provider, queries, budget } = setUp({
      'F-GKXC': aeroApiFlights('flights-by-registration-short-haul'),
    });

    const legs = await provider.legsOfAircraft(
      'F-GKXC',
      Date.parse('2026-12-22T11:55:00Z'),
    );

    expect(legs.map(({ flightNumber }) => flightNumber)).toEqual([
      'AF1649',
      'AF7440',
      'AF7441',
      'AF7520',
      'AF7521',
      'AF1504',
      'AF1505',
    ]);
    expect(queries[0]).toMatchObject({
      ident: 'F-GKXC',
      identType: 'registration',
      maxPages: 1,
    });
    expect(iso(queries[0]?.start ?? 0)).toBe('2026-12-21T05:55:00.000Z');
    expect(iso(queries[0]?.end ?? 0)).toBe('2026-12-22T12:55:00.000Z');
    expect(budget.spentUsd()).toBeCloseTo(0.005);
  });
});
