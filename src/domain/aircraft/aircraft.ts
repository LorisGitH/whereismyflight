/** The identifier painted on an Aircraft, e.g. `F-HBXA`. */
export type Registration = string;

/** An ICAO aircraft type designator, e.g. `A20N` (A320neo) or `B789` (787-9). */
export type AircraftType = string;

/** The Aircraft the airline plans to fly an Operating Flight with. */
export interface Assignment {
  registration: Registration;
  aircraftType: AircraftType;
}
