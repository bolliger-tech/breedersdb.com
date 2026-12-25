# CLAUDE.md — Frontend

The BreedersDB PWA: Quasar CLI with Vite (Vue 3 + TypeScript), urql, gql.tada for typed queries, vue-i18n, vue-router.

## Commands

Use **bun** for development and **yarn** for production builds, which are unreliable under bun.

```bash
bun --bun run dev          # dev server; open it through nginx at http://localhost
bun --bun run lint
bun --bun run tsc
bun --bun run test:unit:ci # vitest, single pass (test:unit watches)
bun run test:e2e           # Playwright; needs the running dev stack
yarn build                 # production build
yarn build:sentry          # build + upload sourcemaps to Sentry (before deploy)
```

The dev server needs the running backend and `.env.dev` (`cp .env.example .env.dev`).

## Code

- Write queries with `graphql()` from [src/graphql.ts](src/graphql.ts), which maps the custom scalars. If types look stale after a backend change, regenerate them (see the root [CLAUDE.md](../CLAUDE.md)).
- [src/pages/](src/pages/) and [src/components/](src/components/) are organized by domain entity.
- Look for an existing helper in [src/composables/](src/composables/) and [src/utils/](src/utils/) before you write one (e.g. `useEntityForm`, `useGetEntityById`, `attributeUtils`, `columnTypes`).
- i18n strings live in [src/i18n/](src/i18n/) (en-US, de-CH). Crowdin syncs them through the `l10n.yml` workflow.
- Label printing: `usePrint` in [src/composables/print/](src/composables/print/) dispatches to the browser print or to the print bridge. For the bridge's protocol and a mock server, see [../print-bridge/CLAUDE.md](../print-bridge/CLAUDE.md).

## Testing

Test at the lowest level that can show the bug. Unit: rules, parsing, calculations, loading and error states. E2e: one path per feature through the real database, plus what a mock cannot show: the urql cache, offline behavior, browser behavior and layout. Do not repeat a unit-tested case matrix in e2e.

- **Unit tests** are co-located with the code as `*.vitest.test.ts`.
- **E2e tests** live in [e2e/](e2e/) and seed their own data. Read [e2e/CLAUDE.md](e2e/CLAUDE.md) before you write or fix them.
- **Analyze** is the most complex module. The manual plan in [TESTING.md](TESTING.md) is the source of truth for its behavior and for attributions.
