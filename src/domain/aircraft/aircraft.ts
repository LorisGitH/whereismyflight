/** The identifier painted on an Aircraft, e.g. `F-HBXA`. */
export type Registration = string;

/** An ICAO aircraft type designator, e.g. `A20N` (A320neo) or `B789` (787-9). */
export type AircraftType = string;

/** The Aircraft the airline plans to fly an Operating Flight with. */
export interface Assignment {
  registration: Registration;
  aircraftType: AircraftType;
}

// Two to ten letters, digits and hyphens, starting with a letter or digit (F-HTYA, N12345).
const REGISTRATION = /^[A-Z0-9][A-Z0-9-]{1,9}$/;

/** Reads a Registration typed or received in any case; `undefined` when it can't be one. */
export function parseRegistration(input: string): Registration | undefined {
  const registration = input.trim().toUpperCase();
  return REGISTRATION.test(registration) ? registration : undefined;
}
