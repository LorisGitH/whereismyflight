import { parseRegistration } from '../../domain/aircraft/aircraft.ts';
import type {
  Position,
  PositionSource,
} from '../../domain/aircraft/position.ts';
import { ApiError } from '../apiError.ts';
import type { ApiRoute } from '../proxy.ts';
import { ProviderError } from '../providerError.ts';

/**
 * `GET /api/positions/:registration`: where the Aircraft is right now. Errors: 400
 * `invalidRegistration`, 503 `providerBusy`, 502 `providerUnavailable`.
 */
export function createPositionRoute(options: {
  source: PositionSource;
}): ApiRoute {
  const { source } = options;

  return {
    path: '/api/positions/:registration',
    async handle(params): Promise<Position> {
      const registration = parseRegistration(params.registration ?? '');
      if (!registration) {
        throw new ApiError(400, { error: 'invalidRegistration' });
      }
      try {
        return await source.positionOf(registration);
      } catch (error) {
        if (!(error instanceof ProviderError)) throw error;
        throw error.kind === 'busy'
          ? new ApiError(503, { error: 'providerBusy' })
          : new ApiError(502, { error: 'providerUnavailable' });
      }
    },
  };
}
