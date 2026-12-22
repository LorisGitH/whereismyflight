import { describe, expect, it } from 'vitest';
import { leg } from './legFixtures.ts';
import { buildRotation, type Rotation } from './rotation.ts';
import type { Leg } from './leg.ts';

function rotationOf(legs: Leg[], trackedLegId: string): Rotation {
  const result = buildRotation(legs, trackedLegId);
  if (!result.ok) throw new Error(`no Rotation: ${result.error}`);
  return result.rotation;
}

const ids = (rotation: Rotation) => rotation.legs.map(({ id }) => id);

// A short-haul day: the Aircraft sleeps in Paris and flies four Legs.
const DAY = [
  leg({
    id: '1',
    from: 'CDG',
    to: 'LIS',
    departs: '2026-12-22T06:00',
    arrives: '2026-12-22T08:30',
    status: 'landed',
  }),
  leg({
    id: '2',
    from: 'LIS',
    to: 'CDG',
    departs: '2026-12-22T09:10',
    arrives: '2026-12-22T11:40',
    status: 'landed',
  }),
  leg({
    id: '3',
    from: 'CDG',
    to: 'NCE',
    departs: '2026-12-22T12:20',
    arrives: '2026-12-22T13:50',
    status: 'departed',
  }),
  leg({
    id: '4',
    from: 'NCE',
    to: 'CDG',
    departs: '2026-12-22T14:30',
    arrives: '2026-12-22T16:00',
  }),
];
// The evening before, ending with the Overnight Stop in Paris.
const EVENING_BEFORE = [
  leg({
    id: '0a',
    from: 'CDG',
    to: 'MAD',
    departs: '2026-12-21T16:00',
    arrives: '2026-12-21T18:00',
    status: 'landed',
  }),
  leg({
    id: '0b',
    from: 'MAD',
    to: 'CDG',
    departs: '2026-12-21T18:45',
    arrives: '2026-12-21T20:45',
    status: 'landed',
  }),
];

describe('buildRotation', () => {
  it('chains the Legs since the Overnight Stop up to the Tracked Flight', () => {
    const rotation = rotationOf([...EVENING_BEFORE, ...DAY], '4');

    expect(ids(rotation)).toEqual(['1', '2', '3', '4']);
    expect(rotation.trackedLeg.id).toBe('4');
    expect(rotation.inboundLeg?.id).toBe('3');
  });

  it('measures each Turnaround at the airport where it happens', () => {
    const rotation = rotationOf(DAY, '4');

    expect(rotation.turnarounds).toEqual([
      { airport: DAY[0]?.destination, minutes: 40 },
      { airport: DAY[1]?.destination, minutes: 40 },
      { airport: DAY[2]?.destination, minutes: 40 },
    ]);
  });

  it('stops at the Tracked Flight, leaving later Legs out', () => {
    expect(ids(rotationOf(DAY, '2'))).toEqual(['1', '2']);
  });

  it('accepts the Legs in any order', () => {
    expect(ids(rotationOf([...DAY].reverse(), '4'))).toEqual([
      '1',
      '2',
      '3',
      '4',
    ]);
  });

  it('measures ground time with actual, then estimated, then scheduled times', () => {
    const legs = [
      leg({
        id: '1',
        from: 'CDG',
        to: 'LIS',
        departs: '2026-12-22T06:00',
        arrives: '2026-12-22T08:30',
        actualArrival: '2026-12-22T08:50',
        estimatedArrival: '2026-12-22T08:40',
      }),
      leg({
        id: '2',
        from: 'LIS',
        to: 'CDG',
        departs: '2026-12-22T09:10',
        arrives: '2026-12-22T11:40',
        estimatedDeparture: '2026-12-22T09:30',
      }),
      leg({
        id: '3',
        from: 'CDG',
        to: 'NCE',
        departs: '2026-12-22T12:20',
        arrives: '2026-12-22T13:50',
        estimatedArrival: '2026-12-22T14:45',
      }),
      leg({
        id: '4',
        from: 'NCE',
        to: 'CDG',
        departs: '2026-12-22T14:30',
        arrives: '2026-12-22T16:00',
      }),
    ];

    expect(
      rotationOf(legs, '4').turnarounds.map(({ minutes }) => minutes),
    ).toEqual([
      40, // actual arrival 08:50 → estimated departure 09:30
      40, // scheduled arrival 11:40 → scheduled departure 12:20
      -15, // the inbound Aircraft is due after the scheduled departure
    ]);
  });

  it('follows a red-eye across midnight', () => {
    const legs = [
      leg({
        id: 'r1',
        from: 'CDG',
        to: 'JFK',
        departs: '2026-12-21T09:00',
        arrives: '2026-12-21T17:00',
        status: 'landed',
      }),
      leg({
        id: 'r2',
        from: 'JFK',
        to: 'CDG',
        departs: '2026-12-21T23:30',
        arrives: '2026-12-22T06:50',
        status: 'landed',
      }),
      leg({
        id: 'r3',
        from: 'CDG',
        to: 'LIS',
        departs: '2026-12-22T08:20',
        arrives: '2026-12-22T10:50',
      }),
    ];

    const rotation = rotationOf(legs, 'r3');
    expect(ids(rotation)).toEqual(['r2', 'r3']);
    expect(rotation.turnarounds[0]?.minutes).toBe(90);
  });

  it('treats a gap of exactly 6 h as a Turnaround, and a longer one as an Overnight Stop', () => {
    const legs = (gapEnds: string) => [
      leg({
        id: '1',
        from: 'CDG',
        to: 'LIS',
        departs: '2026-12-22T06:00',
        arrives: '2026-12-22T08:00',
      }),
      leg({
        id: '2',
        from: 'LIS',
        to: 'CDG',
        departs: gapEnds,
        arrives: '2026-12-22T17:00',
      }),
    ];

    expect(ids(rotationOf(legs('2026-12-22T14:00'), '2'))).toEqual(['1', '2']);
    expect(ids(rotationOf(legs('2026-12-22T14:01'), '2'))).toEqual(['2']);
  });

  it('leaves cancelled Legs out of the chain', () => {
    const legs = [
      leg({
        id: '1',
        from: 'CDG',
        to: 'NCE',
        departs: '2026-12-22T09:00',
        arrives: '2026-12-22T10:30',
        status: 'landed',
      }),
      leg({
        id: 'x',
        from: 'NCE',
        to: 'MAD',
        departs: '2026-12-22T11:00',
        arrives: '2026-12-22T13:00',
        status: 'cancelled',
      }),
      leg({
        id: '2',
        from: 'NCE',
        to: 'CDG',
        departs: '2026-12-22T11:30',
        arrives: '2026-12-22T13:00',
      }),
    ];

    const rotation = rotationOf(legs, '2');
    expect(ids(rotation)).toEqual(['1', '2']);
    expect(rotation.inboundLeg?.id).toBe('1');
  });

  it('has no Inbound Leg when the Tracked Flight is the first Leg after the Overnight Stop', () => {
    const rotation = rotationOf([...EVENING_BEFORE, ...DAY], '1');

    expect(ids(rotation)).toEqual(['1']);
    expect(rotation.inboundLeg).toBeUndefined();
    expect(rotation.turnarounds).toEqual([]);
  });

  it('stops where the Aircraft did not land at the next origin', () => {
    const legs = [
      leg({
        id: '1',
        from: 'CDG',
        to: 'MAD',
        departs: '2026-12-22T06:00',
        arrives: '2026-12-22T08:00',
        status: 'diverted',
      }),
      leg({
        id: '2',
        from: 'LIS',
        to: 'CDG',
        departs: '2026-12-22T09:00',
        arrives: '2026-12-22T11:30',
      }),
    ];

    expect(ids(rotationOf(legs, '2'))).toEqual(['2']);
  });

  it('keeps a cancelled Tracked Flight so its status can be shown', () => {
    const legs = [
      ...DAY.slice(0, 3),
      leg({
        id: '4',
        from: 'NCE',
        to: 'CDG',
        departs: '2026-12-22T14:30',
        arrives: '2026-12-22T16:00',
        status: 'cancelled',
      }),
    ];

    const rotation = rotationOf(legs, '4');
    expect(rotation.trackedLeg.status).toBe('cancelled');
    expect(ids(rotation)).toEqual(['1', '2', '3', '4']);
  });

  it('reports a Tracked Flight missing from the Legs', () => {
    expect(buildRotation(DAY, 'nope')).toEqual({
      ok: false,
      error: 'trackedLegNotFound',
    });
  });
});
