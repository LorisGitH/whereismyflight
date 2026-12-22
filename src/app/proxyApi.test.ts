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
