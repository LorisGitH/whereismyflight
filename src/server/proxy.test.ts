import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { ApiError } from './apiError.ts';
import { createMonthlyBudget } from './budget.ts';
import { createProxy, type ApiRoute } from './proxy.ts';
import { createUpstream } from './upstream.ts';

const ACCESS_CODE = 'correct-horse-battery';
const NOW = Date.parse('2026-12-22T10:00Z');

function staticDir(): string {
  const root = mkdtempSync(join(tmpdir(), 'dist-'));
  mkdirSync(join(root, 'assets'));
  writeFileSync(
    join(root, 'index.html'),
    '<!doctype html><title>WhereIsMyFlight</title>',
  );
  writeFileSync(join(root, 'sw.js'), 'self;');
  writeFileSync(join(root, 'registerSW.js'), 'navigator;');
  writeFileSync(join(root, 'manifest.webmanifest'), '{}');
  writeFileSync(join(root, 'assets', 'index-abc123.js'), 'console;');
  writeFileSync(join(root, 'workbox-1a2b3c.js'), 'workbox;');
  writeFileSync(join(root, 'pwa-192x192.png'), 'png');
  writeFileSync(join(root, 'favicon.svg'), '<svg/>');
  writeFileSync(join(root, 'secret.txt'), 'not served');
  return root;
}

let server: Server | undefined;

afterEach(async () => {
  await new Promise((resolve) => server?.close(resolve));
  server = undefined;
});

async function start(options: { limitUsd?: number } = {}) {
  const logs: string[] = [];
  let upstreamCalls = 0;
  const budget = createMonthlyBudget({
    limitUsd: options.limitUsd ?? 1,
    now: () => NOW,
  });
  const upstream = createUpstream({ budget, now: () => NOW });
  const echoFlight: ApiRoute = {
    path: '/api/flights/:flightNumber/:date',
    handle: ({ flightNumber, date }) =>
      upstream.call(
        {
          key: `flight:${flightNumber ?? ''}:${date ?? ''}`,
          costUsd: 0.01,
          ttlMs: 60_000,
        },
        () => {
          upstreamCalls += 1;
          return Promise.resolve({ flightNumber, date });
        },
      ),
  };
  const failing: ApiRoute = {
    path: '/api/broken',
    handle: () => Promise.reject(new Error('AF1234 lookup exploded')),
  };
  const refusing: ApiRoute = {
    path: '/api/refusing',
    handle: () =>
      Promise.reject(new ApiError(404, { error: 'flightNotFound' })),
  };

  server = createServer(
    createProxy({
      accessCode: ACCESS_CODE,
      staticDir: staticDir(),
      routes: [echoFlight, failing, refusing],
      log: (line) => logs.push(line),
    }),
  );
  await new Promise<void>((resolve) => server?.listen(0, '127.0.0.1', resolve));
  const { port } = server.address() as AddressInfo;
  const base = `http://127.0.0.1:${String(port)}`;

  return {
    logs,
    upstreamCalls: () => upstreamCalls,
    get: (path: string, init: RequestInit = {}) => fetch(base + path, init),
    api: (path: string, code = ACCESS_CODE) =>
      fetch(base + path, { headers: { 'X-Access-Code': code } }),
  };
}

describe('the Proxy API', () => {
  it('answers the health check without an Access Code', async () => {
    const { get } = await start();

    const response = await get('/api/health');
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ status: 'ok' });
  });

  it('refuses a request without an Access Code', async () => {
    const { get, upstreamCalls } = await start();

    const response = await get('/api/flights/AF1234/2026-12-22');
    expect(response.status).toBe(401);
    expect(await response.json()).toEqual({ error: 'accessDenied' });
    expect(upstreamCalls()).toBe(0);
  });

  it('refuses a request with a wrong Access Code', async () => {
    const { api } = await start();

    expect((await api('/api/access', 'wrong')).status).toBe(401);
    expect((await api('/api/flights/AF1234/2026-12-22', 'wrong')).status).toBe(
      401,
    );
  });

  it('confirms a correct Access Code', async () => {
    const { api } = await start();

    expect((await api('/api/access')).status).toBe(204);
  });

  it('routes a request with its path parameters, never cached by the browser', async () => {
    const { api } = await start();

    const response = await api('/api/flights/AF1234/2026-12-22');
    expect(response.status).toBe(200);
    expect(response.headers.get('cache-control')).toBe('no-store');
    expect(await response.json()).toEqual({
      flightNumber: 'AF1234',
      date: '2026-12-22',
    });
  });

  it('serves a repeated request from the cache', async () => {
    const { api, upstreamCalls } = await start();

    await api('/api/flights/AF1234/2026-12-22');
    await api('/api/flights/AF1234/2026-12-22');
    expect(upstreamCalls()).toBe(1);
  });

  it('says when the Monthly Budget is reached, and until when', async () => {
    const { api, upstreamCalls } = await start({ limitUsd: 0.01 });
    await api('/api/flights/AF1234/2026-12-22');

    const response = await api('/api/flights/KL2005/2026-12-22');
    expect(response.status).toBe(429);
    expect(await response.json()).toEqual({
      error: 'budgetReached',
      until: '2027-01-01',
    });
    expect(upstreamCalls()).toBe(1);
  });

  it('answers 404 for an unknown API path', async () => {
    const { api } = await start();

    const response = await api('/api/nothing-here');
    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({ error: 'notFound' });
  });

  it('answers with the status and body a route chose', async () => {
    const { api, logs } = await start();

    const response = await api('/api/refusing');
    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({ error: 'flightNotFound' });
    expect(logs).toContain('GET /api/refusing 404');
  });

  it('hides a failing route behind a 500', async () => {
    const { api } = await start();

    const response = await api('/api/broken');
    expect(response.status).toBe(500);
    expect(await response.json()).toEqual({ error: 'internal' });
  });

  it('never logs Access Codes or flight numbers', async () => {
    const { api, logs } = await start();

    await api('/api/flights/AF1234/2026-12-22');
    await api('/api/flights/KL2005/2026-12-23', 'wrong-code');
    await api('/api/broken');

    expect(logs.length).toBeGreaterThan(0);
    for (const line of logs) {
      expect(line).not.toMatch(
        /AF1234|KL2005|2026-12-2|wrong-code|correct-horse/,
      );
    }
    expect(logs).toContain('GET /api/flights/:flightNumber/:date 200');
  });
});

describe('the Proxy serving the app', () => {
  it('serves index.html at / and revalidates it, with the CSP', async () => {
    const { get } = await start();

    const response = await get('/');
    expect(response.status).toBe(200);
    expect(response.headers.get('content-type')).toBe(
      'text/html; charset=utf-8',
    );
    expect(response.headers.get('cache-control')).toBe('no-cache');
    expect(response.headers.get('content-security-policy')).toContain(
      "connect-src 'self'",
    );
    expect(response.headers.get('content-security-policy')).toContain(
      "script-src 'self'",
    );
    expect(await response.text()).toContain('WhereIsMyFlight');
  });

  it.each([
    ['/index.html', 'no-cache', 'text/html; charset=utf-8'],
    ['/sw.js', 'no-cache', 'text/javascript; charset=utf-8'],
    ['/registerSW.js', 'no-cache', 'text/javascript; charset=utf-8'],
    ['/manifest.webmanifest', 'no-cache', 'application/manifest+json'],
    [
      '/assets/index-abc123.js',
      'public, max-age=31536000, immutable',
      'text/javascript; charset=utf-8',
    ],
    [
      '/workbox-1a2b3c.js',
      'public, max-age=31536000, immutable',
      'text/javascript; charset=utf-8',
    ],
    ['/pwa-192x192.png', 'public, max-age=2592000', 'image/png'],
    ['/favicon.svg', 'public, max-age=2592000', 'image/svg+xml'],
  ])(
    'serves %s with Cache-Control %j',
    async (path, cacheControl, contentType) => {
      const { get } = await start();

      const response = await get(path);
      expect(response.status).toBe(200);
      expect(response.headers.get('cache-control')).toBe(cacheControl);
      expect(response.headers.get('content-type')).toBe(contentType);
      expect(response.headers.get('x-content-type-options')).toBe('nosniff');
    },
  );

  it('answers 304 when the browser already has the file', async () => {
    const { get } = await start();

    const etag = (await get('/sw.js')).headers.get('etag') ?? '';
    expect(etag).not.toBe('');
    expect(
      (await get('/sw.js', { headers: { 'If-None-Match': etag } })).status,
    ).toBe(304);
  });

  it.each([
    '/secret.txt',
    '/assets/missing.js',
    '/package.json',
    '/%2e%2e/package.json',
    '/assets/..%2f..%2fpackage.json',
  ])('refuses %s', async (path) => {
    const { get } = await start();

    expect((await get(path)).status).toBe(404);
  });

  it('answers HEAD without a body, and refuses other methods', async () => {
    const { get } = await start();

    const head = await get('/', { method: 'HEAD' });
    expect(head.status).toBe(200);
    expect(await head.text()).toBe('');
    expect((await get('/', { method: 'POST' })).status).toBe(405);
  });
});
