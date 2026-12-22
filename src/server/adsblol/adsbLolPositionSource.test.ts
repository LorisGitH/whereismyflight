import { describe, expect, it } from 'vitest';
import { createDailyLimit } from '../budget.ts';
import { fixture } from '../fixtures/fixtures.ts';
import { ProviderError } from '../providerError.ts';
import { createUpstream } from '../upstream.ts';
import { createAdsbLolPositionSource } from './adsbLolPositionSource.ts';

const NOW = Date.parse('2026-12-22T10:37:00Z');

function sourceAnswering(
  answer: { status: number; body: unknown } | Error,
  maxCalls = 400,
) {
  const requests: { url: string; headers: Headers }[] = [];
  const source = createAdsbLolPositionSource({
    upstream: createUpstream({
      budget: createDailyLimit({ maxCalls, now: () => NOW }),
      now: () => NOW,
    }),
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
      if (answer instanceof Error) return Promise.reject(answer);
      return Promise.resolve(
        new Response(
          typeof answer.body === 'string'
            ? answer.body
            : JSON.stringify(answer.body),
          { status: answer.status },
        ),
      );
    },
  });
  return { source, requests };
}

const ok = (name: string) => ({
  status: 200,
  body: fixture(`adsb-lol/${name}`),
});

describe('createAdsbLolPositionSource', () => {
  it('reads an airborne Aircraft', async () => {
    const { source, requests } = sourceAnswering(ok('registration-airborne'));

    await expect(source.positionOf('f-htya')).resolves.toEqual({
      kind: 'airborne',
      seenAt: 1797935833500 - 24,
      latitude: 48.90699,
      longitude: 1.502091,
      altitudeFeet: 16750,
      groundSpeedKnots: 365.3,
    });
    expect(requests[0]?.url).toBe(
      'https://api.adsb.lol/v2/registration/F-HTYA',
    );
    expect(requests[0]?.headers.get('user-agent')).toBe('WhereIsMyFlight');
  });

  it('reads an Aircraft on the ground', async () => {
    const { source } = sourceAnswering(ok('registration-on-ground'));

    await expect(source.positionOf('F-GKXL')).resolves.toEqual({
      kind: 'onGround',
      seenAt: 1797935903000 - 25794,
      latitude: 48.998127,
      longitude: 2.558604,
    });
  });

  it('reports an Aircraft that is not transmitting as not seen', async () => {
    const { source } = sourceAnswering(ok('registration-not-seen'));

    await expect(source.positionOf('F-HBXA')).resolves.toEqual({
      kind: 'notSeen',
    });
  });

  it('reports an Aircraft heard without a position as not seen', async () => {
    const { source } = sourceAnswering({
      status: 200,
      body: { now: NOW, ac: [{ r: 'F-HTYA', alt_baro: 16750, seen: 1 }] },
    });

    await expect(source.positionOf('F-HTYA')).resolves.toEqual({
      kind: 'notSeen',
    });
  });

  it('keeps the most recent of several reports', async () => {
    const { source } = sourceAnswering({
      status: 200,
      body: {
        now: NOW,
        ac: [
          { alt_baro: 1000, gs: 150, lat: 1, lon: 1, seen_pos: 20 },
          { alt_baro: 2000, gs: 200, lat: 2, lon: 2, seen_pos: 2 },
        ],
      },
    });

    await expect(source.positionOf('F-HTYA')).resolves.toMatchObject({
      altitudeFeet: 2000,
      seenAt: NOW - 2000,
    });
  });

  it('asks adsb.lol again only after 30 seconds', async () => {
    const { source, requests } = sourceAnswering(ok('registration-airborne'));

    await source.positionOf('F-HTYA');
    await source.positionOf('f-htya');
    expect(requests).toHaveLength(1);
  });

  it.each([
    [{ status: 429, body: 'Too Many Requests' }, 'busy'],
    [{ status: 503, body: 'Service Unavailable' }, 'unavailable'],
    [{ status: 200, body: 'not json' }, 'unavailable'],
    [{ status: 200, body: { now: NOW } }, 'unavailable'],
    [new TypeError('fetch failed'), 'unavailable'],
  ] as const)('turns %j into a %s ProviderError', async (answer, kind) => {
    const { source } = sourceAnswering(answer);

    await expect(source.positionOf('F-HTYA')).rejects.toEqual(
      new ProviderError(kind),
    );
  });

  it('stops calling adsb.lol for the day once the daily limit is reached', async () => {
    const { source, requests } = sourceAnswering(
      ok('registration-airborne'),
      1,
    );

    await source.positionOf('F-HTYA');
    await expect(source.positionOf('F-GKXL')).rejects.toEqual(
      new ProviderError('busy'),
    );
    expect(requests).toHaveLength(1);
  });
});
