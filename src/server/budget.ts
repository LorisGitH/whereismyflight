import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import type { CalendarDate } from '../domain/calendarDate.ts';
import type { Instant } from '../domain/time.ts';

/** What is spent in one calendar month, UTC (`month` is `YYYY-MM`). */
export interface BudgetState {
  month: string;
  spentUsd: number;
}

export interface BudgetStore {
  load(): BudgetState | undefined;
  save(state: BudgetState): void;
}

/**
 * The Flight Data Provider spend the Proxy allows itself each month (ADR 0004). Only the
 * Proxy's own calls are counted, so the limit should sit inside the provider's free credit.
 */
/** A limit the Upstream checks before each call, in its own unit (dollars or calls). */
export interface SpendingLimit {
  canAfford(cost: number): boolean;
  record(cost: number): void;
  /** The day the spending goes back to zero. */
  resetsOn(): CalendarDate;
}

export interface MonthlyBudget extends SpendingLimit {
  spentUsd(): number;
}

export function createMonthlyBudget(options: {
  limitUsd: number;
  now: () => Instant;
  store?: BudgetStore;
}): MonthlyBudget {
  const { limitUsd, now, store } = options;
  let state: BudgetState = store?.load() ?? {
    month: monthOf(now()),
    spentUsd: 0,
  };

  const current = (): BudgetState => {
    const month = monthOf(now());
    if (state.month !== month) state = { month, spentUsd: 0 };
    return state;
  };

  return {
    // A tiny tolerance keeps sums of decimal costs (0.1 + 0.2) from refusing the last call.
    canAfford: (costUsd) => current().spentUsd + costUsd <= limitUsd + 1e-9,
    record(costUsd) {
      state = { ...current(), spentUsd: current().spentUsd + costUsd };
      store?.save(state);
    },
    spentUsd: () => current().spentUsd,
    resetsOn() {
      const date = new Date(now());
      const next = new Date(
        Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 1),
      );
      return next.toISOString().slice(0, 10);
    },
  };
}

/** Keeps the BudgetState in a small JSON file, e.g. on a volume. */
export function createFileBudgetStore(path: string): BudgetStore {
  return {
    load() {
      try {
        const parsed: unknown = JSON.parse(readFileSync(path, 'utf8'));
        return isBudgetState(parsed) ? parsed : undefined;
      } catch {
        return undefined;
      }
    },
    save(state) {
      mkdirSync(dirname(path), { recursive: true });
      writeFileSync(path, JSON.stringify(state));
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
