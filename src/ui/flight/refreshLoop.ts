import { refreshDelay } from '../../domain/flight/refreshPolicy';

/** `stop`: a problem retrying won't fix; the loop waits for a manual refresh. */
export type RefreshOutcome = 'ok' | 'failed' | 'stop';

export interface PageVisibility {
  isVisible(): boolean;
  /** Calls `listener` on every visibility change; returns the unsubscribe. */
  subscribe(listener: () => void): () => void;
}

export interface RefreshLoop {
  start(): void;
  /** Refreshes now (also after a stop) and counts the next interval from here. */
  refreshNow(): Promise<void>;
  stop(): void;
}

/**
 * Refreshes on start (unless the data is still fresh), then every few minutes while the
 * page is visible (ADR 0006): paused when hidden, caught up on return, slower after
 * failures (refreshDelay), never two at once.
 */
export function createRefreshLoop(options: {
  refresh: () => Promise<RefreshOutcome>;
  /** Asked before each refresh: false for a flight beyond the Lookahead Window or gone. */
  canRefresh: () => boolean;
  visibility: PageVisibility;
  /** When the data shown was fetched: start() waits out the rest of the interval. */
  lastRefreshedAt?: number | undefined;
  /** The app's clock; `Date.now` by default. */
  now?: () => number;
}): RefreshLoop {
  const { refresh, canRefresh, visibility, now = Date.now } = options;
  let active = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let running: Promise<void> | undefined;
  let failures = 0;
  let stopped = false;
  let lastAttemptAt = options.lastRefreshedAt ?? Number.NEGATIVE_INFINITY;
  let unsubscribe: (() => void) | undefined;

  const clearTimer = () => {
    clearTimeout(timer);
    timer = undefined;
  };

  const remaining = () =>
    Math.max(0, refreshDelay(failures) - (now() - lastAttemptAt));

  const schedule = () => {
    clearTimer();
    if (!active || stopped || !visibility.isVisible() || !canRefresh()) return;
    timer = setTimeout(() => void run(), remaining());
  };

  const run = (): Promise<void> => {
    if (running) return running;
    if (!canRefresh()) {
      clearTimer();
      return Promise.resolve();
    }
    clearTimer();
    lastAttemptAt = now();
    running = refresh()
      .catch((): RefreshOutcome => 'failed')
      .then((outcome) => {
        failures = outcome === 'ok' ? 0 : failures + 1;
        stopped = outcome === 'stop';
      })
      .finally(() => {
        running = undefined;
        schedule();
      });
    return running;
  };

  const onVisibilityChange = () => {
    if (!visibility.isVisible()) {
      clearTimer();
      return;
    }
    if (remaining() === 0 && !stopped) void run();
    else schedule();
  };

  return {
    start() {
      if (active) return;
      active = true;
      unsubscribe = visibility.subscribe(onVisibilityChange);
      if (remaining() === 0) void run();
      else schedule();
    },
    refreshNow() {
      stopped = false;
      return run();
    },
    stop() {
      active = false;
      clearTimer();
      unsubscribe?.();
      unsubscribe = undefined;
    },
  };
}

/** The browser's page visibility. */
export const documentVisibility: PageVisibility = {
  isVisible: () => document.visibilityState === 'visible',
  subscribe(listener) {
    document.addEventListener('visibilitychange', listener);
    return () => {
      document.removeEventListener('visibilitychange', listener);
    };
  },
};
