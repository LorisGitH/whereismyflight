import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import type { CalendarDate } from '../domain/calendarDate.ts';
import type { Instant } from '../domain/time.ts';

/** What is spent in one calendar month, UTC (`month` is `YYYY-MM`). */
export interface BudgetState {
  month: string;
  spentUsd: number;
}

/** Keeps each month's spending where a new Proxy finds it: a file, or Postgres (ADR 0010). */
export interface BudgetStore {
  /** What is recorded for `month` (`YYYY-MM`); 0 when nothing is. */
  load(month: string): Promise<number>;
  /** Adds to `month`'s spending and resolves to its new total, other Proxies' included. */
  add(month: string, costUsd: number): Promise<number>;
}

/** A limit the Upstream checks before each call, in its own unit (dollars or calls). */
export interface SpendingLimit {
  /** False while the spending so far isn't known yet: no call may be made. */
  known(): boolean;
  canAfford(cost: number): boolean;
  record(cost: number): void;
  /** The day the spending goes back to zero. */
  resetsOn(): CalendarDate;
}

/**
 * The Flight Data Provider spend the Proxy allows itself each month (ADR 0004). Only the
 * Proxy's own calls are counted, so the limit should sit inside the provider's free credit.
 */
export interface MonthlyBudget extends SpendingLimit {
  spentUsd(): number;
  /** Resolves once the month's spending has been read from the store; at once without one. */
  readonly ready: Promise<void>;
  /** Sends what is not yet recorded and waits for the writes in flight (before shutting down). */
  flush(): Promise<void>;
}

/**
 * With a store, the budget allows no call until it has read the month's spending (a store that
 * doesn't answer must not reopen the month), asks again every `retryMs`, and sends again any
 * spending the store failed to record. It keeps counting in memory meanwhile.
 */
export function createMonthlyBudget(options: {
  limitUsd: number;
  now: () => Instant;
  store?: BudgetStore;
  retryMs?: number;
  /** Told when the store stops and starts answering, with an error code only. */
  log?: (line: string) => void;
}): MonthlyBudget {
  const {
    limitUsd,
    now,
    store,
    retryMs = 5_000,
    log = () => undefined,
  } = options;
  let state: BudgetState = { month: monthOf(now()), spentUsd: 0 };
  let known = store === undefined;
  let markReady = (): void => undefined;
  const ready = new Promise<void>((resolve) => {
    markReady = resolve;
  });
  if (known) markReady();
  /** Spending the store has not recorded yet, by month. */
  const unsaved = new Map<string, number>();
  const writes = new Set<Promise<void>>();
  let retry: ReturnType<typeof setTimeout> | undefined;
  let outage = false;

  const current = (): BudgetState => {
    const month = monthOf(now());
    if (state.month !== month) state = { month, spentUsd: 0 };
    return state;
  };

  const answered = () => {
    if (outage) log('Budget store answering again.');
    outage = false;
  };
  const failed = (error: unknown) => {
    if (!outage)
      log(
        `Budget store unavailable (${errorCode(error)}): lookups wait until it answers.`,
      );
    outage = true;
    retry ??= setTimeout(() => {
      retry = undefined;
      if (!known) load();
      save();
    }, retryMs);
    retry.unref();
  };
  /** Takes the store's total when it is higher: another Proxy spent too. */
  const takeTotal = (month: string, total: number) => {
    if (current().month === month && total > state.spentUsd)
      state = { month, spentUsd: total };
  };

  const load = () => {
    if (!store) return;
    const { month } = current();
    store.load(month).then((total) => {
      answered();
      takeTotal(month, total);
      known = true;
      markReady();
    }, failed);
  };

  const save = () => {
    if (!store) return;
    for (const [month, costUsd] of unsaved) {
      unsaved.delete(month);
      const write: Promise<void> = store
        .add(month, costUsd)
        .then(
          (total) => {
            answered();
            takeTotal(month, total);
          },
          (error: unknown) => {
            unsaved.set(month, (unsaved.get(month) ?? 0) + costUsd);
            failed(error);
          },
        )
        .finally(() => writes.delete(write));
      writes.add(write);
    }
  };

  load();

  return {
    known: () => known,
    // A tiny tolerance keeps sums of decimal costs (0.1 + 0.2) from refusing the last call.
    canAfford: (costUsd) =>
      known && current().spentUsd + costUsd <= limitUsd + 1e-9,
    record(costUsd) {
      const { month, spentUsd } = current();
      state = { month, spentUsd: spentUsd + costUsd };
      if (!store) return;
      unsaved.set(month, (unsaved.get(month) ?? 0) + costUsd);
      // While a retry is pending, this spending goes with it.
      if (!retry) save();
    },
    spentUsd: () => current().spentUsd,
    resetsOn() {
      const date = new Date(now());
      const next = new Date(
        Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 1),
      );
      return next.toISOString().slice(0, 10);
    },
    ready,
    async flush() {
      save();
      await Promise.allSettled([...writes]);
    },
  };
}

/** A driver or system error code (`ECONNREFUSED`, `28P01`), never the message: it can name the host. */
function errorCode(error: unknown): string {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? error.code
      : undefined;
  return typeof code === 'string' ? code : 'no code';
}

/** Keeps the month's BudgetState in a small JSON file, e.g. on a volume. */
export function createFileBudgetStore(path: string): BudgetStore {
  const read = (month: string): number => {
    try {
      const parsed: unknown = JSON.parse(readFileSync(path, 'utf8'));
      return isBudgetState(parsed) && parsed.month === month
        ? parsed.spentUsd
        : 0;
    } catch {
      return 0;
    }
  };
  return {
    load: (month) => Promise.resolve(read(month)),
    add(month, costUsd) {
      try {
        const state: BudgetState = { month, spentUsd: read(month) + costUsd };
        mkdirSync(dirname(path), { recursive: true });
        writeFileSync(path, JSON.stringify(state));
        return Promise.resolve(state.spentUsd);
      } catch (error) {
        return Promise.reject(
          error instanceof Error ? error : new Error(String(error)),
        );
      }
    },
  };
}

function monthOf(instant: Instant): string {
  return new Date(instant).toISOString().slice(0, 7);
}

function isBudgetState(value: unknown): value is BudgetState {
  if (typeof value !== 'object' || value === null) return false;
  const { month, spentUsd } = value as Record<string, unknown>;
  return typeof month === 'string' && typeof spentUsd === 'number';
}

/**
 * At most `maxCalls` calls per UTC day, each recorded with a cost of 1: keeps the app well
 * inside a free service's daily quota. Kept in memory only.
 */
export function createDailyLimit(options: {
  maxCalls: number;
  now: () => Instant;
}): SpendingLimit {
  const { maxCalls, now } = options;
  let day = dayOf(now());
  let calls = 0;

  const current = () => {
    if (dayOf(now()) !== day) {
      day = dayOf(now());
      calls = 0;
    }
    return calls;
  };

  return {
    known: () => true,
    canAfford: (cost) => current() + cost <= maxCalls,
    record(cost) {
      calls = current() + cost;
    },
    resetsOn: () =>
      new Date(Date.parse(`${day}T00:00:00Z`) + 86_400_000)
        .toISOString()
        .slice(0, 10),
  };
}

function dayOf(instant: Instant): CalendarDate {
  return new Date(instant).toISOString().slice(0, 10);
}
