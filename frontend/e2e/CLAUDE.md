# CLAUDE.md — E2e tests

[TESTING.md](../TESTING.md) describes the stack, the commands and the setup. The specs are the only record of what is covered: list them with `bunx playwright test --list` in `frontend/`.

## Writing specs

- Read the source of the page or component before you write locators. Reuse the helpers in [support/](support/), and put new selector knowledge there, not in the spec. If a field is unreachable, add a `data-test` attribute to the shared component.
- Seed all data with the `seed` fixture. Register entities that the test creates through the UI with `seed.track(table, id)`, or delete them in the test.
- Tests run in parallel against one database: rows of other workers are visible. Never share mutable entities or assert on list order or counts. Filter lists with `?s=<unique seeded name>` first.
- Assert the outcome that the user sees. Fix a flaky test in the shared helper, not with retries, `waitForTimeout` or a weaker assertion in the spec.
- Run the new or changed spec alone, then the full suite.

## Failing tests

- Find the cause in the error and the trace (`--trace on`) before you change a spec. Update the spec only if the app changed on purpose.
- If the app is wrong, never adapt the test to it. Fix the app if your change caused it. Otherwise report it and record it as a GitHub issue (see [issue-tracker.md](../../docs/agents/issue-tracker.md)), unless an open issue covers it.
- Reproduce a flaky test with `--repeat-each=6`, and prove the fix the same way.
- If `http://localhost/` does not respond, check nginx (`docker compose up -d nginx` in `backend/`) and the dev server, which can crash when many files change at once.

## Gotchas

- **Signing out** ends the session that all specs share. Specs that sign out or change an account use an empty `storageState` and `seed.user()` (see `auth.spec.ts`). Never change or delete `tester@breedersdb.com`.
- **Edited modals** ignore Esc, clicks on the backdrop and the arrow keys for the next entity.
- **Stored state**: the attribution stepper and new analyses prefill from browser storage, and the split save button remembers its last action. A test starts clean, but its earlier steps affect later ones.
- **Arrow keys in a q-select**: use `page.keyboard.press()`. `locator.press()` focuses the field again, which resets the highlighted option.
- **Required fields**: `formField()` does not match their label (`"name *"`). The edit dialog of a recorded value always marks its field as required: find the input in `.q-dialog`.
- **Link buttons**: a `q-btn` with `to` has the role `link`, not `button`.
