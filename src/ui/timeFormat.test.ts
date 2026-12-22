import { describe, expect, it } from 'vitest';
import { AIRPORTS, leg, utc } from '../domain/flight/legFixtures';
import { createTimeFormatter } from './timeFormat';

const NOW = utc('2026-12-22T10:00');

/** A red-eye and its next Leg: New York → Paris → Lisbon, crossing three zones. */
const REDEYE = leg({
  id: 'r',
  from: 'JFK',
  to: 'CDG',
  departs: '2026-12-21T23:30',
  arrives: '2026-12-22T06:50',
});
const ONWARD = leg({
  id: 'o',
  from: 'CDG',
  to: 'LIS',
  departs: '2026-12-22T08:20',
  arrives: '2026-12-22T10:50',
});

describe('createTimeFormatter in Airport Time', () => {
  const time = createTimeFormatter('airport', 'Asia/Tokyo', NOW);

  it('shows each time in its own airport’s zone, with the airport code', () => {
    expect(time.at(REDEYE.departure.scheduled, REDEYE.origin)).toBe(
      '18:30 JFK',
    );
    expect(time.at(REDEYE.arrival.scheduled, REDEYE.destination)).toBe(
      '07:50 CDG',
    );
    expect(time.at(ONWARD.departure.scheduled, ONWARD.origin)).toBe(
      '09:20 CDG',
    );
    expect(time.at(ONWARD.arrival.scheduled, ONWARD.destination)).toBe(
      '10:50 LIS',
    );
  });

  it('follows the airport across a DST change', () => {
    // Paris moves from UTC+1 to UTC+2 at 01:00 UTC on 28 March 2027.
    expect(time.at(utc('2027-03-28T00:59'), AIRPORTS.CDG)).toBe('01:59 CDG');
    expect(time.at(utc('2027-03-28T01:00'), AIRPORTS.CDG)).toBe('03:00 CDG');
  });

  it('gives the bare clock time in the airport’s zone for cards', () => {
    expect(time.clockTime(REDEYE.departure.scheduled, REDEYE.origin)).toBe(
      '18:30',
    );
    expect(time.clockTime(REDEYE.arrival.scheduled, REDEYE.destination)).toBe(
      '07:50',
    );
  });

  it('names no zone: each time carries its airport', () => {
    expect(time.zoneName).toBeUndefined();
  });
});

describe('createTimeFormatter in Device Time', () => {
  it('shows every time in the phone’s zone, without airport codes', () => {
    const time = createTimeFormatter('device', 'America/New_York', NOW);

    expect(time.at(REDEYE.departure.scheduled, REDEYE.origin)).toBe('18:30');
    expect(time.at(REDEYE.arrival.scheduled, REDEYE.destination)).toBe('01:50');
    expect(time.at(ONWARD.arrival.scheduled, ONWARD.destination)).toBe('05:50');
    expect(time.clockTime(ONWARD.arrival.scheduled, ONWARD.destination)).toBe(
      '05:50',
    );
  });

  it('names the phone’s zone by its offset now', () => {
    expect(
      createTimeFormatter('device', 'America/New_York', NOW).zoneName,
    ).toBe('GMT-5');
    expect(createTimeFormatter('device', 'Europe/Paris', NOW).zoneName).toBe(
      'GMT+1',
    );
    expect(
      createTimeFormatter('device', 'Europe/Paris', utc('2027-07-01T12:00'))
        .zoneName,
    ).toBe('GMT+2');
  });

  it('follows the phone’s zone across a DST change', () => {
    const time = createTimeFormatter('device', 'Europe/Paris', NOW);

    expect(time.at(utc('2027-03-28T00:59'), AIRPORTS.JFK)).toBe('01:59');
    expect(time.at(utc('2027-03-28T01:00'), AIRPORTS.JFK)).toBe('03:00');
  });
});
