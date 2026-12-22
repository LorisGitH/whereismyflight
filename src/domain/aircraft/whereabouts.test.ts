import { describe, expect, it } from 'vitest';
import { AIRPORTS, leg, utc } from '../flight/legFixtures.ts';
import { buildRotation, type Rotation } from '../flight/rotation.ts';
import type { Leg, LegStatus } from '../flight/leg.ts';
import type { Position } from './position.ts';
import { whereabouts } from './whereabouts.ts';

const AIRBORNE: Position = {
  kind: 'airborne',
  seenAt: utc('2026-12-22T13:20'),
  latitude: 46,
  longitude: 3,
  altitudeFeet: 35000,
  groundSpeedKnots: 450,
};
const ON_GROUND: Position = {
  kind: 'onGround',
  seenAt: utc('2026-12-22T14:10'),
  latitude: 43.66,
  longitude: 7.21,
};
const NOT_SEEN: Position = { kind: 'notSeen' };

/** Paris → Lisbon → Nice, then the Tracked Flight Nice → Paris. */
function day(
  inbound: LegStatus,
  actualArrival?: string,
): { rotation: Rotation; legs: Leg[] } {
  const legs = [
    leg({
      id: '1',
      from: 'CDG',
      to: 'LIS',
      departs: '2026-12-22T07:00',
      arrives: '2026-12-22T09:30',
      status: 'landed',
      actualArrival: '2026-12-22T09:35',
    }),
    leg({
      id: 'inbound',
      from: 'LIS',
      to: 'NCE',
      departs: '2026-12-22T10:30',
      arrives: '2026-12-22T13:00',
      status: inbound,
      ...(actualArrival ? { actualArrival } : {}),
    }),
    leg({
      id: 'tracked',
      from: 'NCE',
      to: 'CDG',
      departs: '2026-12-22T14:00',
      arrives: '2026-12-22T15:30',
    }),
  ];
  const result = buildRotation(legs, 'tracked');
  if (!result.ok) throw new Error(result.error);
  return { rotation: result.rotation, legs };
}

describe('whereabouts', () => {
  it('places an airborne Aircraft on the Leg the airline says it is flying', () => {
    const { rotation, legs } = day('departed');

    expect(whereabouts(AIRBORNE, rotation)).toEqual({
      kind: 'airborne',
      leg: legs[1],
    });
  });

  it('places an Aircraft on the ground between Legs where it last landed', () => {
    const { rotation } = day('landed', '2026-12-22T13:12');

    expect(whereabouts(ON_GROUND, rotation)).toEqual({
      kind: 'onGround',
      airport: AIRPORTS.NCE,
      since: utc('2026-12-22T13:12'),
    });
  });

  it('places an Aircraft taxiing out at the origin of the Leg it has left on', () => {
    const { rotation } = day('departed');

    expect(whereabouts(ON_GROUND, rotation)).toEqual({
      kind: 'onGround',
      airport: AIRPORTS.LIS,
      since: utc('2026-12-22T09:35'),
    });
  });

  it('places an Aircraft that has not flown yet at its first origin', () => {
    const { rotation } = day('scheduled');
    const beforeTheDay: Rotation = {
      ...rotation,
      legs: rotation.legs.map((l) => ({ ...l, status: 'scheduled' })),
    };

    expect(whereabouts(ON_GROUND, beforeTheDay)).toEqual({
      kind: 'onGround',
      airport: AIRPORTS.CDG,
    });
  });

  it('says where the airline expects an Aircraft that is not seen', () => {
    const flying = day('departed');
    expect(whereabouts(NOT_SEEN, flying.rotation)).toEqual({
      kind: 'notSeen',
      flyingLeg: flying.legs[1],
      lastLanded: { airport: AIRPORTS.LIS, at: utc('2026-12-22T09:35') },
    });

    const landed = day('landed', '2026-12-22T13:12');
    expect(whereabouts(NOT_SEEN, landed.rotation)).toEqual({
      kind: 'notSeen',
      lastLanded: { airport: AIRPORTS.NCE, at: utc('2026-12-22T13:12') },
    });
  });
});
