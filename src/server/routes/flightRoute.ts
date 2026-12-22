import type { FlightAnswer } from '../../domain/flight/flightAnswer.ts';
import type { FlightDataProvider } from '../../domain/flight/flightDataProvider.ts';
import type { Leg } from '../../domain/flight/leg.ts';
import { isWithinLookahead } from '../../domain/flight/lookahead.ts';
import { parseTrackedFlight } from '../../domain/flight/trackedFlight.ts';
import type { Instant } from '../../domain/time.ts';
import { ApiError } from '../apiError.ts';
import type { ApiRoute } from '../proxy.ts';
import { ProviderError } from '../providerError.ts';

/**
 * `GET /api/flights/:flightNumber/:date`: a Tracked Flight's Operating Flight and the
 * Aircraft's Legs (FlightAnswer). Errors: 400 `invalidFlight`, 422 `beyondLookahead`,
 * 404 `flightNotFound`, 503 `providerBusy`, 502 `providerUnavailable`, and the Proxy's
 * 429 `budgetReached`.
 */
export function createFlightRoute(options: {
  provider: FlightDataProvider;
  now: () => Instant;
}): ApiRoute {
  const { provider, now } = options;

  return {
    path: '/api/flights/:flightNumber/:date',
    async handle(params): Promise<FlightAnswer> {
      const parsed = parseTrackedFlight({
        flightNumber: params.flightNumber ?? '',
        date: params.date ?? '',
      });
      if (!parsed.ok) {
        throw new ApiError(400, {
          error: 'invalidFlight',
          fields: parsed.errors,
        });
      }
      if (!isWithinLookahead(parsed.value.date, now())) {
        throw new ApiError(422, { error: 'beyondLookahead' });
      }

      const lookup = await apiErrors(
        provider.findOperatingFlight(parsed.value),
      );
      if (!lookup.found) {
        throw lookup.reason === 'notFound'
          ? new ApiError(404, { error: 'flightNotFound' })
          : new ApiError(422, { error: 'beyondLookahead' });
      }

      const { operatingFlight } = lookup;
      const aircraftLegs = operatingFlight.assignment
        ? await apiErrors(
            provider.legsOfAircraft(
              operatingFlight.assignment.registration,
              operatingFlight.leg.departure.scheduled,
            ),
          )
        : [];
      return {
        operatingFlight,
        legs: withLeg(aircraftLegs, operatingFlight.leg),
      };
    },
  };
}

/** The Aircraft's Legs with the Operating Flight's own, freshest copy in place. */
function withLeg(legs: readonly Leg[], own: Leg): Leg[] {
  return [...legs.filter(({ id }) => id !== own.id), own].sort(
    (a, b) => a.departure.scheduled - b.departure.scheduled,
  );
}

async function apiErrors<T>(work: Promise<T>): Promise<T> {
  try {
    return await work;
  } catch (error) {
    if (!(error instanceof ProviderError)) throw error;
    throw error.kind === 'busy'
      ? new ApiError(503, { error: 'providerBusy' })
      : new ApiError(502, { error: 'providerUnavailable' });
  }
}
