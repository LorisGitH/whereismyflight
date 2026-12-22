# WhereIsMyFlight

## Commands

Run tools through mise (versions pinned in `mise.toml`), e.g. `mise exec -- pnpm check`. `pnpm check` runs the same format, lint, type and test gates as CI; `pnpm build` also type-checks and builds.

## Conventions

- Layers and what each may import are in the README's "Project structure"; ESLint enforces them, and `eslint.config.test.ts` checks the rules themselves.
- Use the vocabulary of `CONTEXT.md` in code, tests, issues and commits (Tracked Flight, Aircraft, Registration, Rotation, Leg…), not the synonyms it lists under _Avoid_.
- Relative imports in `src/domain` and `src/server` end in `.ts`: the Proxy runs on Node's type stripping, which doesn't guess extensions. `tsconfig.server.json` (module `nodenext`) covers both folders and enforces it.
- The Proxy never logs Access Codes, keys, URLs or flight numbers: only the method, route pattern and status.
- TypeScript stays on 6.0.x: typescript-eslint's typed rules don't support TypeScript 7 yet.
- pnpm refuses packages published less than a day ago. Pick an older version instead of adding `minimumReleaseAgeExclude` entries.
- Every UI string goes in `src/ui/i18n/locales/en.ts`. The interface is English only (ADR 0009).
- Never commit flight data provider keys, Access Codes or real API responses that contain them.

## Agent skills

### Issue tracker

Issues are tracked in this repo's GitHub Issues (`gh` CLI). See `docs/agents/issue-tracker.md`.

### Triage labels

Default canonical labels: `needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: one `CONTEXT.md` and `docs/adr/` at the repo root. See `docs/agents/domain.md`.
