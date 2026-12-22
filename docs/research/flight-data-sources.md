# Flight data sources: what the APIs really return

Checked on 2026-12-22 against live flights, for [#5](https://github.com/LorisGitH/whereismyflight/issues/5) and [ADR 0003](../adr/0003-aeroapi-for-assignments-adsb-lol-for-positions.md). The decision holds: FlightAware AeroAPI (Personal tier) for Assignments and Rotations, adsb.lol for Positions. The recorded responses are in [`src/server/fixtures/`](../../src/server/fixtures/README.md).

## FlightAware AeroAPI

Base URL `https://aeroapi.flightaware.com/aeroapi`, key in the `x-apikey` header. Terms and prices are from <https://www.flightaware.com/commercial/aeroapi/>.

### Terms that shape the app

- **Price:** `GET /flights/{ident}` costs **$0.005 per result set**, and a result set is up to 15 records. `GET /account/usage` is free. The Personal tier has no minimum and **up to $5 of free usage a month**, for personal use only.
- **Rate limit: 10 result sets a minute.** Going over returns `429` with `{"reason": "RATE_LIMIT_ERROR", "detail": "User has reached quota limit"}` and no `Retry-After` header. I hit it after 11 quick calls.
- **Look 2 days ahead at most.** An `end` bound more than 2 days ahead is refused with `400 INVALID_ARGUMENT` ("time is too far in the future (limit: 2 days)"). This matches the Lookahead Window, but the Proxy must cut `end` off at now + 2 days, or it gets a 400 instead of an answer.
- **An unknown flight is not an error.** `AF9999` and `ZZ1234` both return `200` with `"flights": []`.
- **Usage figures lag.** `GET /account/usage` still reported 0 calls after ~15 billed queries. The Proxy can't use it to check its spending, so the Monthly Budget's own count ([ADR 0004](../adr/0004-access-code-and-monthly-budget.md)) stays the safeguard. The AeroAPI portal shows the billed total.

### Resolving a Tracked Flight: `GET /flights/{ticketed number}?start=…&end=…`

- The IATA form (`AF1504`), the ICAO form (`AFR1504`) and a **Codeshare** (`DL8299`) all return the same Operating Flight (`ident: "AFR1504"`). AeroAPI resolves Codeshares itself.
- **Detect a Codeshare** by comparing the typed designator with `operator_iata` / `operator_icao`. Each flight also lists its Codeshares in `codeshares` / `codeshares_iata`.
- `start`/`end` filter on departure. For a Tracked Flight dated D at an airport in zone Z, use D 00:00 to D+1 00:00 in Z, converted to UTC, with `end` cut off at now + 2 days.
- **Assignment:** `registration` and `aircraft_type`. AF1504 had its Registration 1.5 h before departure. The next day's AF1504 had `registration: null` but a planned `aircraft_type` (an A318, where today's flight is an A320). So an Unassigned flight still knows its planned type, which the Predicted Departure can use.
- `inbound_fa_flight_id` names the Inbound Leg directly (`AFR7521-…` for AF1504).

### The Rotation: `GET /flights/{registration}?ident_type=registration&start=…&end=…`

- It returns every Leg of the Aircraft in the window. An A320 flying short Legs did 7 in 33 hours, so a window of about 30 h before the Tracked Flight fits in one result set ($0.005). Pass `max_pages=1` so a busy day can't cost more.
- The same list includes the Tracked Flight itself. Once its `fa_flight_id` is known, one query per refresh is enough. Resolving the Tracked Flight again is only needed when its `fa_flight_id` drops out of the list, which is the sign of a Swap.

### Fields: what to use and what to ignore

| Need                    | Use                                                                                                                                  | Watch out                                                                                                                                                                                                                                    |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Leg id                  | `fa_flight_id`                                                                                                                       | Ad hoc flights have ids like `FHTYA-…-adhoc`                                                                                                                                                                                                 |
| Operating Flight number | `ident` (ICAO), `ident_iata`                                                                                                         |                                                                                                                                                                                                                                              |
| Airports                | `origin` / `destination`: `code_iata` (else `code_icao`), `city`, `timezone`                                                         |                                                                                                                                                                                                                                              |
| Times                   | `scheduled_out`, `estimated_out`, `actual_out`, and the same for `_in` (gate times)                                                  | **Gate times are often missing:** AFR4081 landed with `actual_on` but no `actual_in`, and AFR4080 has only runway times. At each level, fall back to the runway time: `scheduled_out ?? scheduled_off`, `actual_in ?? actual_on`, and so on. |
| Status                  | `cancelled`, `diverted`, then landed if any actual arrival time is set, departed if any actual departure time is set, else scheduled | **Never read `status`:** it is free text in the account's language (French here: "Arrivé / Arrivée à la porte", "En vol / En retard").                                                                                                       |
| Aircraft                | `registration`, `aircraft_type` (ICAO designator, e.g. `A320`, `A359`, `B772`)                                                       |                                                                                                                                                                                                                                              |

### Cost of following a Tracked Flight

| Step                    | Calls                                     | Cost   |
| ----------------------- | ----------------------------------------- | ------ |
| First lookup            | 1 resolve + 1 Rotation                    | $0.010 |
| Each refresh afterwards | 1 Rotation (resolve again only on a Swap) | $0.005 |

Estimate for one Tracked Flight:

- the day before: about 5 refreshes;
- on the day: about 3 hours with the app open, at one refresh every 5 minutes, so about 36 refreshes.

That is about 42 refreshes, or **$0.22 per Tracked Flight**. Four round trips a month (8 Tracked Flights) come to about **$1.75**.

**Proposed Monthly Budget: `MONTHLY_BUDGET_USD=4.50`.** It stays under the $5 free credit with a margin for the count's rounding, and leaves room for twice the estimated use. The Proxy's cache TTL should match the refresh interval (5 min for both queries), so reopening the app doesn't spend anything. Re-resolving on every refresh would double the cost (about $3.50 a month), which still fits.

**Rate limit:** each refresh makes 1–2 calls, so even several Tracked Flights refreshed together stay well under 10 a minute. The Proxy should still turn AeroAPI's `429` into its own clear error, with no caching and no charge, and the app should back off.

## adsb.lol

Base URL `https://api.adsb.lol`, OpenAPI spec at `/api/openapi.json` (version 0.0.2).

- **Find an Aircraft by Registration with `GET /v2/registration/{registration}`.** It ignores case, and `/v2/hex/{icao_hex}` gives the same answer. Each entry has `r` (Registration), `t` (type), `flight` (callsign), `lat`, `lon`, `alt_baro` (feet, or the string `"ground"`), `gs` (knots) and `seen` (seconds since the last message). An Aircraft that isn't transmitting returns `"ac": []`.
- **Never match by callsign.** Air-traffic callsigns often aren't flight numbers: F-GKXC flew AF7521 as `AFR87CH`. The Registration is the reliable link between AeroAPI and adsb.lol.
- **No key is needed, but it is metered:** 500 requests a day per IP, with `429` and `Retry-After` beyond that. A free "adhoc" key raises it to 1,000 a day. Caching each Position for 30–60 s keeps an hour of following one Aircraft to about 60 requests.
- **Licence: ODbL 1.0.** The app must credit the data where it shows a Position, e.g. "Position data © adsb.lol contributors, ODbL".

## Consequences for the issues

- **#7 (AeroAPI adapter):**
  - Cut `end` bounds off at now + 2 days.
  - Use the gate-then-runway time fallbacks and the status rule above.
  - Pass `max_pages=1` on the Rotation query.
  - Map an empty `flights` list to "not found", and `429` to a distinct "provider busy" error.
  - Resolve again only when the Tracked Flight's `fa_flight_id` drops out of the Aircraft's Legs.
  - Charge $0.005 per call to the Monthly Budget.
- **#8 (adsb.lol adapter):** look up `/v2/registration/{registration}`; `alt_baro: "ground"` means on the ground; cache 30–60 s; map `429` to "position unavailable".
- **#10 (deploy):** set `MONTHLY_BUDGET_USD=4.50`.
- **#13 (Tracked Flight screen):** show the ODbL credit next to the Position. An Unassigned flight can still show its planned Aircraft Type.
