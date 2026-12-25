# Testing

The frontend has automated unit and end-to-end tests.
[CLAUDE.md](CLAUDE.md#testing) has the rule for which behavior to test at which
level.

## Automated

### Unit tests

Based on [vitest](https://vitest.dev/).

```bash
bun --bun run test:unit
```

A unit test is next to the file that it tests and has the name of that file,
with the `.vitest.test.ts` extension. The file can be a component, a composable
or a utility.

[UNIT_TESTS.md](UNIT_TESTS.md) has the rules for writing and fixing unit tests.

### End-to-end tests

Based on [Playwright](https://playwright.dev/). They drive a real browser
against the running stack, which is what unit tests cannot cover: routing,
urql, the generated GraphQL types, Quasar components and vue-i18n together.
This is the safety net for dependency upgrades.

```bash
bun run test:e2e     # headless
bun run test:e2e:ui  # interactive runner
```

The pre-conditions are a running dev stack (cloud-function, backend,
`quasar dev`) reachable at `http://localhost` - see the root `CLAUDE.md` -
and the Playwright browser (once per machine: `bunx playwright install
chromium`).
Override the URL with `E2E_BASE_URL`. `e2e/global.setup.ts` verifies all three
services before the run and creates the sign-in account
`tester@breedersdb.com` / `Asdfasdf.1` if it is missing (override with
`E2E_EMAIL` / `E2E_PASSWORD`).

The specs live in `e2e/` and are **self-seeding**: each test creates its own
uniquely named entities through the Hasura admin API and deletes them again
afterwards (`e2e/support/seed.ts`; the admin secret is taken from
`HASURA_GRAPHQL_ADMIN_SECRET` or `../backend/.env`). The suite therefore runs
fully parallel and passes against an empty database. Specs import
`test`/`expect` from `e2e/support/fixtures.ts` (seeding + fail-on-console-error)
and selector helpers from `e2e/support/locators.ts`.

`auth.setup.ts` signs in once through the UI and stores the session in
`e2e/.auth/user.json`, which every spec reuses; it also pins the locale to
`en-US` so assertions on text do not depend on the test account's saved
language.

`e2e/pwa-update.spec.ts` does not test the dev server, but a copy of the
production build in `dist/pwa`. Run `yarn build` before the suite: without a
build the spec is skipped, and with an old build it tests old code without a
warning.

[e2e/CLAUDE.md](e2e/CLAUDE.md) has the rules for writing and fixing specs.
