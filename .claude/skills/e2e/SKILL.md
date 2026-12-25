---
name: e2e
description: Maintain/extend the frontend Playwright e2e suite. Args:(fix|extend <feature>|audit) [count].
---

# e2e

Maintain the frontend e2e suite: keep it green as the app evolves (`fix`),
grow coverage for new or changed features (`extend`), and find coverage gaps
(`audit`). The specs are the only record of what is covered: list their titles
with `bunx playwright test --list` in `frontend/` (needs no running stack).
**Read [frontend/CLAUDE.md](../../../frontend/CLAUDE.md) and the e2e section of
[frontend/TESTING.md](../../../frontend/TESTING.md) first** — they own the
stack, commands and harness setup.

**Arguments:** `<mode> [args]` — mode is required; if missing or ambiguous,
ask, don't guess.

- `fix` — run the suite, triage every failure, repair or report.
- `extend <feature> [count]` — add coverage for a feature (an app feature name
  or a described case). `count` = how many cases to process this invocation
  (default 1).
- `audit` — compare the app against the test titles and report the gaps; writes
  no files.

## Pre-flight (every invocation)

1. Read the `frontend/e2e/support/` helpers.
2. Verify the stack is up: `curl -sf http://localhost/`,
   `http://localhost/api/hasura/healthz`, `http://localhost/api/internal/health`.
   When `localhost/` fails, start the nginx proxy: `docker compose up -d nginx`
   in `backend/`.
   The frontend dev server intermittently dies on mass file changes (fsevents
   crash) — restart `bun --bun run dev` in `frontend/` before blaming a spec.
   A type or lint error in ANY file (including `e2e/**`) fails every test
   with the vite-plugin-checker message (`e2e/support/checker-overlay.ts`):
   fix that error first; the specs are not at fault.
3. Establish the baseline: `cd frontend && bun run test:e2e`. For `extend` and
   `audit` it must be green before you change anything — if it is not, switch
   to `fix` (or report) first; never build on a red baseline. For `fix`, the
   red baseline is the work item.

## Mode: fix

1. Run the full suite (or the named spec) to collect the failure set.
2. Diagnose each failure from the error and the trace (`--trace on`, the html
   report, the `trace.zip` `*.network` JSONL for hung requests) — not
   guesswork. Then classify:
   - **Test bug / flake** — fix the spec or a shared helper. Prefer extending
     the deflake patterns in `e2e/support/locators.ts` / `analyze.ts` over
     per-spec waits. Reproduce flakes with `--repeat-each=6` (or repeated full
     runs) before the fix and prove the fix the same way.
   - **Intentional app change** — confirm it via `git log` / `git diff` on the
     touched frontend source, then update the spec to assert the new behavior.
   - **App regression** — do NOT code around it: record it as a GitHub issue
     with the repro and the failing test, unless an open issue already covers
     it (see [issue-tracker.md](../../../docs/agents/issue-tracker.md); labels
     `bug` and `needs-triage`), and report it. The human decides.
3. Re-run fixed specs in isolation, then the full suite; `bun --bun run lint`
   and `bun --bun run tsc` clean.

**Done when:** full suite green (or every remaining failure classified as app
regression, with a GitHub issue, and reported).

## Mode: extend

1. Choose the cases: a described case is taken as is. For a feature name,
   compare the feature's source with the specs that touch it and list the
   missing cases, most valuable first.
2. Then run the loop below, one case at a time, `count` cases max.

### The loop (non-negotiable rules)

1. **One case at a time.** Pick it, announce it, finish it (or report it as
   blocked) before touching the next.
2. **Read the page/component source before writing locators.** Follow the
   selector strategy in `e2e/support/locators.ts` (roles, pinned en-US label
   text, the documented CSS hooks). Never invent selectors from screenshots.
3. **Seed all data with the `seed` fixture** (`e2e/support/fixtures.ts`) —
   never depend on pre-existing rows. Entities the test creates through the UI
   must be registered with `seed.track(table, id)` or deleted through the UI
   within the test.
4. **Iterate on the new spec in isolation** until green
   (`bun run test:e2e -- <file>`), then run the **full suite** to catch
   cross-test bleed.
5. **Green must mean something.** Assert the user-visible outcome (row
   appears, value renders, URL changes). Never weaken an assertion, add a
   retry-loop, or `waitForTimeout` your way to green.
6. **App misbehaves?** Handle it as an app regression (see fix mode). Prove a
   failure is pre-existing (baseline run) before attributing it to your
   change.
7. **Selector escalation:** if a field is genuinely unreachable with the
   existing hooks, add a `data-test` attribute to the shared wrapper component
   (matching the existing convention in `src/components/Analyze/`) as a
   separate, minimal change — and flag it in your report.

**Done when (per case):** spec green in isolation AND full suite green,
`bun --bun run lint` and `bun --bun run tsc` clean, gotchas worth keeping
recorded in a comment at the helper or spec, or below if they apply to several
specs.
Report per case: what the spec covers, anything blocked, any app bugs found.

## Mode: audit

Writes no files — the output is a gap report.

1. Enumerate the app surface: routes in `frontend/src/router/routes.ts` (and
   the pages/components they mount) vs the test titles from
   `bunx playwright test --list`. Titles are short: open the spec before you
   report a gap in a feature it touches.
2. Check recent history: `git log --since='3 months ago'` on `frontend/src/` —
   features added or changed without a matching spec change are candidates.
3. Report the gaps, most valuable first, recommending `/e2e extend <feature>`
   for each.

**Done when:** every route and every candidate commit is either matched to a
test or in the delivered report.

## Harness contract

- Import `test`/`expect` from `./support/fixtures`, which provides `seed`
  (auto-cleanup) and fails any test that logs a console error.
- `seed.hierarchy()` builds the full crossing→lot→cultivar→group→plants chain;
  `seed.uid()` / `seed.labelId()` give unique values for names typed into the
  UI. PHOTO attribution values cannot be seeded — only created via UI upload.
- Put selector knowledge in `e2e/support/locators.ts` helpers, not in specs.

## Gotchas (raise the relevant ones while working)

- **Hash router**: all URLs are `/#/...`; modals are routes over the list
  (`/cultivars/:id`, `/:id/edit`, `/new`). List search/tab state is in
  `?s=` / `?tab=`.
- **Entity save shows no toast** — the modal closes and the list re-renders.
  The attribution flow DOES toast (`attributions.add.saved`). Save/validation
  errors appear in a tooltip next to the save button.
- **Dirty modals become persistent**: Esc/backdrop no longer close them, and
  arrow-key row navigation is disabled.
- **Split save button** (`.entity-modal-content-save`): its primary action is
  remembered in sessionStorage; a fresh context defaults to plain Save, but
  within one test a prior "save & print" changes the default.
- **q-select portals**: options render in a body-level `.q-menu`, not inside
  the field (see `selectOption`).
- **Keyboard navigation**: `locator.press()` refocuses the element, which
  resets a q-select's highlighted option. Use `page.keyboard.press()` for
  arrow-key sequences.
- **Auth specs**: use `test.use({ storageState: { cookies: [], origins: [] } })`
  plus `seed.user()` — signing out with the shared session cookie kills every
  parallel spec. Never touch `tester@breedersdb.com` (no password change, no
  delete).
- **fullyParallel**: specs must never share mutable entities or rely on list
  ordering/counts — another worker's rows are visible. Filter lists via `?s=`
  with a seeded unique name before asserting on rows.
- **localStorage prefills**: attribution stepper (form/author/repeat) and
  "new analysis" filters seed themselves from localStorage. Fresh contexts
  start clean; within a test, earlier steps can prefill later ones.
- **Required fields**: `formField()` does not match the label of a required
  field (the label text is `"name *"`). The edit dialog of a recorded value
  always marks its field as required: find the input in `.q-dialog`.
- **Link buttons**: a `q-btn` with `to` has the role `link`, not `button`.
- **Screenshots**: to look at a result, take a screenshot of the element
  (`locator.screenshot()`), not of the full page.
- **Backend schema changes are out of scope** — report them instead.
