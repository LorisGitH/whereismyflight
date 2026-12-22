import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const MAIN = fileURLToPath(new URL('./main.ts', import.meta.url));

describe('starting the Proxy', () => {
  it('refuses to start without its configuration, naming what is missing', () => {
    const run = spawnSync(process.execPath, [MAIN], {
      env: { ACCESS_CODE: 'do-not-print-me' },
      encoding: 'utf8',
      timeout: 10_000,
    });

    expect(run.status).toBe(1);
    expect(run.stderr).toContain(
      'Missing environment variables: AEROAPI_KEY, MONTHLY_BUDGET_USD, PORT',
    );
    expect(run.stderr).not.toContain('do-not-print-me');
  });
});
