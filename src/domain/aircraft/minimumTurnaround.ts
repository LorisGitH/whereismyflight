import type { AircraftType } from './aircraft.ts';

type SizeCategory = 'regional' | 'narrowbody' | 'widebody';

/**
 * The quickest realistic Turnaround for each size of aircraft, at a normal airport with
 * no technical problem. These are planning-grade figures, not any airline's data:
 * published minimum ground times run from about 20–30 min for turboprops and regional
 * jets, 25 min (low-cost) to 45 min (network carriers) for A320 and 737 families, and
 * 60–90 min for widebodies. We pick a value in the quick half of each range, because
 * the Predicted Departure is the *earliest* the flight can realistically leave.
 */
const MINUTES: Record<SizeCategory, number> = {
  regional: 25,
  narrowbody: 35,
  widebody: 75,
};

/** Unknown types are assumed to be narrowbodies, by far the most common in Europe. */
const FALLBACK: SizeCategory = 'narrowbody';

/** Known ICAO type designators, with the name the Traveller sees and their size. */
const TYPES: Record<string, { name: string; size: SizeCategory }> = {
  // Turboprops and regional jets
  AT45: { name: 'ATR 42-500', size: 'regional' },
  AT46: { name: 'ATR 42-600', size: 'regional' },
  AT72: { name: 'ATR 72', size: 'regional' },
  AT75: { name: 'ATR 72-500', size: 'regional' },
  AT76: { name: 'ATR 72-600', size: 'regional' },
  DH8D: { name: 'Dash 8-400', size: 'regional' },
  CRJ7: { name: 'CRJ700', size: 'regional' },
  CRJ9: { name: 'CRJ900', size: 'regional' },
  CRJX: { name: 'CRJ1000', size: 'regional' },
  E170: { name: 'E170', size: 'regional' },
  E75L: { name: 'E175', size: 'regional' },
  E75S: { name: 'E175', size: 'regional' },
  E190: { name: 'E190', size: 'regional' },
  E195: { name: 'E195', size: 'regional' },
  E290: { name: 'E190-E2', size: 'regional' },
  E295: { name: 'E195-E2', size: 'regional' },
  // Narrowbodies
  BCS1: { name: 'A220-100', size: 'narrowbody' },
  BCS3: { name: 'A220-300', size: 'narrowbody' },
  A318: { name: 'A318', size: 'narrowbody' },
  A319: { name: 'A319', size: 'narrowbody' },
  A320: { name: 'A320', size: 'narrowbody' },
  A321: { name: 'A321', size: 'narrowbody' },
  A19N: { name: 'A319neo', size: 'narrowbody' },
  A20N: { name: 'A320neo', size: 'narrowbody' },
  A21N: { name: 'A321neo', size: 'narrowbody' },
  B737: { name: '737-700', size: 'narrowbody' },
  B738: { name: '737-800', size: 'narrowbody' },
  B739: { name: '737-900', size: 'narrowbody' },
  B37M: { name: '737 MAX 7', size: 'narrowbody' },
  B38M: { name: '737 MAX 8', size: 'narrowbody' },
  B39M: { name: '737 MAX 9', size: 'narrowbody' },
  B3XM: { name: '737 MAX 10', size: 'narrowbody' },
  B752: { name: '757-200', size: 'narrowbody' },
  B753: { name: '757-300', size: 'narrowbody' },
  // Widebodies
  A332: { name: 'A330-200', size: 'widebody' },
  A333: { name: 'A330-300', size: 'widebody' },
  A338: { name: 'A330-800', size: 'widebody' },
  A339: { name: 'A330-900', size: 'widebody' },
  A343: { name: 'A340-300', size: 'widebody' },
  A346: { name: 'A340-600', size: 'widebody' },
  A359: { name: 'A350-900', size: 'widebody' },
  A35K: { name: 'A350-1000', size: 'widebody' },
  A388: { name: 'A380', size: 'widebody' },
  B763: { name: '767-300', size: 'widebody' },
  B764: { name: '767-400', size: 'widebody' },
  B772: { name: '777-200', size: 'widebody' },
  B77L: { name: '777-200LR', size: 'widebody' },
  B77W: { name: '777-300ER', size: 'widebody' },
  B778: { name: '777-8', size: 'widebody' },
  B779: { name: '777-9', size: 'widebody' },
  B744: { name: '747-400', size: 'widebody' },
  B748: { name: '747-8', size: 'widebody' },
  B788: { name: '787-8', size: 'widebody' },
  B789: { name: '787-9', size: 'widebody' },
  B78X: { name: '787-10', size: 'widebody' },
};

export interface MinimumTurnaround {
  aircraftType: AircraftType;
  /** What the Traveller sees, e.g. `A320neo`; the designator itself for an unknown type. */
  name: string;
  minutes: number;
  /** False when the type isn't in the table and a narrowbody was assumed. */
  known: boolean;
}

export function minimumTurnaround(
  aircraftType: AircraftType,
): MinimumTurnaround {
  const designator = aircraftType.trim().toUpperCase();
  const type = TYPES[designator];
  return type
    ? {
        aircraftType: designator,
        name: type.name,
        minutes: MINUTES[type.size],
        known: true,
      }
    : {
        aircraftType: designator,
        name: designator,
        minutes: MINUTES[FALLBACK],
        known: false,
      };
}
