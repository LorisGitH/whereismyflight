import type { TFunction } from 'i18next';
import type { Whereabouts } from '../../domain/aircraft/whereabouts';
import { bestTime } from '../../domain/flight/leg';
import type { TimeFormatter } from '../timeFormat';

/**
 * The status line for where the Aircraft is, e.g. "In the air from Lisbon, lands 14:05".
 * Times follow the chosen Clock.
 */
export function describeWhereabouts(
  whereabouts: Whereabouts,
  t: TFunction,
  time: TimeFormatter,
): string {
  switch (whereabouts.kind) {
    case 'airborne': {
      const { leg } = whereabouts;
      if (!leg) return t('whereabouts.airborne');
      return t('whereabouts.airborneFrom', {
        city: leg.origin.city,
        time: time.at(bestTime(leg.arrival), leg.destination),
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
        time: time.at(since, airport),
      });
    }
    case 'notSeen': {
      const { flyingLeg, lastLanded } = whereabouts;
      if (flyingLeg) {
        return t('whereabouts.notSeenFlying', {
          city: flyingLeg.destination.city,
          time: time.at(bestTime(flyingLeg.arrival), flyingLeg.destination),
        });
      }
      if (lastLanded) {
        return t('whereabouts.notSeenLanded', {
          city: lastLanded.airport.city,
          time: time.at(lastLanded.at, lastLanded.airport),
        });
      }
      return t('whereabouts.notSeen');
    }
  }
}
