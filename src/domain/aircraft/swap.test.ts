import { describe, expect, it } from 'vitest';
import { detectSwap } from './swap.ts';

describe('detectSwap', () => {
  it('reports a Swap when the Registration changes', () => {
    expect(detectSwap('F-HBXA', 'F-HEPB')).toEqual({
      from: 'F-HBXA',
      to: 'F-HEPB',
    });
  });

  it('reports nothing when the Registration stays the same', () => {
    expect(detectSwap('F-HBXA', 'F-HBXA')).toBeUndefined();
  });

  it('ignores case and surrounding spaces', () => {
    expect(detectSwap('f-hbxa', ' F-HBXA ')).toBeUndefined();
  });

  it('reports nothing the first time an Aircraft is assigned', () => {
    expect(detectSwap(undefined, 'F-HBXA')).toBeUndefined();
  });

  it('reports nothing when the flight becomes Unassigned', () => {
    expect(detectSwap('F-HBXA', undefined)).toBeUndefined();
  });
});
