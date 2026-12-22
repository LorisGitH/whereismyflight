import type { MonthlyBudgetStatus } from '../../domain/proxyApi.ts';
import { ApiError } from '../apiError.ts';
import type { MonthlyBudget } from '../budget.ts';
import type { ApiRoute } from '../proxy.ts';

/**
 * `GET /api/budget`: what the Proxy has spent on the Flight Data Provider this month, as it
 * counts it (ADR 0004). Errors: 503 `budgetUnknown` until the store has answered.
 */
export function createBudgetRoute(options: {
  budget: Pick<MonthlyBudget, 'known' | 'spentUsd' | 'resetsOn'>;
  limitUsd: number;
}): ApiRoute {
  const { budget, limitUsd } = options;

  return {
    path: '/api/budget',
    handle(): Promise<MonthlyBudgetStatus> {
      if (!budget.known()) {
        return Promise.reject(new ApiError(503, { error: 'budgetUnknown' }));
      }
      return Promise.resolve({
        spentUsd: budget.spentUsd(),
        limitUsd,
        resetsOn: budget.resetsOn(),
      });
    },
  };
}
