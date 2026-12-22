import { describe, expect, it } from 'vitest';
import { leg, utc } from './legFixtures.ts';
import { flightMinutes, legProgress, minutesLeft } from './legProgress.ts';

const scheduled = leg({
  id: 'scheduled',
  from: 'LIS',
  to: 'CDG',
  departs: '2026-12-22T11:25',
  arrives: '2026-12-22T13:50',
});
const flying = leg({
  id: 'flying',
  from: 'LIS',
  to: 'CDG',
  departs: '2026-12-22T11:25',
  arrives: '2026-12-22T13:50',
  actualDeparture: '2026-12-22T11:35',
  estimatedArrival: '2026-12-22T14:05',
  status: 'departed',
});
const landed = leg({
  id: 'landed',
  from: 'LIS',
  to: 'CDG',
  departs: '2026-12-22T11:25',
  arrives: '2026-12-22T13:50',
  actualDeparture: '2026-12-22T11:30',
  actualArrival: '2026-12-22T13:45',
  status: 'landed',
});

describe('legProgress', () => {
  it('has not started before the Leg leaves', () => {
    expect(legProgress(scheduled, utc('2026-12-22T12:00'))).toBe(0);
  });

  it('is the share of the flight flown while in the air', () => {
    expect(legProgress(flying, utc('2026-12-22T12:50'))).toBe(0.5);
  });

  it('is complete once the expected arrival has passed', () => {
    expect(legProgress(flying, utc('2026-12-22T14:30'))).toBe(1);
  });

  it('is complete once landed or diverted', () => {
    expect(legProgress(landed, utc('2026-12-22T12:00'))).toBe(1);
    expect(
      legProgress({ ...flying, status: 'diverted' }, utc('2026-12-22T12:00')),
    ).toBe(1);
  });
});

describe('minutesLeft', () => {
  it('counts down to the expected arrival while in the air', () => {
    expect(minutesLeft(flying, utc('2026-12-22T13:12'))).toBe(53);
  });

  it('never goes below zero', () => {
    expect(minutesLeft(flying, utc('2026-12-22T14:30'))).toBe(0);
  });

  it('is unknown when the Leg is not in the air', () => {
    expect(minutesLeft(scheduled, utc('2026-12-22T12:00'))).toBeUndefined();
    expect(minutesLeft(landed, utc('2026-12-22T12:00'))).toBeUndefined();
  });
});

describe('flightMinutes', () => {
  it('is the scheduled flight time before the Leg lands', () => {
    expect(flightMinutes(flying)).toBe(145);
  });

  it('is the actual flight time once landed', () => {
    expect(flightMinutes(landed)).toBe(135);
  });
});
