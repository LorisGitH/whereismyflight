import type {
  IncomingMessage,
  RequestListener,
  ServerResponse,
} from 'node:http';
import { accessCodeMatches } from './accessCode.ts';
import { ApiError } from './apiError.ts';
import { serveStatic } from './static.ts';
import { BudgetReachedError } from './upstream.ts';

/** A JSON endpoint under `/api`, e.g. path `/api/flights/:flightNumber/:date`. */
export interface ApiRoute {
  path: string;
  /** Resolves to the JSON body of a 200 answer. */
  handle(params: Partial<Record<string, string>>): Promise<unknown>;
}

export interface ProxyOptions {
  accessCode: string;
  staticDir: string;
  routes: readonly ApiRoute[];
  /** Receives one line per API request: method, route pattern and status, never the URL. */
  log: (line: string) => void;
}

const HEALTH = '/api/health';
const ACCESS = '/api/access';
const UNKNOWN = '/api/*';

/** The Proxy (ADR 0002): the `/api` endpoints behind the Access Code, and the built app. */
export function createProxy(options: ProxyOptions): RequestListener {
  return (request, response) => {
    response.setHeader('X-Content-Type-Options', 'nosniff');
    const pathname = new URL(request.url ?? '/', 'http://proxy').pathname;
    const handled =
      pathname === '/api' || pathname.startsWith('/api/')
        ? handleApi(request, response, pathname, options)
        : serveStatic(request, response, options.staticDir, pathname);
    handled.catch(() => {
      if (!response.headersSent) response.writeHead(500);
      response.end();
    });
  };
}

async function handleApi(
  request: IncomingMessage,
  response: ServerResponse,
  pathname: string,
  { accessCode, routes, log }: ProxyOptions,
): Promise<void> {
  const answer = (pattern: string, status: number, body?: unknown) => {
    if (pattern !== HEALTH) {
      log(`${request.method ?? '?'} ${pattern} ${String(status)}`);
    }
    sendJson(response, status, body);
  };

  if (request.method !== 'GET') {
    response.setHeader('Allow', 'GET');
    answer(UNKNOWN, 405, { error: 'methodNotAllowed' });
    return;
  }
  if (pathname === HEALTH) {
    answer(HEALTH, 200, { status: 'ok' });
    return;
  }

  const match = matchRoute(routes, pathname);
  const pattern = pathname === ACCESS ? ACCESS : (match?.route.path ?? UNKNOWN);
  const given = request.headers['x-access-code'];
  if (
    !accessCodeMatches(
      accessCode,
      typeof given === 'string' ? given : undefined,
    )
  ) {
    answer(pattern, 401, { error: 'accessDenied' });
    return;
  }
  if (pathname === ACCESS) {
    answer(pattern, 204);
    return;
  }
  if (!match) {
    answer(pattern, 404, { error: 'notFound' });
    return;
  }

  try {
    answer(pattern, 200, await match.route.handle(match.params));
  } catch (error) {
    if (error instanceof ApiError) {
      answer(pattern, error.status, error.body);
      return;
    }
    if (error instanceof BudgetReachedError) {
      answer(pattern, 429, { error: 'budgetReached', until: error.until });
      return;
    }
    // Only the error's class: messages can carry flight numbers from upstream URLs.
    log(
      `${pattern} failed: ${error instanceof Error ? error.name : typeof error}`,
    );
    answer(pattern, 500, { error: 'internal' });
  }
}

function matchRoute(routes: readonly ApiRoute[], pathname: string) {
  const segments = pathname.split('/');
  for (const route of routes) {
    const parts = route.path.split('/');
    if (parts.length !== segments.length) continue;
    const params: Partial<Record<string, string>> = {};
    const matches = parts.every((part, index) => {
      const segment = segments[index] ?? '';
      if (!part.startsWith(':')) return part === segment;
      const value = decode(segment);
      if (value === undefined || value === '') return false;
      params[part.slice(1)] = value;
      return true;
    });
    if (matches) return { route, params };
  }
  return undefined;
}

function decode(segment: string): string | undefined {
  try {
    return decodeURIComponent(segment);
  } catch {
    return undefined;
  }
}

function sendJson(
  response: ServerResponse,
  status: number,
  body: unknown,
): void {
  response.setHeader('Cache-Control', 'no-store');
  if (body === undefined) {
    response.writeHead(status).end();
    return;
  }
  response
    .writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' })
    .end(JSON.stringify(body));
}
