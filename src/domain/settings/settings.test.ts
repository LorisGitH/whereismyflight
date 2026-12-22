import { describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS } from './settings.ts';

describe('DEFAULT_SETTINGS', () => {
  it('opens on the Predicted view in Airport Time, without an Access Code', () => {
    expect(DEFAULT_SETTINGS).toEqual({
      timeView: 'predicted',
      clock: 'airport',
    });
  });
});
