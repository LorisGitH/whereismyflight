# WhereIsMyFlight

A personal iPhone web app for following the plane that will fly your flight. You save a Tracked Flight (the flight number on your ticket and its date), and WhereIsMyFlight shows which Aircraft is assigned to it, every flight that Aircraft makes before yours since its Overnight Stop (the Rotation), where it is right now, and a Predicted Departure worked out from when it lands before your flight. The vocabulary is defined in [CONTEXT.md](CONTEXT.md) and the main decisions in [docs/adr/](docs/adr/).

## Development

Tool versions are pinned in [`mise.toml`](mise.toml). With [mise](https://mise.jdx.dev) installed:

```sh
mise install          # Node and pnpm at the pinned versions
pnpm install
pnpm dev              # local dev server
pnpm check            # format check, lint, type check and tests, as CI runs them
pnpm build            # production build into dist/
```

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

WhereIsMyFlight is an installable web app that opens offline. Its icons are generated at build time from [`public/favicon.svg`](public/favicon.svg). It will run as a Project on traquenard at `flight.lallard.com`, as one image holding the app and the Proxy ([ADR 0008](docs/adr/0008-hosted-on-traquenard-at-flight-lallard-com.md)).

## Licence

[PolyForm Noncommercial 1.0.0](LICENSE): free for any noncommercial purpose. Commercial use is not permitted.
