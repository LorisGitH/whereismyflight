/** The Proxy's settings, read from environment variables (secrets come from traquenard). */
export interface Config {
  aeroApiKey: string;
  accessCode: string;
  monthlyBudgetUsd: number;
  port: number;
  /** The built app to serve; `dist` by default. */
  staticDir: string;
  /** Where the month's spending is kept across restarts; in memory only when absent. */
  budgetFile?: string;
  /** A Postgres URL to keep the month's spending in instead (ADR 0010). Never logged. */
  budgetDatabaseUrl?: string;
}

export class ConfigError extends Error {
  override name = 'ConfigError';
}

const REQUIRED = [
  'AEROAPI_KEY',
  'ACCESS_CODE',
  'MONTHLY_BUDGET_USD',
  'PORT',
] as const;

type Environment = Partial<Record<string, string>>;

/** Reads the Config, or throws a ConfigError that names variables but never their values. */
export function readConfig(env: Environment): Config {
  const missing = REQUIRED.filter((name) => (env[name] ?? '').trim() === '');
  if (missing.length > 0) {
    throw new ConfigError(
      `Missing environment variables: ${missing.join(', ')}`,
    );
  }
  const value = (name: (typeof REQUIRED)[number]) => (env[name] ?? '').trim();

  const monthlyBudgetUsd = Number(value('MONTHLY_BUDGET_USD'));
  if (!Number.isFinite(monthlyBudgetUsd) || monthlyBudgetUsd < 0) {
    throw new ConfigError(
      'MONTHLY_BUDGET_USD must be a number of US dollars, 0 or more',
    );
  }
  const port = Number(value('PORT'));
  if (!Number.isInteger(port) || port < 1 || port > 65_535) {
    throw new ConfigError('PORT must be a whole number from 1 to 65535');
  }

  // Empty optional variables count as unset, like the required ones.
  const staticDir = (env.STATIC_DIR ?? '').trim();
  const budgetFile = (env.BUDGET_FILE ?? '').trim();
  const budgetDatabaseUrl = (env.BUDGET_DATABASE_URL ?? '').trim();
  if (budgetFile !== '' && budgetDatabaseUrl !== '') {
    throw new ConfigError('Set BUDGET_FILE or BUDGET_DATABASE_URL, not both');
  }
  return {
    aeroApiKey: value('AEROAPI_KEY'),
    accessCode: value('ACCESS_CODE'),
    monthlyBudgetUsd,
    port,
    staticDir: staticDir === '' ? 'dist' : staticDir,
    ...(budgetFile === '' ? {} : { budgetFile }),
    ...(budgetDatabaseUrl === '' ? {} : { budgetDatabaseUrl }),
  };
}
