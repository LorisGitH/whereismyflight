import { describe, expect, it } from 'vitest';
import { accessCodeMatches } from './accessCode.ts';

describe('accessCodeMatches', () => {
  it('accepts the exact code', () => {
    expect(accessCodeMatches('s3cret-code', 's3cret-code')).toBe(true);
  });

  it.each([
    undefined,
    '',
    's3cret',
    's3cret-code ',
    'S3CRET-CODE',
    's3cret-code-and-more',
  ])('refuses %j', (given) => {
    expect(accessCodeMatches('s3cret-code', given)).toBe(false);
  });
});
