import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createPostgresBudgetStore } from './postgresBudgetStore.ts';

/** A database these tests may drop the budget table of; CI runs Postgres for them. */
const URL = process.env.BUDGET_TEST_DATABASE_URL ?? '';

describe('the Postgres test database', () => {
  it.runIf(process.env.CI !== undefined)('is set in CI', () => {
    expect(URL, 'BUDGET_TEST_DATABASE_URL').not.toBe('');
  });
});

describe.skipIf(URL === '')('createPostgresBudgetStore', () => {
  const stores: ReturnType<typeof createPostgresBudgetStore>[] = [];
  const open = (url = URL) => {
    const store = createPostgresBudgetStore(url);
    stores.push(store);
    return store;
  };

  beforeAll(async () => {
    const admin = new pg.Client({ connectionString: URL });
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

  it('rejects with the driver’s error code while Postgres is unreachable', async () => {
    const unreachable = open('postgresql://nobody:nothing@127.0.0.1:1/none');

    await expect(unreachable.load('2026-06')).rejects.toMatchObject({
      code: 'ECONNREFUSED',
    });
  });
});
