import { describe, expect, it } from 'vitest';
import { createMonthlyBudget } from './budget.ts';
import { ProviderError } from './providerError.ts';
import { BudgetReachedError, createUpstream } from './upstream.ts';

const START = Date.parse('2026-12-22T10:00Z');

function setUp(limitUsd = 1) {
  let now = START;
  const budget = createMonthlyBudget({ limitUsd, now: () => now });
  const upstream = createUpstream({ budget, now: () => now });
  let calls = 0;
  const fetchFlight = () => {
    calls += 1;
    return Promise.resolve({ flight: 'AF1234', call: calls });
  };
  return {
    budget,
    upstream,
    fetchFlight,
    calls: () => calls,
    advance: (ms: number) => {
      now += ms;
    },
  };
}

const REQUEST = {
  key: 'flight:AF1234:2026-12-22',
  cost: 0.01,
  ttlMs: 180_000,
};

describe('createUpstream', () => {
  it('serves a repeated request from the cache without a new call', async () => {
    const { upstream, fetchFlight, calls, budget } = setUp();

    await upstream.call(REQUEST, fetchFlight);
    const second = await upstream.call(REQUEST, fetchFlight);

    expect(calls()).toBe(1);
    expect(second.call).toBe(1);
    expect(budget.spentUsd()).toBeCloseTo(0.01);
  });

  it('calls again once the answer is older than its TTL', async () => {
    const { upstream, fetchFlight, calls, advance } = setUp();

    await upstream.call(REQUEST, fetchFlight);
    advance(180_001);
    await upstream.call(REQUEST, fetchFlight);

    expect(calls()).toBe(2);
  });

  it('shares one call between simultaneous identical requests', async () => {
    const { upstream, fetchFlight, calls } = setUp();

    await Promise.all([
      upstream.call(REQUEST, fetchFlight),
      upstream.call(REQUEST, fetchFlight),
    ]);

    expect(calls()).toBe(1);
  });

  it('refuses a call the Monthly Budget cannot afford, without making it', async () => {
    const { upstream, fetchFlight, calls } = setUp(0.015);
    await upstream.call(REQUEST, fetchFlight);

    await expect(
      upstream.call(
        { ...REQUEST, key: 'flight:KL2005:2026-12-22' },
        fetchFlight,
      ),
    ).rejects.toEqual(new BudgetReachedError('2027-01-01'));
    expect(calls()).toBe(1);
  });

  it('still serves cached answers once the budget is reached', async () => {
    const { upstream, fetchFlight } = setUp(0.01);
    await upstream.call(REQUEST, fetchFlight);

    await expect(upstream.call(REQUEST, fetchFlight)).resolves.toMatchObject({
      call: 1,
    });
  });

  it('refuses calls as busy while the spending so far is unknown', async () => {
    const budget = createMonthlyBudget({
      limitUsd: 1,
      now: () => START,
      // A store that never answers: the month's spending stays unknown.
      store: {
        load: () => new Promise<number>(() => undefined),
        add: () => new Promise<number>(() => undefined),
      },
    });
    const upstream = createUpstream({ budget, now: () => START });
    let calls = 0;

    await expect(
      upstream.call(REQUEST, () => {
        calls += 1;
        return Promise.resolve('answer');
      }),
    ).rejects.toEqual(new ProviderError('busy'));
    expect(calls).toBe(0);
  });

  it('neither caches nor charges a failed call', async () => {
    const { upstream, budget } = setUp();
    const failing = () => Promise.reject(new Error('upstream down'));

    await expect(upstream.call(REQUEST, failing)).rejects.toThrow(
      'upstream down',
    );
    await expect(
      upstream.call(REQUEST, () => Promise.resolve('ok')),
    ).resolves.toBe('ok');
    expect(budget.spentUsd()).toBeCloseTo(0.01);
  });
});
