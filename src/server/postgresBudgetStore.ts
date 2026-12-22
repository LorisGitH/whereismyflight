import pg from 'pg';
import type { BudgetStore } from './budget.ts';

/**
 * One row per UTC month. `numeric` adds decimal costs exactly; answers are cast to float8,
 * which node-postgres returns as a JS number.
 */
const CREATE_TABLE = `CREATE TABLE IF NOT EXISTS monthly_budget (
  month text PRIMARY KEY,
  spent_usd numeric NOT NULL
)`;
const LOAD =
  'SELECT spent_usd::float8 AS spent_usd FROM monthly_budget WHERE month = $1';
/** One statement, so two Proxies adding at once (a rolling update) both count. */
const ADD = `INSERT INTO monthly_budget (month, spent_usd) VALUES ($1, $2)
  ON CONFLICT (month) DO UPDATE SET spent_usd = monthly_budget.spent_usd + EXCLUDED.spent_usd
  RETURNING spent_usd::float8 AS spent_usd`;

interface SpentRow {
  spent_usd: number;
}

/**
 * Keeps the month's spending on traquenard's Shared Postgres (ADR 0010). The table is created
 * on first use: the Proxy's role owns its database, and since Postgres 15 the `public` schema
 * belongs to the database owner. Postgres may restart at any time; a failed call rejects with
 * the driver's error and the MonthlyBudget asks again.
 */
export function createPostgresBudgetStore(
  url: string,
): BudgetStore & { close(): Promise<void> } {
  const pool = new pg.Pool({
    connectionString: url,
    max: 2,
    connectionTimeoutMillis: 5_000,
  });
  pool.on('error', () => {
    // An idle connection that broke (Postgres restarting) is reported here; without a
    // listener the error would crash the Proxy. The pool drops it, the next query reconnects.
  });

  let table: Promise<unknown> | undefined;
  const spent = async (text: string, values: unknown[]) => {
    table ??= pool.query(CREATE_TABLE).catch((error: unknown) => {
      table = undefined;
      throw error;
    });
    await table;
    const { rows } = await pool.query<SpentRow>(text, values);
    return rows[0]?.spent_usd ?? 0;
  };

  return {
    load: (month) => spent(LOAD, [month]),
    add: (month, costUsd) => spent(ADD, [month, costUsd]),
    close: () => pool.end(),
  };
}
