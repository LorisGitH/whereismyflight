import type { TFunction } from 'i18next';
import type { Whereabouts } from '../../domain/aircraft/whereabouts';
import { bestTime } from '../../domain/flight/leg';
import { formatLocalTime } from '../time';

/**
 * The status line for where the Aircraft is, e.g. "In the air from Lisbon, lands 14:05".
 * Each time is the local time of the airport it refers to.
 */
export function describeWhereabouts(
  whereabouts: Whereabouts,
  t: TFunction,
): string {
  switch (whereabouts.kind) {
    case 'airborne': {
      const { leg } = whereabouts;
      if (!leg) return t('whereabouts.airborne');
      return t('whereabouts.airborneFrom', {
        city: leg.origin.city,
        time: formatLocalTime(bestTime(leg.arrival), leg.destination.timeZone),
      });
    }
    case 'onGround': {
      const { airport, since } = whereabouts;
      if (!airport) return t('whereabouts.onGround');
      if (since === undefined) {
        return t('whereabouts.onGroundAt', { city: airport.city });
      }
      return t('whereabouts.onGroundSince', {
        city: airport.city,
        time: formatLocalTime(since, airport.timeZone),
      });
    }
    case 'notSeen': {
      const { flyingLeg, lastLanded } = whereabouts;
      if (flyingLeg) {
        return t('whereabouts.notSeenFlying', {
          city: flyingLeg.destination.city,
          time: formatLocalTime(
            bestTime(flyingLeg.arrival),
            flyingLeg.destination.timeZone,
          ),
        });
      }
      if (lastLanded) {
        return t('whereabouts.notSeenLanded', {
          city: lastLanded.airport.city,
          time: formatLocalTime(lastLanded.at, lastLanded.airport.timeZone),
        });
      }
      return t('whereabouts.notSeen');
    }
  }
}
