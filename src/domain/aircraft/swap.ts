import type { Registration } from './aircraft.ts';

/** The airline replaced the Aircraft of an Operating Flight. */
export interface Swap {
  from: Registration;
  to: Registration;
}

/**
 * Compares the Registration last seen for a Tracked Flight with the current one. A first
 * Assignment, or a flight becoming Unassigned again, is not a Swap.
 */
export function detectSwap(
  lastSeen: Registration | undefined,
  current: Registration | undefined,
): Swap | undefined {
  if (lastSeen === undefined || current === undefined) return undefined;
  const from = lastSeen.trim().toUpperCase();
  const to = current.trim().toUpperCase();
  return from === to ? undefined : { from, to };
}
