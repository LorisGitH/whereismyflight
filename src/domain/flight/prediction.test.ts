import { describe, expect, it } from 'vitest';
import { leg, utc } from './legFixtures.ts';
import { predictDeparture, type Prediction } from './prediction.ts';
import { buildRotation, type Rotation } from './rotation.ts';
import type { Leg, LegStatus } from './leg.ts';

function rotationOf(legs: Leg[]): Rotation {
  const result = buildRotation(legs, 'tracked');
  if (!result.ok) throw new Error(result.error);
  return result.rotation;
}

function predicted(
  prediction: ReturnType<typeof predictDeparture>,
): Prediction {
  if (prediction.kind !== 'predicted') {
    throw new Error(`no prediction: ${prediction.reason}`);
  }
  return prediction;
}

const inbound = (times: {
  estimatedArrival?: string;
  actualArrival?: string;
  status?: LegStatus;
}) =>
  leg({
    id: 'inbound',
    from: 'LIS',
    to: 'CDG',
    departs: '2026-12-22T11:30',
    arrives: '2026-12-22T13:50',
    ...times,
  });

const tracked = (status: LegStatus = 'scheduled', actualDeparture?: string) =>
  leg({
    id: 'tracked',
    from: 'CDG',
    to: 'NCE',
    departs: '2026-12-22T14:30',
    arrives: '2026-12-22T16:00',
    status,
    ...(actualDeparture === undefined ? {} : { actualDeparture }),
  });

describe('predictDeparture', () => {
  it('predicts the arrival a scheduled flight time after the Predicted Departure', () => {
    const prediction = predicted(
      predictDeparture(
        rotationOf([
          inbound({ estimatedArrival: '2026-12-22T14:05' }),
          tracked(),
        ]),
        'A20N',
      ),
    );

    expect(prediction.arrival).toBe(utc('2026-12-22T16:10'));
  });

  it('predicts the scheduled departure when the Inbound Leg is on time', () => {
    const prediction = predicted(
      predictDeparture(rotationOf([inbound({}), tracked()]), 'A20N'),
    );

    expect(prediction.departure).toBe(utc('2026-12-22T14:30'));
    expect(prediction.delayMinutes).toBe(0);
    expect(prediction.steps.earliestDeparture).toBe(utc('2026-12-22T14:25'));
    expect(prediction.steps.heldBySchedule).toBe(true);
  });

  it('pushes the departure back when the Inbound Leg is late', () => {
    const prediction = predicted(
      predictDeparture(
        rotationOf([
          inbound({ estimatedArrival: '2026-12-22T14:05' }),
          tracked(),
        ]),
        'A20N',
      ),
    );

    expect(prediction.departure).toBe(utc('2026-12-22T14:40'));
    expect(prediction.delayMinutes).toBe(10);
    const { inboundLeg, ...steps } = prediction.steps;
    expect(inboundLeg.id).toBe('inbound');
    expect(steps).toEqual({
      inboundArrival: utc('2026-12-22T14:05'),
      inboundArrivalKind: 'estimated',
      turnaround: {
        aircraftType: 'A20N',
        name: 'A320neo',
        minutes: 35,
        known: true,
      },
      earliestDeparture: utc('2026-12-22T14:40'),
      scheduledDeparture: utc('2026-12-22T14:30'),
      heldBySchedule: false,
    });
  });

  it('uses the actual arrival once the Inbound Leg has landed', () => {
    const prediction = predicted(
      predictDeparture(
        rotationOf([
          inbound({
            estimatedArrival: '2026-12-22T14:20',
            actualArrival: '2026-12-22T14:12',
            status: 'landed',
          }),
          tracked(),
        ]),
        'A20N',
      ),
    );

    expect(prediction.steps.inboundArrivalKind).toBe('actual');
    expect(prediction.departure).toBe(utc('2026-12-22T14:47'));
    expect(prediction.delayMinutes).toBe(17);
  });

  it('falls back to a narrowbody turnaround for an unknown Aircraft Type', () => {
    const prediction = predicted(
      predictDeparture(
        rotationOf([
          inbound({ estimatedArrival: '2026-12-22T14:05' }),
          tracked(),
        ]),
        'ZZZZ',
      ),
    );

    expect(prediction.steps.turnaround).toMatchObject({
      minutes: 35,
      known: false,
    });
    expect(prediction.departure).toBe(utc('2026-12-22T14:40'));
  });

  it('uses a widebody turnaround for a widebody', () => {
    const prediction = predicted(
      predictDeparture(
        rotationOf([
          inbound({ estimatedArrival: '2026-12-22T14:05' }),
          tracked(),
        ]),
        'B789',
      ),
    );

    expect(prediction.departure).toBe(utc('2026-12-22T15:20'));
    expect(prediction.delayMinutes).toBe(50);
  });

  it('gives no prediction without an Inbound Leg', () => {
    expect(predictDeparture(rotationOf([tracked()]), 'A20N')).toEqual({
      kind: 'unavailable',
      reason: 'noInboundLeg',
    });
  });

  it('gives no prediction when the Inbound Leg is cancelled', () => {
    const rotation = rotationOf([inbound({}), tracked()]);
    const cancelledInbound: Rotation = {
      ...rotation,
      inboundLeg: { ...inbound({}), status: 'cancelled' },
    };

    expect(predictDeparture(cancelledInbound, 'A20N')).toEqual({
      kind: 'unavailable',
      reason: 'inboundLegCancelled',
    });
  });

  it('gives no prediction for a cancelled Tracked Flight', () => {
    expect(
      predictDeparture(rotationOf([inbound({}), tracked('cancelled')]), 'A20N'),
    ).toEqual({ kind: 'unavailable', reason: 'trackedFlightCancelled' });
  });

  it('gives no prediction once the Tracked Flight has left', () => {
    expect(
      predictDeparture(
        rotationOf([inbound({}), tracked('departed', '2026-12-22T14:41')]),
        'A20N',
      ),
    ).toEqual({ kind: 'unavailable', reason: 'alreadyDeparted' });
  });
});
