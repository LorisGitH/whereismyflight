# Recorded API responses

Real responses captured on 2026-12-22 around 10:30 UTC for the adapters' contract tests (#7, #8). They hold no key, account name or personal data: only public flight data. Findings are in [docs/research/flight-data-sources.md](../../../docs/research/flight-data-sources.md).

## FlightAware AeroAPI (`aeroapi/`)

Every query passes `start`/`end` bounds; AeroAPI refuses an end bound more than 2 days ahead.

| File                                      | Query                                                                                             | Shows                                                                                                                             |
| ----------------------------------------- | ------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| `flights-by-registration-short-haul.json` | `GET /flights/F-GKXC?ident_type=registration&start=2026-12-21T12:00:00Z&end=2026-12-23T00:00:00Z` | An A320's 7 Legs over a day and a half, each with `inbound_fa_flight_id`, codeshares and the French `status` text of this account |
| `flights-by-registration-long-haul.json`  | `GET /flights/F-HTYA?ident_type=registration&start=2026-12-21T00:00:00Z&end=2026-12-23T00:00:00Z` | An A350 rotation, including a Leg with no scheduled times (`AFR4080`) and an inbound ad hoc flight                                |
| `flight-assigned.json`                    | `GET /flights/AF1504?start=2026-12-21T23:00:00Z&end=2026-12-22T23:00:00Z`                         | A flight with its Registration, 1.5 h before departure. `AFR1504` returns the identical body                                      |
| `flight-codeshare.json`                   | `GET /flights/DL8299?…same bounds`                                                                | A Codeshare number resolving to the Operating Flight `AFR1504`                                                                    |
| `flight-unassigned.json`                  | `GET /flights/AF1504?start=2026-12-22T23:00:00Z&end=2026-12-23T23:00:00Z`                         | The next day's flight: no Registration yet, but a planned `aircraft_type`                                                         |
| `flight-not-found.json`                   | `GET /flights/AF9999?…`                                                                           | An unknown flight: 200 with an empty `flights` list (`ZZ1234` gives the same)                                                     |
| `error-too-far-ahead.json`                | `GET /flights/AF1504?start=2026-12-23T23:00:00Z&end=2026-12-24T23:00:00Z`                         | 400 when the end bound is more than 2 days ahead                                                                                  |
| `error-rate-limit.json`                   | any query beyond 10 a minute                                                                      | 429 body, transcribed from the captured response (the file was overwritten by a retry)                                            |

## adsb.lol (`adsb-lol/`)

| File                          | Query                         | Shows                                                                   |
| ----------------------------- | ----------------------------- | ----------------------------------------------------------------------- |
| `registration-airborne.json`  | `GET /v2/registration/F-HTYA` | An airborne A350 (`alt_baro` in feet, `gs` in knots, `seen` in seconds) |
| `registration-on-ground.json` | `GET /v2/registration/F-GKXL` | An aircraft taxiing: `alt_baro` is the string `"ground"`                |
| `registration-not-seen.json`  | `GET /v2/registration/F-HBXA` | No aircraft transmitting: `ac` is empty                                 |
