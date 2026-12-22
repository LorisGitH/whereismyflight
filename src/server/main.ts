import { createServer } from 'node:http';
import { createAeroApiClient } from './aeroapi/aeroApiClient.ts';
import { createAeroApiFlightDataProvider } from './aeroapi/aeroApiFlightDataProvider.ts';
import { createAdsbLolPositionSource } from './adsblol/adsbLolPositionSource.ts';
import {
  createDailyLimit,
  createFileBudgetStore,
  createMonthlyBudget,
} from './budget.ts';
import { ConfigError, readConfig, type Config } from './config.ts';
import { createProxy, type ApiRoute } from './proxy.ts';
import { createFlightRoute } from './routes/flightRoute.ts';
import { createPositionRoute } from './routes/positionRoute.ts';
import { createUpstream } from './upstream.ts';

/** Below adsb.lol's 500 a day per IP, leaving room for a restart's lost count. */
const ADSB_LOL_DAILY_CALLS = 400;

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
const now = Date.now;
const budget = createMonthlyBudget({
  limitUsd: config.monthlyBudgetUsd,
  now,
  ...(config.budgetFile
    ? { store: createFileBudgetStore(config.budgetFile) }
    : {}),
});
const flightDataProvider = createAeroApiFlightDataProvider({
  client: createAeroApiClient({ apiKey: config.aeroApiKey }),
  upstream: createUpstream({ budget, now }),
  now,
});
// adsb.lol is free, but allows 500 requests a day per IP without a key.
const positionSource = createAdsbLolPositionSource({
  upstream: createUpstream({
    budget: createDailyLimit({ maxCalls: ADSB_LOL_DAILY_CALLS, now }),
    now,
  }),
});
const routes: ApiRoute[] = [
  createFlightRoute({ provider: flightDataProvider, now }),
  createPositionRoute({ source: positionSource }),
];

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
