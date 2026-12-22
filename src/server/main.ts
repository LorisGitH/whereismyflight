import { createServer } from 'node:http';
import { createFileBudgetStore, createMonthlyBudget } from './budget.ts';
import { ConfigError, readConfig, type Config } from './config.ts';
import { createProxy, type ApiRoute } from './proxy.ts';

function configOrExit(): Config {
  try {
    return readConfig(process.env);
  } catch (error) {
    if (!(error instanceof ConfigError)) throw error;
    console.error(error.message);
    process.exit(1);
  }
}

const config = configOrExit();
const budget = createMonthlyBudget({
  limitUsd: config.monthlyBudgetUsd,
  now: Date.now,
  ...(config.budgetFile
    ? { store: createFileBudgetStore(config.budgetFile) }
    : {}),
});
// The flight (#7) and position (#8) routes call their sources through an Upstream
// (createUpstream) built on this budget.
const routes: ApiRoute[] = [];

const server = createServer(
  createProxy({
    accessCode: config.accessCode,
    staticDir: config.staticDir,
    routes,
    log: (line) => {
      console.log(line);
    },
  }),
);

server.listen(config.port, () => {
  const spent = budget.spentUsd().toFixed(2);
  const limit = config.monthlyBudgetUsd.toFixed(2);
  console.log(
    `Proxy listening on port ${String(config.port)}. Monthly Budget: $${spent} of $${limit} spent, resets on ${budget.resetsOn()}.`,
  );
});

for (const signal of ['SIGTERM', 'SIGINT'] as const) {
  process.once(signal, () => {
    server.close(() => process.exit(0));
  });
}
