import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createRefreshLoop, type RefreshOutcome } from './refreshLoop';

const MINUTE = 60_000;

function setUp(outcomes: RefreshOutcome[] = [], canRefresh = () => true) {
  let visible = true;
  const listeners = new Set<() => void>();
  let calls = 0;
  const loop = createRefreshLoop({
    refresh: () => {
      calls += 1;
      return Promise.resolve(outcomes.shift() ?? 'ok');
    },
    canRefresh,
    visibility: {
      isVisible: () => visible,
      subscribe: (listener) => {
        listeners.add(listener);
        return () => listeners.delete(listener);
      },
    },
  });
  return {
    loop,
    calls: () => calls,
    setVisible: (next: boolean) => {
      visible = next;
      for (const listener of listeners) listener();
    },
    listeners,
  };
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(Date.parse('2026-12-22T10:00:00Z'));
});

afterEach(() => {
  vi.useRealTimers();
});

describe('createRefreshLoop', () => {
  it('refreshes on start, then every 5 minutes while the page is visible', async () => {
    const { loop, calls } = setUp();

    loop.start();
    await vi.advanceTimersByTimeAsync(0);
    expect(calls()).toBe(1);
    await vi.advanceTimersByTimeAsync(5 * MINUTE - 1);
    expect(calls()).toBe(1);
    await vi.advanceTimersByTimeAsync(1);
    expect(calls()).toBe(2);
    await vi.advanceTimersByTimeAsync(10 * MINUTE);
    expect(calls()).toBe(4);
    loop.stop();
  });

  it('waits out the interval when the data is still fresh on start', async () => {
    let calls = 0;
    const loop = createRefreshLoop({
      refresh: () => {
        calls += 1;
        return Promise.resolve('ok');
      },
      canRefresh: () => true,
      visibility: { isVisible: () => true, subscribe: () => () => undefined },
      lastRefreshedAt: Date.now() - 2 * MINUTE,
    });

    loop.start();
    await vi.advanceTimersByTimeAsync(3 * MINUTE - 1);
    expect(calls).toBe(0);
    await vi.advanceTimersByTimeAsync(1);
    expect(calls).toBe(1);
    loop.stop();
  });

  it('pauses while the page is hidden, and catches up when it shows again', async () => {
    const { loop, calls, setVisible } = setUp();
    loop.start();
    await vi.advanceTimersByTimeAsync(0);

    setVisible(false);
    await vi.advanceTimersByTimeAsync(60 * MINUTE);
    expect(calls()).toBe(1);

    setVisible(true);
    await vi.advanceTimersByTimeAsync(0);
    expect(calls()).toBe(2);
    loop.stop();
  });

  it('waits for the rest of the interval when the page shows again early', async () => {
    const { loop, calls, setVisible } = setUp();
    loop.start();
    await vi.advanceTimersByTimeAsync(0);

    setVisible(false);
    await vi.advanceTimersByTimeAsync(2 * MINUTE);
    setVisible(true);
    await vi.advanceTimersByTimeAsync(3 * MINUTE - 1);
    expect(calls()).toBe(1);
    await vi.advanceTimersByTimeAsync(1);
    expect(calls()).toBe(2);
    loop.stop();
  });

  it('refreshes at once on demand, and counts the interval from there', async () => {
    const { loop, calls } = setUp();
    loop.start();
    await vi.advanceTimersByTimeAsync(4 * MINUTE);

    await loop.refreshNow();
    expect(calls()).toBe(2);
    await vi.advanceTimersByTimeAsync(5 * MINUTE - 1);
    expect(calls()).toBe(2);
    await vi.advanceTimersByTimeAsync(1);
    expect(calls()).toBe(3);
    loop.stop();
  });

  it('never runs two refreshes at once', async () => {
    let finish: () => void = () => undefined;
    let calls = 0;
    const loop = createRefreshLoop({
      refresh: () => {
        calls += 1;
        return new Promise((resolve) => {
          finish = () => {
            resolve('ok');
          };
        });
      },
      canRefresh: () => true,
      visibility: { isVisible: () => true, subscribe: () => () => undefined },
    });

    loop.start();
    void loop.refreshNow();
    void loop.refreshNow();
    expect(calls).toBe(1);
    finish();
    await vi.advanceTimersByTimeAsync(0);
    loop.stop();
  });

  it('does not refresh a flight it may not, such as one beyond the Lookahead Window', async () => {
    const { loop, calls } = setUp([], () => false);

    loop.start();
    await vi.advanceTimersByTimeAsync(60 * MINUTE);
    expect(calls()).toBe(0);
    loop.stop();
  });

  it('backs off after failures, and goes back to 5 minutes after a success', async () => {
    const { loop, calls } = setUp(['failed', 'failed', 'ok']);
    loop.start();
    await vi.advanceTimersByTimeAsync(0);
    expect(calls()).toBe(1);

    await vi.advanceTimersByTimeAsync(10 * MINUTE);
    expect(calls()).toBe(2);
    await vi.advanceTimersByTimeAsync(20 * MINUTE - 1);
    expect(calls()).toBe(2);
    await vi.advanceTimersByTimeAsync(1);
    expect(calls()).toBe(3);
    await vi.advanceTimersByTimeAsync(5 * MINUTE);
    expect(calls()).toBe(4);
    loop.stop();
  });

  it('stops after a problem that retrying will not fix, until asked again', async () => {
    const { loop, calls } = setUp(['stop']);
    loop.start();
    await vi.advanceTimersByTimeAsync(60 * MINUTE);
    expect(calls()).toBe(1);

    await loop.refreshNow();
    expect(calls()).toBe(2);
    await vi.advanceTimersByTimeAsync(5 * MINUTE);
    expect(calls()).toBe(3);
    loop.stop();
  });

  it('treats a refresh that throws as a failure', async () => {
    let calls = 0;
    const loop = createRefreshLoop({
      refresh: () => {
        calls += 1;
        return Promise.reject(new Error('storage blocked'));
      },
      canRefresh: () => true,
      visibility: { isVisible: () => true, subscribe: () => () => undefined },
    });

    loop.start();
    await vi.advanceTimersByTimeAsync(10 * MINUTE);
    expect(calls).toBe(2);
    loop.stop();
  });

  it('stops listening and refreshing when stopped', async () => {
    const { loop, calls, listeners } = setUp();
    loop.start();
    await vi.advanceTimersByTimeAsync(0);

    loop.stop();
    await vi.advanceTimersByTimeAsync(60 * MINUTE);
    expect(calls()).toBe(1);
    expect(listeners.size).toBe(0);
  });
});
