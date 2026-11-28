---
name: update-deps
description: Upgrade a service's dependencies. Args:(backend|cloud-function|frontend) [minor|major].
---

# update-deps

Upgrade one service's dependencies. **Read the target service's `CLAUDE.md`
and the root one first** — they own the stack, commands, and test harness.
This skill gives the principles; work out the details (what is outdated, what
must move together, what each release breaks) from the packages, their
changelogs and the code every run, since they change with every release.

**Arguments:** `<service> [level]`

- `service` — `backend` | `cloud-function` | `frontend` (required; if missing/invalid, ask)
- `level` — `minor` (default: within current semver ranges) | `major` (also take major bumps)

## Principles

1. **Upgrade in units.** A unit is the smallest set of packages that must move
   together (a framework and what its declared ranges force, packages released
   in lockstep). Derive the units from the packages' dependency and peer
   ranges, order them so each one's prerequisites come first, and present the
   plan with target versions before changing anything. One task per unit.
2. **The framework is authoritative.** Where a framework or build tool pins
   packages as its own dependencies, upgrade the framework and let its ranges
   decide; leave the packages it pins to it.
3. **Read the changelog for every version you cross** (for framework majors:
   the official upgrade guide), then judge each breaking change against how
   the code actually uses the package. Surface the assessment (a table works
   well).
4. **Green baseline first.** Run the service's full verification on the
   unchanged branch and record pre-existing failures.
5. **Verify each unit with the service's real harness**, the same way CI runs
   it — lint, typecheck, unit, build and e2e/smoke tests as the service has
   them. Trust only a check you saw actually run: confirm the running
   service/container uses the new version, and that a green tool did its work.
6. **Attribute every failure.** Prove whether it is pre-existing (fails on the
   old version too, or is byte-identical to `main`) before blaming the
   upgrade. Rule out environment issues (a dead dev server, a stale
   container or upstream) before reading a failure as a regression. When an
   upgrade breaks a test but not the app, update the test; when it changes app
   behaviour, fix the app.
7. **Keep every lockfile in sync** with its manifest and prove it with a
   frozen-lockfile install for each package manager the service uses (local,
   CI, deploy).
8. **Commit each verified unit, never push.** Work on a new branch off `main`;
   one `[DEPS] …` commit per unit once its verification is green.
9. **Mirror version pins into the deploy repo** (`../breedersdb.com-deploy`)
   when the deployment pins or installs what you changed. Make only the
   needed edits and leave them uncommitted — that repo may hold unrelated
   work.
10. **prettier is one version across the monorepo.** Find every install;
    bumping it anywhere means bumping all of them, each with its own package
    manager. Then run `bun format` and keep its output.
11. **Hold what the runtime fixes.** Types for a runtime (e.g. `@types/node`)
    stay at the oldest runtime major we run on, even under `major`. Flag
    abandoned packages and source changes to the user rather than switching.

## Per service

- **cloud-function** — npm packages; verify with the smoke test (needs the
  backend up). Note runtime paths the smoke test doesn't cover so they get
  checked on the next deploy.
- **backend** — the dependency is the Hasura image tag; a major is a different
  product, so stop and tell the user it's a migration. Verify with metadata
  consistency and the API test suite, and restore the dev setup the test
  runner changes. The deploy repo pins the same tag.
- **frontend** — Quasar is the framework (principle 2). Verify with the full
  set from `frontend/CLAUDE.md`, including the Playwright e2e suite, and check
  by hand what the tests don't reach in a changed area (generated GraphQL
  types, i18n rendering, service worker and sourcemaps in the production
  build).
