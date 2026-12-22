import { createServer, connect, type Socket } from 'node:net';
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createPostgresBudgetStore } from './postgresBudgetStore.ts';

/**
 * A TCP proxy to Postgres that can stop forwarding, as a connection that dies without a word
 * (a node or its network gone) looks to the Proxy.
 */
async function silenceableProxy(target: URL) {
  let silent = false;
  const sockets: Socket[] = [];
  const server = createServer((client) => {
    const upstream = connect(Number(target.port || 5432), target.hostname);
    sockets.push(client, upstream);
    client.on('data', (chunk) => {
      if (!silent) upstream.write(chunk);
    });
    upstream.on('data', (chunk) => {
      if (!silent) client.write(chunk);
    });
    client.on('error', () => undefined);
    upstream.on('error', () => undefined);
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address();
  const port = typeof address === 'object' && address ? address.port : 0;
  const url = new URL(target);
  url.host = `127.0.0.1:${String(port)}`;
  return {
    url: url.toString(),
    silence: () => {
      silent = true;
    },
    close: () => {
      for (const socket of sockets) socket.destroy();
      server.close();
    },
  };
}

/** A database these tests may drop the budget table of; CI runs Postgres for them. */
const DATABASE_URL = process.env.BUDGET_TEST_DATABASE_URL ?? '';

describe('the Postgres test database', () => {
  it.runIf(process.env.CI !== undefined)('is set in CI', () => {
    expect(DATABASE_URL, 'BUDGET_TEST_DATABASE_URL').not.toBe('');
  });
});

describe.skipIf(DATABASE_URL === '')('createPostgresBudgetStore', () => {
  const stores: ReturnType<typeof createPostgresBudgetStore>[] = [];
  const open = (url = DATABASE_URL) => {
    const store = createPostgresBudgetStore(url);
    stores.push(store);
    return store;
  };

  beforeAll(async () => {
    const admin = new pg.Client({ connectionString: DATABASE_URL });
    await admin.connect();
    await admin.query('DROP TABLE IF EXISTS monthly_budget');
    await admin.end();
  });

  afterAll(async () => {
    await Promise.all(stores.map((store) => store.close()));
  });

  it('reads 0 for a month with no spending, creating its table', async () => {
    await expect(open().load('2026-01')).resolves.toBe(0);
  });

  it('adds up each month’s spending and answers its total', async () => {
    const store = open();

    await expect(store.add('2026-02', 0.25)).resolves.toBe(0.25);
    await expect(store.add('2026-02', 0.005)).resolves.toBe(0.255);
    await expect(store.load('2026-02')).resolves.toBe(0.255);
    await expect(store.load('2026-03')).resolves.toBe(0);
  });

  it('keeps what a previous Proxy added', async () => {
    await open().add('2026-04', 1.5);

    await expect(open().load('2026-04')).resolves.toBe(1.5);
  });

  it('sums what two Proxies add at once', async () => {
    const [old, replacement] = [open(), open()];

    await Promise.all(
      Array.from({ length: 40 }, (_, i) =>
        (i % 2 === 0 ? old : replacement).add('2026-05', 0.005),
      ),
    );
    await expect(old.load('2026-05')).resolves.toBe(0.2);
  });

  it('rejects, rather than hangs, when a connection goes silent', async () => {
    const proxy = await silenceableProxy(new URL(DATABASE_URL));
    const store = createPostgresBudgetStore(proxy.url, { timeoutMs: 500 });
    stores.push(store);
    try {
      await expect(store.load('2026-07')).resolves.toBe(0);
      proxy.silence();

      const started = Date.now();
      await expect(store.load('2026-07')).rejects.toThrow();
      expect(Date.now() - started).toBeLessThan(3_000);
    } finally {
      proxy.close();
    }
  });

  it('rejects with the driver’s error code while Postgres is unreachable', async () => {
    const unreachable = open('postgresql://nobody:nothing@127.0.0.1:1/none');

    await expect(unreachable.load('2026-06')).rejects.toMatchObject({
      code: 'ECONNREFUSED',
    });
  });
});
