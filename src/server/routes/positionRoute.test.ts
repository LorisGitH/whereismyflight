import { describe, expect, it } from 'vitest';
import type {
  Position,
  PositionSource,
} from '../../domain/aircraft/position.ts';
import { ApiError } from '../apiError.ts';
import { ProviderError } from '../providerError.ts';
import { createPositionRoute } from './positionRoute.ts';

function routeAnswering(answer: Position | ProviderError) {
  const asked: string[] = [];
  const source: PositionSource = {
    positionOf(registration) {
      asked.push(registration);
      return answer instanceof ProviderError
        ? Promise.reject(answer)
        : Promise.resolve(answer);
    },
  };
  const route = createPositionRoute({ source });
  return {
    route,
    asked,
    get: (registration: string) => route.handle({ registration }),
  };
}

describe('GET /api/positions/:registration', () => {
  it('answers the Aircraft’s Position', async () => {
    const { route, get, asked } = routeAnswering({ kind: 'notSeen' });

    expect(route.path).toBe('/api/positions/:registration');
    await expect(get('f-htya')).resolves.toEqual({ kind: 'notSeen' });
    expect(asked).toEqual(['F-HTYA']);
  });

  it.each(['', 'F HTYA', 'F-HTYA!', '../x', 'ABCDEFGHIJKL'])(
    'refuses %j as a Registration without asking adsb.lol',
    async (registration) => {
      const { get, asked } = routeAnswering({ kind: 'notSeen' });

      await expect(get(registration)).rejects.toEqual(
        new ApiError(400, { error: 'invalidRegistration' }),
      );
      expect(asked).toEqual([]);
    },
  );

  it.each([
    ['busy', 503, 'providerBusy'],
    ['unavailable', 502, 'providerUnavailable'],
  ] as const)('turns a %s source into %i %s', async (kind, status, error) => {
    const { get } = routeAnswering(new ProviderError(kind));

    await expect(get('F-HTYA')).rejects.toEqual(
      new ApiError(status, { error }),
    );
  });
});
