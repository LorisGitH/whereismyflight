import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  type BudgetStore,
  createDailyLimit,
  createFileBudgetStore,
  createMonthlyBudget,
} from './budget.ts';

const DEC_22 = Date.parse('2026-12-22T10:00Z');
const JAN_01 = Date.parse('2027-01-01T00:00Z');

function budgetFile(): string {
  return join(mkdtempSync(join(tmpdir(), 'budget-')), 'budget.json');
}

describe('createMonthlyBudget', () => {
  it('allows calls while they fit in the month', () => {
    const budget = createMonthlyBudget({ limitUsd: 0.05, now: () => DEC_22 });

    expect(budget.canAfford(0.02)).toBe(true);
    budget.record(0.02);
    budget.record(0.02);
    expect(budget.canAfford(0.01)).toBe(true);
    expect(budget.canAfford(0.02)).toBe(false);
    expect(budget.spentUsd()).toBeCloseTo(0.04);
  });

  it('resets on the first day of the next month, in UTC', () => {
    let now = DEC_22;
    const budget = createMonthlyBudget({ limitUsd: 0.01, now: () => now });
    budget.record(0.01);

    expect(budget.canAfford(0.01)).toBe(false);
    expect(budget.resetsOn()).toBe('2027-01-01');
    now = JAN_01;
    expect(budget.canAfford(0.01)).toBe(true);
    expect(budget.resetsOn()).toBe('2027-02-01');
  });

  it('keeps the month’s spending in a file across restarts', async () => {
    const file = budgetFile();
    const first = createMonthlyBudget({
      limitUsd: 1,
      now: () => DEC_22,
      store: createFileBudgetStore(file),
    });
    await first.ready;
    first.record(0.25);
    await first.flush();

    const restarted = createMonthlyBudget({
      limitUsd: 1,
      now: () => DEC_22,
      store: createFileBudgetStore(file),
    });
    await restarted.ready;
    expect(restarted.spentUsd()).toBeCloseTo(0.25);
    expect(JSON.parse(readFileSync(file, 'utf8'))).toEqual({
      month: '2026-12',
      spentUsd: 0.25,
    });
  });

  it('ignores a file from a previous month', async () => {
    const file = budgetFile();
    writeFileSync(file, JSON.stringify({ month: '2026-11', spentUsd: 0.9 }));

    const budget = createMonthlyBudget({
      limitUsd: 1,
      now: () => DEC_22,
      store: createFileBudgetStore(file),
    });
    await budget.ready;
    expect(budget.spentUsd()).toBe(0);
  });

  it('starts from zero when the file is missing or unreadable', async () => {
    const file = budgetFile();
    await expect(createFileBudgetStore(file).load('2026-12')).resolves.toBe(0);
    writeFileSync(file, 'not json');
    await expect(createFileBudgetStore(file).load('2026-12')).resolves.toBe(0);
  });
});

/** A BudgetStore in memory whose answers the test controls. */
function fakeStore(spent: Record<string, number> = {}) {
  const adds: [string, number][] = [];
  let failures = 0;
  let failure: Error = Object.assign(new Error('connect ECONNREFUSED'), {
    code: 'ECONNREFUSED',
  });
  const store: BudgetStore = {
    load(month) {
      if (failures > 0) {
        failures -= 1;
        return Promise.reject(failure);
      }
      return Promise.resolve(spent[month] ?? 0);
    },
    add(month, costUsd) {
      if (failures > 0) {
        failures -= 1;
        return Promise.reject(failure);
      }
      adds.push([month, costUsd]);
      spent[month] = (spent[month] ?? 0) + costUsd;
      return Promise.resolve(spent[month]);
    },
  };
  return {
    store,
    adds,
    spent,
    /** The next `count` calls fail with `error`. */
    fail(count: number, error: Error = failure) {
      failures = count;
      failure = error;
    },
  };
}

describe('createMonthlyBudget with a store', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('allows no call until the month’s spending is read from the store', async () => {
    const { store } = fakeStore({ '2026-12': 0.9 });
    const budget = createMonthlyBudget({
      limitUsd: 1,
      now: () => DEC_22,
      store,
    });

    expect(budget.known()).toBe(false);
    await budget.ready;
    expect(budget.known()).toBe(true);
    expect(budget.spentUsd()).toBeCloseTo(0.9);
    expect(budget.canAfford(0.2)).toBe(false);
  });

  it('asks again while the store is unavailable', async () => {
    vi.useFakeTimers();
    const fake = fakeStore({ '2026-12': 0.5 });
    fake.fail(2);
    const budget = createMonthlyBudget({
      limitUsd: 1,
      now: () => DEC_22,
      store: fake.store,
      retryMs: 5_000,
    });

    await vi.advanceTimersByTimeAsync(5_000);
    expect(budget.known()).toBe(false);
    await vi.advanceTimersByTimeAsync(5_000);
    expect(budget.known()).toBe(true);
    expect(budget.spentUsd()).toBeCloseTo(0.5);
  });

  it('adds each call to the store', async () => {
    const fake = fakeStore();
    const budget = createMonthlyBudget({
      limitUsd: 1,
      now: () => DEC_22,
      store: fake.store,
    });
    await budget.ready;

    budget.record(0.25);
    budget.record(0.005);
    await budget.flush();
    expect(fake.adds).toEqual([
      ['2026-12', 0.25],
      ['2026-12', 0.005],
    ]);
  });

  it('counts what another Proxy spent, as the store reports it', async () => {
    const fake = fakeStore();
    const budget = createMonthlyBudget({
      limitUsd: 1,
      now: () => DEC_22,
      store: fake.store,
    });
    await budget.ready;
    fake.spent['2026-12'] = 0.5; // the other pod of a rolling update

    budget.record(0.25);
    await budget.flush();
    expect(budget.spentUsd()).toBeCloseTo(0.75);
  });

  it('sends again what the store failed to record, and keeps counting meanwhile', async () => {
    vi.useFakeTimers();
    const fake = fakeStore();
    const budget = createMonthlyBudget({
      limitUsd: 1,
      now: () => DEC_22,
      store: fake.store,
      retryMs: 5_000,
    });
    await budget.ready;

    fake.fail(1);
    budget.record(0.25);
    await vi.advanceTimersByTimeAsync(0);
    budget.record(0.1);
    expect(budget.spentUsd()).toBeCloseTo(0.35);
    expect(fake.adds).toEqual([]);

    await vi.advanceTimersByTimeAsync(5_000);
    expect(fake.adds).toEqual([['2026-12', 0.35]]);
    expect(fake.spent['2026-12']).toBeCloseTo(0.35);
  });

  it('logs an outage once with its error code, never the message, and its end', async () => {
    vi.useFakeTimers();
    const fake = fakeStore();
    fake.fail(
      3,
      Object.assign(
        new Error('password authentication failed for host db.example'),
        {
          code: '28P01',
        },
      ),
    );
    const lines: string[] = [];
    createMonthlyBudget({
      limitUsd: 1,
      now: () => DEC_22,
      store: fake.store,
      retryMs: 5_000,
      log: (line) => lines.push(line),
    });

    await vi.advanceTimersByTimeAsync(15_000);
    expect(lines).toEqual([
      'Budget store unavailable (28P01): lookups wait until it answers.',
      'Budget store answering again.',
    ]);
  });
});

describe('createDailyLimit', () => {
  it('allows a number of calls per UTC day', () => {
    let now = Date.parse('2026-12-22T23:59:00Z');
    const limit = createDailyLimit({ maxCalls: 2, now: () => now });

    limit.record(1);
    limit.record(1);
    expect(limit.canAfford(1)).toBe(false);
    expect(limit.resetsOn()).toBe('2026-12-23');

    now = Date.parse('2026-12-23T00:00:00Z');
    expect(limit.canAfford(1)).toBe(true);
    expect(limit.resetsOn()).toBe('2026-12-24');
  });
});
