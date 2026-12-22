import { createHash, timingSafeEqual } from 'node:crypto';

const digest = (value: string) => createHash('sha256').update(value).digest();

/**
 * Compares in constant time. Hashing both sides first gives equal-length buffers, so
 * neither the content nor the length of the Access Code leaks through timing.
 */
export function accessCodeMatches(
  expected: string,
  given: string | undefined,
): boolean {
  if (given === undefined) return false;
  return timingSafeEqual(digest(expected), digest(given));
}
