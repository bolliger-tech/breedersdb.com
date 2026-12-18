# E2E coverage plan

Durable registry of e2e coverage, maintained by the `e2e` skill
(`.claude/skills/e2e/SKILL.md`). One row per feature; the skill's modes keep
it current: `fix` keeps rows truthful, `extend` works `todo` rows into green
specs, `audit` adds rows for uncovered features.

Statuses: `todo` | `partial` | `done` | `blocked (<reason>)`

Navigation invariant: the app is a hash-route SPA, so a `page.goto` between
two `#/…` routes is a same-document navigation that returns before Vue Router
swapped the view. The `page` fixture (`support/fixtures.ts`) turns those into
real document loads, so a spec may treat every `goto` as a fresh app boot.

## Lists (smoke)

| Feature                              | Status | Spec            |
| ------------------------------------ | ------ | --------------- |
| All 16 entity list pages render rows | done   | `smoke.spec.ts` |

## List table features

Shared `EntityListTable` behavior — test on one representative entity list.
Under `fullyParallel`, pin the row set with a seeded unique name prefix via
`?s=` before asserting on ordering or counts.

| Feature                                | Status | Spec                 | Notes                                                                                                |
| -------------------------------------- | ------ | -------------------- | ---------------------------------------------------------------------------------------------------- |
| Column selector: show/hide columns     | done   | `list-table.spec.ts` | persistence (localStorage) is asserted on a second page, so the first keeps its state for the re-add |
| Sorting via header cells               | done   | `list-table.spec.ts` | seed rows with a shared prefix, filter via `?s=`                                                     |
| Pagination                             | done   | `list-table.spec.ts` | pin `?rowsPerPage=10` in the URL; bottom controls are icon-only (`chevron_right`)                    |
| XLSX export button triggers a download | done   | `list-table.spec.ts` | asserts the download event only — file contents are out of scope                                     |

## Entity CRUD

Per entity: create via AddModal, view, edit, delete, search via `?s=`.
Template-create (`new/:templateId`) where the UI offers it.

| Entity                 | Status | Spec                             | Notes                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| ---------------------- | ------ | -------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Orchards               | done   | `orchards.spec.ts`               | pilot: simplest form                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| Rootstocks             | done   | `rootstocks.spec.ts`             |                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| Graftings              | done   | `graftings.spec.ts`              |                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| Plant rows (`/rows`)   | done   | `plant-rows.spec.ts`             | needs an orchard to select; label id in view + list, search by label id, print offered; a copy (`/rows/new/<id>`) of a disabled row has no disabled date prefilled (#352)                                                                                                                                                                                                                                                                                                                                                                                                                      |
| Crossings              | done   | `crossings.spec.ts`              | mother/father cultivar selects; ancestry cycle rejected by field validation; label id in view + list, search by label id, print offered; lots table shows the lot orchard (#413)                                                                                                                                                                                                                                                                                                                                                                                                               |
| Lots                   | done   | `lots.spec.ts`                   | name segment `\d\d[A-Z]`; crossing + orchard selects; ancestry cycle rejected; label id in view + list, search by label id, print offered; lot picker in `label-id` mode: `L` prefix shown for a short lot id and hidden otherwise, short lot id + unpadded cultivar code + group + plant code resolve, crossing code rejected, malformed id rejected, unknown id reported                                                                                                                                                                                                                     |
| Cultivars              | done   | `cultivars.spec.ts`              | pilot: breeders-cultivar/variety toggle; segment input is a masked q-input ("Breeding name"); label id in view + list, search by label id, print offered; cultivar picker in `label-id` mode: short cultivar id + group code resolve, short plant id resolves with the Plant switch, lot code rejected, unknown id reported; delete blocked by a group shows the translated dependants message (#365); "Auto-fill" takes the next free segment from the lot, editing frees the own segment (#382)                                                                                              |
| Plant groups           | done   | `plant-groups.spec.ts`           | display name clashing with a crossing name rejected before save; plant group picker in `label-id` mode: short group id resolves, Plant switch reads a short id as a plant (switch keeps the typed number until confirmed and clears a not found or disabled error, kept across loads), `#` code looked up as a plant, lot code rejected and not looked up on Continue; group select of a new plant: arrow down cycles through options and create proposals and wraps, enter creates and selects the highlighted proposal (also the only one without options) or selects the highlighted option |
| Plants                 | done   | `plants.spec.ts`                 | no UI delete — Eliminate `#`-prefixes label id; a `#` search auto-switches the list to "All"; a copy (`/plants/new/<id>`) of an eliminated plant has no elimination date prefilled (#352)                                                                                                                                                                                                                                                                                                                                                                                                      |
| Pollen                 | done   | `pollen.spec.ts`                 | label id in view + list, search by label id, print offered                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| Mother plants          | done   | `mother-plants.spec.ts`          | crossing must have matching mother cultivar (see `Seeder.motherPlant`); label id in view + list, search by label id (also digits alone), print offered                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| Attributes             | done   | `attributes.spec.ts`             | one test per data type; ENUM auto-adds an empty option row; RATING has no step input                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| Attribution forms      | done   | `attribution-forms.spec.ts`      | field picker + required flags; drag-reorder not exercised (native HTML5 DnD); the field of a disabled attribute survives a save with position and required flag, is marked, locked and removable in the editor, and is hidden in the preview, list, detail view, template copy and when attributing; enabling the only attribute of a form updates the cached list, detail view and template copy (#375)                                                                                                                                                                                       |
| Users                  | done   | `users.spec.ts`                  | change-password lives in the edit modal (nested dialog); NEVER touch `tester@breedersdb.com`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| Personal access tokens | done   | `personal-access-tokens.spec.ts` | create/revoke through UI; token shown once                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| Attributions (edit)    | done   | `attributions.spec.ts`           | no AddModal — created via attribute flow; test view + edit modal on `/attributions`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |

## Enum ("Selection") attributes

The options editor (`AttributeEnumOptionsInput`) plus everything downstream of
an enum option: recorded values, renames, disabling, Analyze.

| Feature                                                       | Status | Spec                             | Notes                                                                                                                                   |
| ------------------------------------------------------------- | ------ | -------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| Create with a pre-selected and a disabled option              | done   | `attributes.spec.ts`             | enum has no "Default value" field; the view modal's preview starts on the pre-selected option                                           |
| Options editor validation: empty / duplicate / zero options   | done   | `attributes.spec.ts`             | the messages render inline, the modal stays open and nothing is persisted                                                               |
| In-use option: delete blocked + tooltip; add / delete unused  | done   | `attribute-enum-options.spec.ts` | usage comes from `attribution_values.attribute_enum_option_id`                                                                          |
| Rename an in-use option relabels existing attributions        | done   | `attribute-enum-options.spec.ts` | the denormalized `cached_attributions.text_value` follows the rename                                                                    |
| Disable an in-use option: value kept, hidden from new pickers | done   | `attribute-enum-options.spec.ts` | `AttributionInputEnum` keeps a disabled option visible when it is the current value                                                     |
| Pre-selected option is only preset while enabled              | done   | `attribute-enum-options.spec.ts` | a disabled pre-selected option leaves the input empty, no other option is preset (#379)                                                 |
| Edit a recorded value with a disabled option                  | done   | `attribute-enum-options.spec.ts` | the disabled option is still shown in the edit modal, and in the form opened from the toast, which re-inserts all values on save (#379) |
| Edit a recorded selection value                               | done   | `attributions.spec.ts`           | the edit modal's control is a picker, not a text input                                                                                  |
| Editing in the add form keeps the photo note                  | done   | `attributions.spec.ts`           | "Add photo" opens a file chooser (`page.waitForEvent('filechooser')`); the list shows the note as a "Show" button                       |
| Analyze: enum as a result column and as a filter rule         | done   | `analyze-results.spec.ts`        | the term control is a picker (`selectFilterTerm`); its GraphQL variable is `citext`, not `String`                                       |

## Entity view details

View-modal content beyond the plain field table — currently only asserted
implicitly (modal opens) by the CRUD specs.

| Feature                                                                                 | Status | Spec                        | Notes                                                                                                                               |
| --------------------------------------------------------------------------------------- | ------ | --------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| Attributions render on an entity view modal (incl. photo)                               | done   | `entity-view.spec.ts`       | photo via UI upload — use `uploadPhoto()` (waits for the preview; saving earlier drops the value); gallery class is `.q-scrollarea` |
| Related-entity tables on view modals                                                    | done   | `entity-view.spec.ts`       | plant rows repeat the group name — pin the group row via its drill-down `a[href]`                                                   |
| Related-entity table layout (short cells one line, free text wraps, h-scroll)           | done   | `entity-view.spec.ts`       | 375px viewport; layout measured with `expect.poll` (Range client rects for line count)                                              |
| Attachments: upload, entity view link, download headers, >16 MB rejected, analyze link  | done   | `attachments.spec.ts`       | ATTACHMENT values can be seeded with any `<sha256>.<ext>` (file need not exist) when only rendering is checked                      |
| Cultivar pedigree dialog: 2 generations, load on demand, ancestor link, parents unknown | done   | `cultivar-pedigree.spec.ts` | seed ancestors via `seed.crossing({ motherCultivarId, fatherCultivarId })`; load via the "Show parents of <name>" button            |

## Attribution flow (`/{cultivars,plants,groups,lots}/attribute`)

| Feature                                                             | Status | Spec                                   | Notes                                                                                                                                                                                                                                                                                    |
| ------------------------------------------------------------------- | ------ | -------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Full stepper on cultivars: all input types, save, toast             | done   | `attribute-flow-cultivars.spec.ts`     | preseed picker mode via localStorage (`__q_strn\|name`) — QR default breaks headless                                                                                                                                                                                                     |
| Force-save dialog when required fields empty                        | done   | `attribute-flow-cultivars.spec.ts`     | dialog only fires when some value is set — all-empty shows a no-data notification                                                                                                                                                                                                        |
| Repeat mode (`?repeat=`) keeps form open                            | done   | `attribute-flow-cultivars.spec.ts`     | on reaching the target the flow returns to the entity picker                                                                                                                                                                                                                             |
| Ad-hoc extra attribute (AttributionAddFormAddInput)                 | done   | `attribute-flow-cultivars.spec.ts`     |                                                                                                                                                                                                                                                                                          |
| Slim happy-path on plants, groups, lots                             | done   | `attribute-flow-slim.spec.ts`          | group step-4 heading shows the generated `G…` label id, not the display name                                                                                                                                                                                                             |
| `walkToForm` preseeds the picker mode                               | done   | `support/attribute-flow.ts`            | `addInitScript` only applies to a fresh document — the `page` fixture makes every goto one                                                                                                                                                                                               |
| Cardinality unique-block: disabled input + hint                     | done   | `attribute-cardinality.spec.ts`        | blocked inputs are `inert` + `aria-disabled` — `toBeDisabled()` works on them                                                                                                                                                                                                            |
| Cardinality unique-replace: hint, old value replaced                | done   | `attribute-cardinality.spec.ts`        | the hint refetches after save (re-pick the entity)                                                                                                                                                                                                                                       |
| Switch to unique rejected while duplicates exist                    | done   | `attribute-cardinality.spec.ts`        | the form checks `attributes.duplicated_entities_count` before saving and shows a translated inline error (Hasura hides the trigger message in production)                                                                                                                                |
| Unique attribute filled twice in one form blocks the save           | done   | `attribute-cardinality.spec.ts`        | inline error on each filled field + save tooltip, nothing is saved                                                                                                                                                                                                                       |
| NA toggle on every data type, saved, shown as NA                    | done   | `attribution-not-attributable.spec.ts` | the toggle is a button named "Not assessable" with `aria-pressed`; NA shows in the list's value chip and the entity view; check all rows in one list load (`?tab=cultivars&s=<cultivar>`): a goto per attribute is an app boot each and took the test past its timeout under load (#405) |
| NA clears the input, off gives an empty input, a value turns NA off | done   | `attribution-not-attributable.spec.ts` |                                                                                                                                                                                                                                                                                          |
| Required field set to NA saves without force-save dialog            | done   | `attribution-not-attributable.spec.ts` | `formField` can't match a required label (`name *`)                                                                                                                                                                                                                                      |
| NA asks for a reason: saved as text note, or none if left empty     | done   | `attribution-not-attributable.spec.ts` | the reason is the text note input ("Note"); blurring it empty closes it                                                                                                                                                                                                                  |
| NA and cardinality: block, replace, filled twice in one form        | done   | `attribution-not-attributable.spec.ts` | a recorded NA shows in the locked input as the pressed (disabled) NA toggle; the unlocked replace hint names it “NA” (also for photos)                                                                                                                                                   |
| Edit dialog: value → NA and NA → value, the note stays              | done   | `attribution-not-attributable.spec.ts` | seeded values take `textNote`; the edit dialog's label is `name *`, so the toggle is found in `.q-dialog`                                                                                                                                                                                |
| Cardinality hint on unique attributes not yet filled                | done   | `attribute-cardinality.spec.ts`        | block + replace text, none on repeatable, per attribute in edit mode, loading and failed hints (check request held / answered with an error via `page.route`)                                                                                                                            |

## Analyze (`/{cultivars,plants,groups,lots}/analyze`)

Filter _logic_ is unit-tested (filterToQuery etc.) — e2e covers integration.

| Feature                                                                          | Status | Spec                               | Notes                                                                                                     |
| -------------------------------------------------------------------------------- | ------ | ---------------------------------- | --------------------------------------------------------------------------------------------------------- |
| Saved-analyses index: list/create/open/delete                                    | done   | `analyze-index.spec.ts`            | header actions live in a q-fab titled "More"                                                              |
| Build filter in UI → assert `[data-test="query"]`/`"variables"`                  | done   | `analyze-filter.spec.ts`           | wait for networkidle before clicking the add-fab — async loads re-render the tree and drop its open state |
| TESTING.md case 1–3: name / attribution filter excl./non-excl.                   | done   | `analyze-results.spec.ts`          | pin the result set with a shared-lot name-prefix rule — inclusive mode matches every cultivar in the DB   |
| TESTING.md case 4–6: attribution values render, column filter                    | done   | `analyze-results.spec.ts`          | add columns via exact option label — every attribute also has Count/Max/… variants                        |
| TESTING.md case 7: aggregation columns (count/min/max/mean/…)                    | done   | `analyze-results.spec.ts`          | FLOAT 0.1+0.9: count 2, max .9, min .1, mean/median .5, population SD .4                                  |
| TESTING.md case 8: group + plant attributions roll up                            | done   | `analyze-results.spec.ts`          |                                                                                                           |
| Rename / duplicate / note / add-columns-from-form                                | done   | `analyze-manage.spec.ts`           | the Add Column menu stays open under the columns-from-form dialog — scope picks to the newest `.q-menu`   |
| NA shown as NA; `is NA` / `is not NA`; value, empty and not empty never match NA | done   | `analyze-not-attributable.spec.ts` | seed NA with `{ attributeId, notAttributable: true }`; "empty" = the include-without-attributions toggle  |

## Auth & account

Run without the shared storage state (`test.use({ storageState: { cookies: [], origins: [] } })`)
and with a user from `seed.user()` — signing out with the shared session cookie
would kill every parallel spec.

| Feature                                        | Status | Spec           | Notes                                                                                       |
| ---------------------------------------------- | ------ | -------------- | ------------------------------------------------------------------------------------------- |
| Sign-in: wrong + correct credentials           | done   | `auth.spec.ts` |                                                                                             |
| Sign-out                                       | done   | `auth.spec.ts` |                                                                                             |
| Forgot-password form (submit path only)        | done   | `auth.spec.ts` | no SMTP assertion                                                                           |
| Auth guard: unauthenticated → `/sign-in`       | done   | `auth.spec.ts` |                                                                                             |
| Reset-password page: invalid token shows error | done   | `auth.spec.ts` | `?token=bogus` → 401 message; q-btn with `to` renders as a link (role `link`, not `button`) |

## Misc pages

| Feature                              | Status | Spec                 | Notes                                                                                                                                      |
| ------------------------------------ | ------ | -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| `/plants/eliminate` stepper          | done   | `misc-pages.spec.ts` | preseed picker to label-id mode (QR default breaks headless); local elimination date after midnight via `page.clock` + `timezoneId` (#353) |
| `/settings` renders                  | done   | `misc-pages.spec.ts` | printer settings mostly read-only                                                                                                          |
| `/info` renders version + user email | done   | `misc-pages.spec.ts` |                                                                                                                                            |
| 404 catch-all                        | done   | `misc-pages.spec.ts` |                                                                                                                                            |

## Explicitly out of scope

`/plants/plant` (WIP stub), `/dev/*` playgrounds, print-bridge printing, QR
camera scanning, reset-password e-mail round trip, XLSX export file contents.

## App bugs found by the loop

None open.

## PWA

Runs against a copy of the production build (`dist/pwa`) on its own origin;
skipped without a build. The spec itself needs no backend, but like every
spec it runs after the suite's global setup.

| Feature                                  | Status | Spec                 | Notes                                         |
| ---------------------------------------- | ------ | -------------------- | --------------------------------------------- |
| No update notification on first install  | done   | `pwa-update.spec.ts` |                                               |
| Deployed update is offered and activated | done   | `pwa-update.spec.ts` | a byte change in `sw.js` simulates the deploy |
