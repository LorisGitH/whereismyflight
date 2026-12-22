import { describe, expect, it } from 'vitest';
import { ConfigError, readConfig } from './config.ts';

const COMPLETE = {
  AEROAPI_KEY: 'key',
  ACCESS_CODE: 'code',
  MONTHLY_BUDGET_USD: '4.5',
  PORT: '8080',
};

describe('readConfig', () => {
  it('reads the required variables, with defaults for the optional ones', () => {
    expect(readConfig(COMPLETE)).toEqual({
      aeroApiKey: 'key',
      accessCode: 'code',
      monthlyBudgetUsd: 4.5,
      port: 8080,
      staticDir: 'dist',
    });
  });

  it('reads the optional variables', () => {
    expect(
      readConfig({
        ...COMPLETE,
        BUDGET_FILE: '/data/budget.json',
        STATIC_DIR: '/app/dist',
      }),
    ).toMatchObject({
      budgetFile: '/data/budget.json',
      staticDir: '/app/dist',
    });
    expect(
      readConfig({
        ...COMPLETE,
        BUDGET_DATABASE_URL: 'postgresql://user:pass@db:5432/budget',
      }),
    ).toMatchObject({
      budgetDatabaseUrl: 'postgresql://user:pass@db:5432/budget',
    });
  });

  it('refuses two budget stores, without printing either', () => {
    expect(() =>
      readConfig({
        ...COMPLETE,
        BUDGET_FILE: '/data/budget.json',
        BUDGET_DATABASE_URL: 'postgresql://user:secret@db/budget',
      }),
    ).toThrow(
      new ConfigError('Set BUDGET_FILE or BUDGET_DATABASE_URL, not both'),
    );
  });

  it('names every missing variable, and none of the values', () => {
    expect(() => readConfig({ ACCESS_CODE: 'secret-code', PORT: '' })).toThrow(
      new ConfigError(
        'Missing environment variables: AEROAPI_KEY, MONTHLY_BUDGET_USD, PORT',
      ),
    );
  });

  it.each([
    [
      { MONTHLY_BUDGET_USD: 'lots' },
      'MONTHLY_BUDGET_USD must be a number of US dollars, 0 or more',
    ],
    [
      { MONTHLY_BUDGET_USD: '-1' },
      'MONTHLY_BUDGET_USD must be a number of US dollars, 0 or more',
    ],
    [{ PORT: '80.5' }, 'PORT must be a whole number from 1 to 65535'],
    [{ PORT: '70000' }, 'PORT must be a whole number from 1 to 65535'],
  ])('rejects %j', (override, message) => {
    expect(() => readConfig({ ...COMPLETE, ...override })).toThrow(
      new ConfigError(message),
    );
  });
});
