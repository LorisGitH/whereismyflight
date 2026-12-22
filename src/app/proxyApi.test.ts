import { describe, expect, it } from 'vitest';
import { createProxyApi } from './proxyApi';

function apiAnswering(answer: number | Error) {
  const requests: { url: string; headers: Headers }[] = [];
  const api = createProxyApi({
    fetch: (input, init) => {
      requests.push({
        url:
          typeof input === 'string'
            ? input
            : input instanceof URL
              ? input.href
              : input.url,
        headers: new Headers(init?.headers),
      });
      return answer instanceof Error
        ? Promise.reject(answer)
        : Promise.resolve(new Response(null, { status: answer }));
    },
  });
  return { api, requests };
}

describe('createProxyApi', () => {
  it('checks an Access Code with the Proxy', async () => {
    const { api, requests } = apiAnswering(204);

    await expect(api.checkAccessCode('my-code')).resolves.toBe('valid');
    expect(requests[0]?.url).toBe('/api/access');
    expect(requests[0]?.headers.get('x-access-code')).toBe('my-code');
  });

  it('reports a code the Proxy refuses as wrong', async () => {
    await expect(apiAnswering(401).api.checkAccessCode('nope')).resolves.toBe(
      'wrong',
    );
  });

  it.each([500, 502, 404])(
    'reports a %i answer as unreachable',
    async (status) => {
      await expect(
        apiAnswering(status).api.checkAccessCode('code'),
      ).resolves.toBe('unreachable');
    },
  );

  it('reports a network failure as unreachable', async () => {
    await expect(
      apiAnswering(new TypeError('Failed to fetch')).api.checkAccessCode(
        'code',
      ),
    ).resolves.toBe('unreachable');
  });
});

function apiAnsweringJson(status: number, body?: unknown) {
  const requests: { url: string; headers: Headers }[] = [];
  const api = createProxyApi({
    fetch: (input, init) => {
      requests.push({
        url:
          typeof input === 'string'
            ? input
            : input instanceof URL
              ? input.href
              : input.url,
        headers: new Headers(init?.headers),
      });
      return Promise.resolve(
        new Response(body === undefined ? null : JSON.stringify(body), {
          status,
        }),
      );
    },
  });
  return { api, requests };
}

const AF1504 = {
  flightNumber: { designator: 'AF', form: 'iata', number: 1504 },
  date: '2026-12-22',
} as const;

describe('fetchFlight', () => {
  it('asks the Proxy for a Tracked Flight with the Access Code', async () => {
    const answer = { operatingFlight: { codeshare: false }, legs: [] };
    const { api, requests } = apiAnsweringJson(200, answer);

    await expect(api.fetchFlight('my-code', AF1504)).resolves.toEqual({
      ok: true,
      value: answer,
    });
    expect(requests[0]?.url).toBe('/api/flights/AF1504/2026-12-22');
    expect(requests[0]?.headers.get('x-access-code')).toBe('my-code');
  });

  it.each([
    [401, { error: 'accessDenied' }, { error: 'accessDenied' }],
    [
      429,
      { error: 'budgetReached', until: '2027-01-01' },
      { error: 'budgetReached', until: '2027-01-01' },
    ],
    [404, { error: 'flightNotFound' }, { error: 'flightNotFound' }],
    [422, { error: 'beyondLookahead' }, { error: 'beyondLookahead' }],
    [503, { error: 'providerBusy' }, { error: 'providerBusy' }],
    [502, { error: 'providerUnavailable' }, { error: 'providerUnavailable' }],
    [400, { error: 'invalidFlight' }, { error: 'invalid' }],
    [500, { error: 'internal' }, { error: 'providerUnavailable' }],
    [429, { error: 'budgetReached' }, { error: 'providerUnavailable' }],
  ])('turns a %i %j into %j', async (status, body, problem) => {
    await expect(
      apiAnsweringJson(status, body).api.fetchFlight('code', AF1504),
    ).resolves.toEqual({
      ok: false,
      ...problem,
    });
  });

  it('reports no answer as unreachable', async () => {
    const api = createProxyApi({
      fetch: () => Promise.reject(new TypeError('offline')),
    });

    await expect(api.fetchFlight('code', AF1504)).resolves.toEqual({
      ok: false,
      error: 'unreachable',
    });
  });
});

describe('fetchPosition', () => {
  it('asks the Proxy for an Aircraft’s Position', async () => {
    const { api, requests } = apiAnsweringJson(200, { kind: 'notSeen' });

    await expect(api.fetchPosition('my-code', 'F-GKXC')).resolves.toEqual({
      ok: true,
      value: { kind: 'notSeen' },
    });
    expect(requests[0]?.url).toBe('/api/positions/F-GKXC');
  });
});

describe('fetchBudget', () => {
  it('asks the Proxy for the Monthly Budget with the Access Code', async () => {
    const status = { spentUsd: 0.43, limitUsd: 4.5, resetsOn: '2027-01-01' };
    const { api, requests } = apiAnsweringJson(200, status);

    await expect(api.fetchBudget('my-code')).resolves.toEqual({
      ok: true,
      value: status,
    });
    expect(requests[0]?.url).toBe('/api/budget');
    expect(requests[0]?.headers.get('x-access-code')).toBe('my-code');
  });
});
