import { describe, expect, it } from 'vitest';
import { ApiError } from '../apiError.ts';
import { createBudgetRoute } from './budgetRoute.ts';

function routeWith(budget: { known: boolean; spentUsd: number }) {
  return createBudgetRoute({
    budget: {
      known: () => budget.known,
      spentUsd: () => budget.spentUsd,
      resetsOn: () => '2027-01-01',
    },
    limitUsd: 4.5,
  });
}

describe('GET /api/budget', () => {
  it('answers what the Proxy spent this month, its limit and when it resets', async () => {
    const route = routeWith({ known: true, spentUsd: 0.43 });

    expect(route.path).toBe('/api/budget');
    await expect(route.handle({})).resolves.toEqual({
      spentUsd: 0.43,
      limitUsd: 4.5,
      resetsOn: '2027-01-01',
    });
  });

  it('refuses to guess while the spending is not read from the store yet', async () => {
    await expect(
      routeWith({ known: false, spentUsd: 0 }).handle({}),
    ).rejects.toEqual(new ApiError(503, { error: 'budgetUnknown' }));
  });
});
