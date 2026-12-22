import { describe, expect, it } from 'vitest';
import { AIRPORTS, leg, utc } from '../../domain/flight/legFixtures.ts';
import { createI18n } from '../i18n/i18n';
import { createTimeFormatter } from '../timeFormat';
import { describeWhereabouts } from './describeWhereabouts';

const { t } = createI18n();
const airportTime = createTimeFormatter(
  'airport',
  'Europe/Paris',
  utc('2026-12-22T10:00'),
);

const lisbonToParis = leg({
  id: 'inbound',
  from: 'LIS',
  to: 'CDG',
  departs: '2026-12-22T10:30',
  arrives: '2026-12-22T13:00',
  estimatedArrival: '2026-12-22T13:05',
  status: 'departed',
});

describe('describeWhereabouts', () => {
  it.each([
    [
      'airborne on the Inbound Leg',
      { kind: 'airborne', leg: lisbonToParis },
      'In the air from Lisbon, lands 14:05 CDG',
    ],
    ['airborne on an unknown Leg', { kind: 'airborne' }, 'In the air'],
    [
      'on the ground between Legs',
      {
        kind: 'onGround',
        airport: AIRPORTS.NCE,
        since: utc('2026-12-22T11:40'),
      },
      'On the ground at Nice since 12:40 NCE',
    ],
    [
      'on the ground before flying',
      { kind: 'onGround', airport: AIRPORTS.CDG },
      'On the ground at Paris',
    ],
    ['on the ground somewhere', { kind: 'onGround' }, 'On the ground'],
    [
      'not seen while flying',
      { kind: 'notSeen', flyingLeg: lisbonToParis },
      'Not seen right now. Due to land in Paris at 14:05 CDG',
    ],
    [
      'not seen after landing',
      {
        kind: 'notSeen',
        lastLanded: { airport: AIRPORTS.LIS, at: utc('2026-12-22T09:35') },
      },
      'Not seen right now. Last landed in Lisbon at 09:35 LIS',
    ],
    ['not seen, nothing known', { kind: 'notSeen' }, 'Not seen right now'],
  ] as const)('describes an Aircraft %s', (_, whereabouts, text) => {
    expect(describeWhereabouts(whereabouts, t, airportTime)).toBe(text);
  });

  it('converts to the phone’s time zone in Device Time', () => {
    const phoneTime = createTimeFormatter(
      'device',
      'America/New_York',
      utc('2026-12-22T10:00'),
    );

    expect(
      describeWhereabouts(
        { kind: 'airborne', leg: lisbonToParis },
        t,
        phoneTime,
      ),
    ).toBe('In the air from Lisbon, lands 08:05');
  });
});
