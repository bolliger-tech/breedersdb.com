---
name: update-deps
description: Upgrade a service's dependencies. Args:(backend|cloud-function|frontend) [minor|major].
---

# update-deps

Upgrade one service's dependencies. **Read the target service's `CLAUDE.md`
first** ([backend](../../../backend/CLAUDE.md), [cloud-function](../../../cloud-function/CLAUDE.md),
[frontend](../../../frontend/CLAUDE.md), and the root) — it owns the stack,
commands, and test-runner mechanics. This skill adds only the process,
verification, and non-obvious gotchas; it deliberately names _what_ to do and
defers _how_ to those docs, so it survives stack changes.

**Arguments:** `<service> [level]`

- `service` — `backend` | `cloud-function` | `frontend` (required; if missing/invalid, ask)
- `level` — `minor` (default: within current semver ranges) | `major` (also take major bumps)

## Non-negotiable rules (all services)

1. **One unit at a time.** A unit is one package/version — unless the service section defines groups of packages that must move together (frontend). Never batch unrelated packages.
2. **Read the changelog for every version you cross, then judge impact against how the code actually uses the package** before applying. Surface breaking changes to the user (a table works well).
3. **Verify after each bump with the service's real test harness**, not just a typecheck.
4. **Commit each verified unit, never push.** Work on a new branch off `main`; one commit per unit, once its verification is green (`[DEPS] …`). In the deploy repo make only the needed edits and don't commit — it may hold unrelated uncommitted work.
5. On a test failure, **prove whether it is pre-existing** (fails on the pre-upgrade version too, or is byte-identical to `main`) before blaming the upgrade. Report the attribution.
6. Track progress with a task list (one task per package/version).
7. **prettier: every install in the monorepo must be the same version.** Find them all (`fd -t f package.json -E node_modules -x rg -H '"prettier"' {}`; currently root, `backend/tests`, `cloud-function`, `frontend`). When bumping prettier anywhere, bump every one of them to that version in the same change, each with its own package manager, regardless of which service you were asked to update. The root copy is what `bun format` and the pre-commit hook run, so then run `bun format` and keep any reformatting it produces.

---

## service: cloud-function

1. List outdated packages; pick targets by level (`minor` = within range, `major` = latest).
2. Bring the stack up with file-watching enabled so a `package.json` bump rebuilds the container automatically (per CLAUDE.md). The smoke test runs through nginx→Hasura, so the backend must be up too.
3. Establish a **green baseline**: run the smoke test (CLAUDE.md) before changing anything.
4. Per package: read the changelog, grep `src/` for the import and judge exposure, apply the bump, typecheck. Then **wait for the watched container to finish rebuilding with the new version** — otherwise you test the stale build — and run the smoke test again (CLAUDE.md, seeded dev user), requiring it to pass.
5. Stop the watcher when done.

**Gotchas / judgment (raise the relevant ones):**

- The smoke test prompts for credentials; pipe empty lines (`printf '\n\n' | ./dev/test.sh`) to use the seeded dev user. It exercises every runtime dep: **functions-framework**, **jose** (password-reset JWT), **nodemailer** (reset mail read back from mailpit), **sharp** and **@google-cloud/storage** (image upload + uncached resize against fake-gcs). It does not cover image pruning or real-GCS auth (dev uses the emulator without credentials) — flag storage/google-auth-library changes for a check on the next deploy.
- If the container is _recreated_ (e.g. `docker compose up` after it was stopped) and gets a new IP, nginx keeps the stale upstream and `/api/assets` returns **502** while GraphQL still works (Hasura re-resolves). Restart the `nginx` container — it's not an upgrade regression.
- To confirm the rebuild finished, read the version from `/app/node_modules/<pkg>/package.json` inside the container (`require('<pkg>/package.json')` fails for packages with an `exports` map, e.g. sharp).
- **prettier**: bump every install in the repo to the same version (rule 7).
- **@types/node**: hold at the container runtime's major even under `major`, unless the runtime is bumped too.
- **typescript** major (native `tsgo`): drop-in here (we only run `tsc` via scripts); platform binaries ship in the lockfile, so no pipeline change.

---

## service: backend

The "dependency" is the Hasura image tag in `backend/docker-compose.yaml` — no package manager.

1. Pick the target: `minor` = latest `v2.x`. `major` = Hasura v3, which is a **different product, not a drop-in** — stop and tell the user it's a migration.
2. **Read the release notes for every version between current and target**, and judge each breaking change against _our_ metadata. Surface the assessment.
3. Bump the tag, recreate on the new image, and run the metadata/migrate apply sequence from CLAUDE.md; require **metadata consistent**.
4. Run the API test suite (CLAUDE.md). **Gotcha:** the runner leaves the live Hasura pointed at the _test_ DB — afterwards restore it to the dev DB and re-apply metadata.
5. Attribute any failure per rule 5 (re-run on the old tag, then restore).
6. **Always also bump the Ansible pin** (below).

**Always: update Ansible.** In the sibling repo `../breedersdb.com-deploy`, set `hasura_version` in `ansible/playbook.yaml` to the same tag (single source of truth for the Cloud Run deploy). That repo may hold unrelated uncommitted changes — make only the version edit and don't commit (rule 4).

---

## service: frontend

**Quasar is authoritative.** `@quasar/app-vite` pins the build stack (vite,
`@vitejs/plugin-vue`, esbuild/rolldown, sass) as its own dependencies and sets
peer floors for `vue`, `vue-router`, `typescript` and `workbox-build`; the
vitest app extension pins vitest and happy-dom. So upgrade Quasar first, then
let its declared ranges decide what else must move, and work outward from there.
Never bump a package Quasar pins (vite, `@vitejs/plugin-vue`, sass…) on its own
or add it as a direct dependency to override Quasar.

### Units, in order

Work through these groups top to bottom; each group is one unit (split it
further if its changelogs look risky). Drop packages that aren't outdated.

| #   | Unit              | Packages                                                                                                                                         |
| --- | ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| 1   | Quasar core       | `quasar`, `@quasar/extras`, `@quasar/app-vite`, `@quasar/cli` — plus whatever the new app-vite forces (see below)                                |
| 2   | Quasar test ext   | `@quasar/quasar-app-extension-testing-unit-vitest` + the `vitest` / `@vue/test-utils` its peer range requires (if not already in 1)              |
| 3   | Vue               | `vue`, `vue-router` (if not already in 1), `@vue/test-utils`                                                                                     |
| 4   | Type checking     | `typescript`, `vue-tsc`, `vue-component-type-helpers`, `vite-plugin-checker`, `type-fest`, `@types/node`                                         |
| 5   | Lint              | `eslint`, `@eslint/js`, `eslint-plugin-vue`, `@vue/eslint-config-typescript`, `@vue/eslint-config-prettier`, `eslint-config-prettier`, `globals` |
| 6   | GraphQL           | `@urql/vue`, `@urql/exchange-*` (together); then `gql.tada` + `@0no-co/graphqlsp` (together)                                                     |
| 7   | i18n              | `vue-i18n` + `@intlify/unplugin-vue-i18n`                                                                                                        |
| 8   | Sentry            | `@sentry/vue`, then `@sentry/cli`                                                                                                                |
| 9   | PWA               | all `workbox-*` to the same version                                                                                                              |
| 10  | Remaining singles | everything else, one package each (`@playwright/test`, `autoprefixer`, `register-service-worker`, `blueimp-load-image` + its types, …)           |

Unit 1 pulls in more than its peer ranges show. Check each, and move what it
forces into unit 1:

- the vitest extension's `api.compatibleWith('@quasar/app-vite', …)` in its
  `src/index.*` — v1 refuses app-vite ≥ 2.4, so the extension (and the vitest
  it requires) moves with app-vite;
- `vue-router`'s own `vue` peer floor, so `vue` may move too;
- types shipped by the new build stack (e.g. `@vitejs/plugin-vue`) can need a
  newer `typescript`, and a newer `typescript` can push `vue-tsc` over the heap
  limit — take the smallest step that makes `tsc` pass (2026-11: TS 5.9 +
  vue-tsc 3 for app-vite 3).

### Steps

1. List outdated packages; pick targets by level. For unit 1, also read the
   target app-vite's `dependencies`/`peerDependencies` (`npm view
@quasar/app-vite@<v> dependencies peerDependencies`) and those of the vitest
   app extension — they decide what units 2–4 must reach. For companion tooling
   versions (eslint, vue-tsc, typescript, checker), the `create-quasar`
   app-vite TypeScript template for that Quasar release is the reference.
   Present the unit plan with versions to the user before changing anything.
2. Bring up the backend and the cloud-function (root CLAUDE.md setup order),
   then the frontend dev server.
3. Establish a **green baseline** on the unchanged branch, recording any
   pre-existing failure: `lint`, `tsc`, unit tests (single pass), production
   build, and the Playwright e2e suite (`frontend/CLAUDE.md` has each command
   and which runner — bun or yarn — to use). Run `tsc` the way CI does
   (`yarn tsc --skipLibCheck`, i.e. node) — see gotchas.
4. Per unit: read the changelogs (for app-vite/cli majors: the official
   upgrade guide), grep `src/`, `src-pwa/`, `quasar.config.ts`, `e2e/` and the
   config files for how each package is used, and surface breaking changes.
   Apply the bump so **both lockfiles** stay in sync — `bun.lockb` (local) and
   `yarn.lock` (CI and the deploy install with yarn): install with yarn (also
   in `src-pwa/`), then `bun install --lockfile-only`, and prove both with a
   `--frozen-lockfile` install. Never let bun and yarn both write
   `node_modules` — the mixed tree matches neither lockfile (seen: a stale
   `@vue/compiler-core` crashing vue-tsc). Then rerun the full baseline set.
   Add per unit:
   - Quasar core: let `postinstall` (`quasar prepare`) regenerate `.quasar/`,
     and apply any `quasar.config.ts` / `src-pwa/` changes the upgrade guide
     names.
   - GraphQL: regenerate gql.tada output and review the diff of the generated
     file.
   - i18n: check the language switcher and a de-CH page render.
   - PWA / Sentry: confirm the production build still emits the service worker
     / hidden sourcemaps (`dist/pwa`).
5. Restart the dev server after every install before running e2e (see gotchas),
   and stop it when done.

**Gotchas / judgment (raise the relevant ones):**

- **`bun --bun run tsc` can exit 0 without checking anything** (seen when
  vue-tsc ran out of memory). Trust only `yarn tsc --skipLibCheck`. vue-tsc
  peaks near node's default 4 GB heap (gql.tada types), so a bump can tip it
  into an OOM crash; prefer a vue-tsc that fits over raising the heap in CI.
- The editor's GraphQL plugin regenerates `src/graphql-env.d.ts` from the live
  dev DB. If that DB carries another branch's migrations, the file shows up as
  modified — revert it, it is not part of the upgrade.
- Quasar UI changes break e2e locators without breaking the app (q-date day
  buttons got full accessible names, pagination uses an en dash). Update the
  spec — but first rule out a real regression: Quasar also changed render
  order (field label before the input, unkeyed), which made our EntitySelect
  recreate its input mid-typing. Async-filter selects (e.g. Plant label ID)
  are the canary; check them by hand if e2e is unclear.
- The dev server dies with an fsevents assertion (SIGABRT) when many files
  under `frontend/` change at once — every install does that. Check it responds
  and restart it before reading an e2e failure as a regression.
- A type error anywhere (including `e2e/**`) shows the vite-plugin-checker
  overlay, which **blocks all clicks** in e2e — a whole-suite e2e failure after
  a bump usually means `tsc` is red, not that the app broke.
- `@quasar/cli` and `@quasar/app-vite` both install a `quasar` bin; yarn links
  app-vite's, which lacks `serve`. Re-check after bumping either (the e2e CI
  workflow calls the cli bin directly).
- `@types/node`: hold at the oldest Node major we run on (local, CI runner,
  `.nvmrc`, build target in `quasar.config.ts`) even under `major`.
- `typescript`: only as far as `vue-tsc` and app-vite's peer range support;
  `vue-tsc` majors move with Vue's language tools, so keep
  `vue-component-type-helpers` on the same version.
- `xlsx`: the npm package is abandoned at 0.18.5 (SheetJS now publishes only
  from its own CDN) and `outdated` won't show newer versions. Don't switch the
  source silently — flag it to the user.
- **prettier**: bump every install in the repo to the same version (rule 7).
