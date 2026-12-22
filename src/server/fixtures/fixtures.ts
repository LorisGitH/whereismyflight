import { readFileSync } from 'node:fs';

/** A recorded API response (see README.md in this folder). For tests only. */
export function fixture(path: string): unknown {
  return JSON.parse(
    readFileSync(new URL(`./${path}.json`, import.meta.url), 'utf8'),
  );
}

/** The `flights` of a recorded AeroAPI response. */
export function aeroApiFlights(name: string): unknown[] {
  return (fixture(`aeroapi/${name}`) as { flights: unknown[] }).flights;
}
