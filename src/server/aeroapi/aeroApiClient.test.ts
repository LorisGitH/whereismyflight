import { describe, expect, it } from 'vitest';
import { fixture } from '../fixtures/fixtures.ts';
import { AeroApiError, createAeroApiClient } from './aeroApiClient.ts';

const START = Date.parse('2026-12-21T23:00:00Z');
const END = Date.parse('2026-12-22T23:00:00Z');

function clientAnswering(status: number, body: unknown) {
  const requests: { url: string; headers: Headers }[] = [];
  const client = createAeroApiClient({
    apiKey: 'test-key',
    fetch: (input, init) => {
      const url =
        typeof input === 'string'
          ? input
          : input instanceof URL
            ? input.href
            : input.url;
      requests.push({ url, headers: new Headers(init?.headers) });
      return Promise.resolve(
        new Response(typeof body === 'string' ? body : JSON.stringify(body), {
          status,
        }),
      );
    },
  });
  return { client, requests };
}

describe('createAeroApiClient', () => {
  it('asks for a flight number within bounds, with the key', async () => {
    const { client, requests } = clientAnswering(
      200,
      fixture('aeroapi/flight-assigned'),
    );

    const flights = await client.flights('AF1504', { start: START, end: END });

    expect(flights).toHaveLength(1);
    expect(requests[0]?.url).toBe(
      'https://aeroapi.flightaware.com/aeroapi/flights/AF1504?start=2026-12-21T23%3A00%3A00Z&end=2026-12-22T23%3A00%3A00Z',
    );
    expect(requests[0]?.headers.get('x-apikey')).toBe('test-key');
  });

  it('asks for an Aircraft’s flights by Registration, one result set at most', async () => {
    const { client, requests } = clientAnswering(
      200,
      fixture('aeroapi/flights-by-registration-short-haul'),
    );

    await client.flights('F-GKXC', {
      identType: 'registration',
      start: START,
      end: END,
      maxPages: 1,
    });

    const url = new URL(requests[0]?.url ?? '');
    expect(url.pathname).toBe('/aeroapi/flights/F-GKXC');
    expect(Object.fromEntries(url.searchParams)).toEqual({
      ident_type: 'registration',
      start: '2026-12-21T23:00:00Z',
      end: '2026-12-22T23:00:00Z',
      max_pages: '1',
    });
  });

  it('returns no flights for an unknown flight', async () => {
    const { client } = clientAnswering(
      200,
      fixture('aeroapi/flight-not-found'),
    );

    await expect(
      client.flights('AF9999', { start: START, end: END }),
    ).resolves.toEqual([]);
  });

  it.each([
    [429, fixture('aeroapi/error-rate-limit'), 'rateLimited'],
    [400, fixture('aeroapi/error-too-far-ahead'), 'badRequest'],
    [401, { title: 'Unauthorized' }, 'unauthorized'],
    [503, 'Service Unavailable', 'unavailable'],
    [200, { flights: 'not a list' }, 'unexpectedResponse'],
    [200, 'not json', 'unexpectedResponse'],
  ])('turns a %i answer into a typed error', async (status, body, kind) => {
    const { client } = clientAnswering(status, body);

    await expect(
      client.flights('AF1504', { start: START, end: END }),
    ).rejects.toEqual(new AeroApiError(kind as AeroApiError['kind']));
  });

  it('reports an unreachable AeroAPI as unavailable', async () => {
    const client = createAeroApiClient({
      apiKey: 'test-key',
      fetch: () => Promise.reject(new TypeError('fetch failed')),
    });

    await expect(
      client.flights('AF1504', { start: START, end: END }),
    ).rejects.toEqual(new AeroApiError('unavailable'));
  });
});
