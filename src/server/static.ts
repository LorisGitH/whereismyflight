import { readFile, stat } from 'node:fs/promises';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { extname, resolve, sep } from 'node:path';

/**
 * The page loads only same-origin files, and talks only to the Proxy. Widen a directive
 * here when the app starts loading something new.
 * https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Content-Security-Policy
 */
export const CONTENT_SECURITY_POLICY = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self'",
  "img-src 'self'",
  "font-src 'self'",
  "connect-src 'self'",
  "worker-src 'self'",
  "manifest-src 'self'",
  "object-src 'none'",
  "base-uri 'none'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join('; ');

const REVALIDATE = 'no-cache';
const FOREVER = 'public, max-age=31536000, immutable';
const MONTH = 'public, max-age=2592000';

/**
 * Only these paths are served; anything else in the build is a 404. Entry points
 * revalidate so an installed copy picks up a new version; hashed names never change;
 * icon names carry no hash, so 30 days rather than a year.
 */
const RULES: {
  path: RegExp;
  cacheControl: string;
  file?: string;
  page?: true;
}[] = [
  { path: /^\/$/, file: '/index.html', cacheControl: REVALIDATE, page: true },
  { path: /^\/index\.html$/, cacheControl: REVALIDATE, page: true },
  { path: /^\/(sw|registerSW)\.js$/, cacheControl: REVALIDATE },
  { path: /^\/manifest\.webmanifest$/, cacheControl: REVALIDATE },
  { path: /^\/assets\/[\w.-]+$/, cacheControl: FOREVER },
  { path: /^\/workbox-[\w-]+\.js$/, cacheControl: FOREVER },
  {
    path: /^\/((pwa|maskable-icon|apple-touch-icon)-[\dx-]+\.png|favicon\.(ico|svg))$/,
    cacheControl: MONTH,
  },
];

const CONTENT_TYPES: Partial<Record<string, string>> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.webmanifest': 'application/manifest+json',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
};

/** Serves the built app from `root` the way letsgetfit's nginx does. */
export async function serveStatic(
  request: IncomingMessage,
  response: ServerResponse,
  root: string,
  pathname: string,
): Promise<void> {
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    response.writeHead(405, { Allow: 'GET, HEAD' }).end();
    return;
  }
  const rule = RULES.find(({ path }) => path.test(pathname));
  const filePath = rule && insideRoot(root, rule.file ?? pathname);
  const file = filePath && (await readIfFile(filePath));
  if (!rule || !filePath || !file) {
    response
      .writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' })
      .end('Not found');
    return;
  }

  const etag = `W/"${file.size.toString(16)}-${Math.trunc(file.mtimeMs).toString(16)}"`;
  const headers: Record<string, string> = {
    'Cache-Control': rule.cacheControl,
    ETag: etag,
    'Content-Type':
      CONTENT_TYPES[extname(filePath)] ?? 'application/octet-stream',
    ...(rule.page
      ? { 'Content-Security-Policy': CONTENT_SECURITY_POLICY }
      : {}),
  };
  if (request.headers['if-none-match'] === etag) {
    response.writeHead(304, headers).end();
    return;
  }
  response.writeHead(200, {
    ...headers,
    'Content-Length': String(file.size),
  });
  response.end(request.method === 'HEAD' ? undefined : file.content);
}

function insideRoot(root: string, pathname: string): string | undefined {
  const base = resolve(root);
  const target = resolve(base, `.${pathname}`);
  return target.startsWith(base + sep) ? target : undefined;
}

async function readIfFile(path: string) {
  try {
    const info = await stat(path);
    if (!info.isFile()) return undefined;
    return {
      size: info.size,
      mtimeMs: info.mtimeMs,
      content: await readFile(path),
    };
  } catch {
    return undefined;
  }
}
