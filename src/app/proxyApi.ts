import type { ProxyApi } from '../domain/proxyApi';

const TIMEOUT_MS = 15_000;

/** The Proxy, reached on the app's own origin (ADR 0002). */
export function createProxyApi(
  options: { fetch?: typeof fetch } = {},
): ProxyApi {
  const send = options.fetch ?? ((input, init) => fetch(input, init));

  return {
    async checkAccessCode(code) {
      try {
        const response = await send('/api/access', {
          headers: { 'X-Access-Code': code },
          signal: AbortSignal.timeout(TIMEOUT_MS),
        });
        if (response.status === 204) return 'valid';
        return response.status === 401 ? 'wrong' : 'unreachable';
      } catch {
        return 'unreachable';
      }
    },
  };
}
