# WhereIsMyFlight

A personal iPhone web app for following the plane that will fly your flight. You save a Tracked Flight (the flight number on your ticket and its date), and WhereIsMyFlight shows which Aircraft is assigned to it, every flight that Aircraft makes before yours since its Overnight Stop (the Rotation), where it is right now, and a Predicted Departure worked out from when it lands before your flight. The vocabulary is defined in [CONTEXT.md](CONTEXT.md) and the main decisions in [docs/adr/](docs/adr/).

## Development

Tool versions are pinned in [`mise.toml`](mise.toml). With [mise](https://mise.jdx.dev) installed:

```sh
mise install          # Node and pnpm at the pinned versions
pnpm install
cp .env.example .env.local   # the Proxy's settings for development (git-ignored)
pnpm dev              # Vite dev server, plus the Proxy that it forwards /api to
pnpm check            # format check, lint, type check and tests, as CI runs them
pnpm build            # production build into dist/
pnpm start            # the Proxy serving dist/, as in production (needs the variables below)
```

The Proxy ([`src/server`](src/server)) runs on Node's built-in TypeScript support, with no build step. It refuses to start without these environment variables:

| Variable             | Meaning                                                                                                                         |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| `AEROAPI_KEY`        | The FlightAware AeroAPI key                                                                                                     |
| `ACCESS_CODE`        | The Access Code the app sends in `X-Access-Code`                                                                                |
| `MONTHLY_BUDGET_USD` | The Monthly Budget: AeroAPI spend allowed per calendar month, UTC ([ADR 0004](docs/adr/0004-access-code-and-monthly-budget.md)) |
| `PORT`               | The port to listen on                                                                                                           |
| `BUDGET_FILE`        | Optional: a JSON file that keeps the month's spending across restarts; in memory only without it                                |
| `STATIC_DIR`         | Optional: the built app to serve, `dist` by default                                                                             |

`GET /api/health` answers without the Access Code, for the Cluster. Every other `/api` path needs it, and `GET /api/access` only checks it (204 or 401).

## Project structure

The code is split into layers, and ESLint enforces which may import which ([`eslint.config.ts`](eslint.config.ts), tested in [`eslint.config.test.ts`](eslint.config.test.ts)):

| Layer         | Holds                                                     | May import                 |
| ------------- | --------------------------------------------------------- | -------------------------- |
| `src/domain`  | Pure domain logic and types, with no framework or storage | nothing else in `src`      |
| `src/storage` | Persistence on the phone, behind domain interfaces        | `domain`                   |
| `src/ui`      | React components and the English translations             | `domain`                   |
| `src/server`  | The Proxy, which calls the flight data sources (ADR 0002) | `domain`                   |
| `src/app`     | The composition root of the web app                       | everything except `server` |

Domain logic is written test-first. Commit messages follow [Conventional Commits](https://www.conventionalcommits.org). Every UI string goes in [`src/ui/i18n/locales/en.ts`](src/ui/i18n/locales/en.ts); the interface is in English only ([ADR 0009](docs/adr/0009-english-only.md)).

## Deployment

WhereIsMyFlight is an installable web app that opens offline. Its icons are generated at build time from [`public/favicon.svg`](public/favicon.svg). It runs as a Project on traquenard at `flight.lallard.com`, as one image holding the app and the Proxy ([ADR 0008](docs/adr/0008-hosted-on-traquenard-at-flight-lallard-com.md)):

- The [`Dockerfile`](Dockerfile) runs the Proxy (`node src/server/main.ts`) as the unprivileged `node` user on port 8080, serving `dist/`. Build `dist/` first with `pnpm build`; [`.dockerignore`](.dockerignore) sends only `dist/`, `src/server`, `src/domain` and `package.json`, never `.env` files, tests or recorded API responses. The server needs no build step and no `node_modules`.
- The image holds no secret. The Cluster provides `AEROAPI_KEY`, `ACCESS_CODE` and `MONTHLY_BUDGET_USD` (see [Development](#development)) at run time, and optionally `BUDGET_FILE` on a volume to keep the month's spending across restarts.
- The [image workflow](.github/workflows/image.yml) builds and checks the image on every pull request: non-root, no secrets or test files inside, and the smoke check. On every push to `main` it also publishes `ghcr.io/lorisgith/whereismyflight:main-<unix time>-<short sha>` for arm64 and amd64.
- [`deploy/smoke.sh <base url>`](deploy/smoke.sh) checks what a browser gets: status codes, content types, cache headers, CSP, service worker and icons. It also checks the API: `/api/health` answers, and every other endpoint refuses a request without the Access Code. Set `SMOKE_ACCESS_CODE` to also check that a code is accepted. CI runs it against the image; run it against the live site after a deploy.

## Licence

[PolyForm Noncommercial 1.0.0](LICENSE): free for any noncommercial purpose. Commercial use is not permitted.
