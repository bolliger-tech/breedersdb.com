# CLAUDE.md — Frontend

The BreedersDB PWA: Quasar CLI with Vite (Vue 3 + TypeScript), urql, gql.tada for typed queries, vue-i18n, vue-router.

## Commands

Run the `package.json` scripts with **bun**, except production builds and unit tests: these are unreliable under bun, so use **yarn** (node).

```bash
bun --bun run dev          # dev server; open it through nginx at http://localhost
bun --bun run lint
bun --bun run tsc
yarn test:unit:ci          # vitest, single pass (test:unit watches)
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

- **Unit tests** are co-located with the code as `*.vitest.test.ts`.
- **E2e tests** live in [e2e/](e2e/) and seed their own data. Use the `e2e` skill to fix or extend them. [e2e/COVERAGE.md](e2e/COVERAGE.md) tracks what is covered, [TESTING.md](TESTING.md) describes the setup.
- **Analyze** is the most complex module. The manual plan in [TESTING.md](TESTING.md) is the source of truth for its behavior and for attributions.
