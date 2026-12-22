import pg from 'pg';
import type { BudgetStore } from './budget.ts';

/**
 * One row per UTC month. `numeric` adds decimal costs exactly
 * (https://www.postgresql.org/docs/18/datatype-numeric.html#DATATYPE-NUMERIC-DECIMAL); answers
 * are cast to float8, which node-postgres returns as a JS number where it returns numeric as a
 * string (https://node-postgres.com/features/types; observed 2026-12-22 with pg 8.23.1 against
 * Postgres 18.6 in postgresBudgetStore.test.ts).
 */
const CREATE_TABLE = `CREATE TABLE IF NOT EXISTS monthly_budget (
  month text PRIMARY KEY,
  spent_usd numeric NOT NULL
)`;
const LOAD =
  'SELECT spent_usd::float8 AS spent_usd FROM monthly_budget WHERE month = $1';
/**
 * One statement, so two Proxies adding at once (a rolling update) both count: ON CONFLICT DO
 * UPDATE "guarantees an atomic INSERT or UPDATE outcome"
 * (https://www.postgresql.org/docs/18/sql-insert.html#SQL-ON-CONFLICT). A retry after a commit
 * whose answer was lost counts twice, which errs on the safe side.
 */
const ADD = `INSERT INTO monthly_budget (month, spent_usd) VALUES ($1, $2)
  ON CONFLICT (month) DO UPDATE SET spent_usd = monthly_budget.spent_usd + EXCLUDED.spent_usd
  RETURNING spent_usd::float8 AS spent_usd`;

interface SpentRow {
  spent_usd: number;
}

/**
 * Keeps the month's spending on traquenard's Shared Postgres (ADR 0010). The table is created
 * on first use: the Proxy's role owns its database, and since Postgres 15 the `public` schema
 * belongs to the database owner
 * (https://www.postgresql.org/docs/18/ddl-schemas.html#DDL-SCHEMAS-PUBLIC). traquenard's Tenant
 * guide warns that Postgres may restart at any time ("A database"): a failed call rejects with
 * the driver's error, and the MonthlyBudget asks again.
 *
 * Every call gives up after `timeoutMs` (`connectionTimeoutMillis`, `query_timeout`) and TCP
 * keep-alive is on (https://node-postgres.com/apis/client#new-client), so a connection that
 * dies without a word rejects instead of hanging, which would keep lookups refused.
 */
export function createPostgresBudgetStore(
  url: string,
  { timeoutMs = 5_000 }: { timeoutMs?: number } = {},
): BudgetStore & { close(): Promise<void> } {
  const pool = new pg.Pool({
    connectionString: url,
    // One Proxy makes a call at a time, rarely two.
    max: 2,
    connectionTimeoutMillis: timeoutMs,
    query_timeout: timeoutMs,
    keepAlive: true,
  });
  pool.on('error', () => {
    // An idle connection that broke (Postgres restarting) is reported here; without a listener
    // the error would crash the Proxy (https://node-postgres.com/apis/pool#error; observed
    // 2026-12-22: exit on 57P01 after `pg_ctl restart`). The pool drops it, the next query reconnects.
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
