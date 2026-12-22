import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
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

  it('keeps the month’s spending in a file across restarts', () => {
    const file = budgetFile();
    createMonthlyBudget({
      limitUsd: 1,
      now: () => DEC_22,
      store: createFileBudgetStore(file),
    }).record(0.25);

    const restarted = createMonthlyBudget({
      limitUsd: 1,
      now: () => DEC_22,
      store: createFileBudgetStore(file),
    });
    expect(restarted.spentUsd()).toBeCloseTo(0.25);
    expect(JSON.parse(readFileSync(file, 'utf8'))).toEqual({
      month: '2026-12',
      spentUsd: 0.25,
    });
  });

  it('ignores a file from a previous month', () => {
    const file = budgetFile();
    writeFileSync(file, JSON.stringify({ month: '2026-11', spentUsd: 0.9 }));

    const budget = createMonthlyBudget({
      limitUsd: 1,
      now: () => DEC_22,
      store: createFileBudgetStore(file),
    });
    expect(budget.spentUsd()).toBe(0);
  });

  it('starts from zero when the file is missing or unreadable', () => {
    const file = budgetFile();
    expect(createFileBudgetStore(file).load()).toBeUndefined();
    writeFileSync(file, 'not json');
    expect(createFileBudgetStore(file).load()).toBeUndefined();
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
