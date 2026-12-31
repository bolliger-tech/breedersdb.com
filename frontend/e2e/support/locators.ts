import { expect, type Locator, type Page } from '@playwright/test';

// The app has almost no test ids. These helpers encode the few stable DOM
// facts (see BaseInputLabel.vue, EntityModalContentSave.vue, EntityListTable):
// keep all selector knowledge here instead of repeating it in specs.

export const escapeRegExp = (s: string) =>
  s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// QSelect's default input-debounce: typing into a use-input q-select schedules
// its @filter this far in the future. Picking an option before that timer fires
// leaves the filter pending, and QSelect re-opens the menu when a filter
// resolves while the menu is already closed - the reopened menu then swallows
// the next click. There is no DOM signal for "a filter is pending", so callers
// that type into a q-select must wait the window out.
const INPUT_DEBOUNCE_MS = 500;

export async function waitForInputDebounce(page: Page): Promise<void> {
  await page.waitForTimeout(INPUT_DEBOUNCE_MS + 100);
}

// A form field wrapper (.entity-label from BaseInputLabel) by its label text.
// Returns the wrapper; chain .locator('input') / .locator('textarea') or use
// the q-select helpers below. Labels are stable because the locale is pinned
// to en-US by auth.setup.ts. The bold label row may carry an explainer icon
// (material ligature "help"), so the match is anchored manually instead of
// using { exact: true }.
export function formField(page: Page | Locator, label: string): Locator {
  return page.locator('.entity-label').filter({
    has: pageOf(page)
      .locator('div.text-weight-bold')
      .filter({
        hasText: new RegExp(`^${escapeRegExp(label)}[\\s\\u00a0]*(help)?$`),
      }),
  });
}

export async function expectLocked(
  input: Locator,
  value: string,
): Promise<void> {
  await expect(input).toHaveValue(value);
  await expect(input).toBeDisabled();
}

function pageOf(scope: Page | Locator): Page {
  return 'page' in scope ? scope.page() : scope;
}

// Fill a q-select by typing (EntitySelect is use-input) and picking from the
// portal menu (Quasar renders the options list at body level, outside the
// field).
export async function selectOption(
  page: Page,
  field: Locator,
  option: string | RegExp,
  // pickers that clear themselves after a pick (e.g. the attribution form's
  // "Add Field") never show the selected label — pass { resets: true } there
  opts: { resets?: boolean } = {},
): Promise<void> {
  const input = field.locator('input:not([readonly])').first();
  const menu = page.locator('.q-menu');
  const options = menu.locator('[role="option"]');
  await field.locator('.q-field__control').first().click();
  if (typeof option === 'string') {
    await input.fill(option);
    // Wait out the debounce, then assert the @filter has been applied, i.e.
    // every listed option matches the typed text. The assertion alone is not
    // enough: when the unfiltered list already satisfies it - a near-empty
    // database, as in CI, where the seeded entity is the only one - it passes
    // inside the debounce window and the pick races the pending filter.
    await waitForInputDebounce(page);
    await expect(async () => {
      const texts = await options.allTextContents();
      expect(texts.length).toBeGreaterThan(0);
      for (const text of texts) expect(text).toContain(option);
    }).toPass();
  }
  await options.filter({ hasText: option }).first().click();
  // Postcondition: menu gone, pick stuck (EntitySelect is fill-input, so the
  // input shows the selected label after the popup closed).
  await expect(menu).toHaveCount(0);
  if (!opts.resets) {
    await expect(input).toHaveValue(
      typeof option === 'string' ? new RegExp(escapeRegExp(option)) : option,
    );
  }
}

export async function expectNotLoading(scope: Page | Locator): Promise<void> {
  await expect(scope.locator('.q-spinner')).toHaveCount(0);
}

// The save control in entity modals: a plain button, or the main section of a
// split dropdown when print / new-from-template actions exist. Both expose
// role=button named "Save" in a fresh browser context (the split button's
// primary action defaults to plain save).
export function saveButton(scope: Page | Locator): Locator {
  return scope.getByRole('button', { name: 'Save', exact: true });
}

// Save an entity modal; pass a dialog Locator instead of the Page to target
// a specific dialog (e.g. the analyze name dialog). The spinner wait covers
// the queries a validator depends on, not the validator itself: until
// PlantGroupNameSegmentInput's cultivar query lands, its uniqueness check is
// scoped to `cultivar_id: -1` and passes vacuously. The name input's 300ms
// QInput debounce is deliberately not waited out - no query is running yet,
// so nothing spins - and clicking into that window is what exercises the
// save-during-validation race.
export async function save(scope: Page | Locator): Promise<void> {
  const dialog = 'page' in scope ? scope : scope.locator('.q-dialog');
  await expectNotLoading(dialog);
  await saveButton(scope).click();
}

// The confirmation opens on top of the entity's modal, whose button can have
// the same name.
export async function confirmDialog(
  page: Page,
  buttonName: 'Delete' | 'Eliminate',
): Promise<void> {
  await page
    .locator('.q-dialog')
    .last()
    .getByRole('button', { name: buttonName, exact: true })
    .click();
}

// Entity saves show no toast - the dialog closing is the success signal (this
// also covers the delete confirmation).
export async function expectDialogClosed(page: Page): Promise<void> {
  await expect(page.locator('.q-dialog')).toHaveCount(0);
}

// page.goto loads a fresh document (see fixtures.ts), which empties the query
// cache. A hash change keeps it.
export async function navigateInApp(page: Page, path: string): Promise<void> {
  await page.evaluate((hash) => {
    window.location.hash = hash;
  }, path);
}

// A row of the entity list table containing the given text.
export function listRow(page: Page, text: string | RegExp): Locator {
  return page.locator('.entity-list-table tbody tr').filter({ hasText: text });
}

// Assert a list row is gone after a delete. The goto loads a fresh document
// (see fixtures.ts), so the in-memory list cannot mask the deletion — but an
// empty row count is also true while that document is still booting, so wait
// for its list query to land before asserting.
export async function expectRowGone(
  page: Page,
  listUrl: string,
  text: string | RegExp,
): Promise<void> {
  await page.goto(listUrl);
  await page.waitForLoadState('networkidle');
  await expect(listRow(page, text)).toHaveCount(0);
}

// The rows of a sortable list (BaseSortableListItem) in an entity modal. In the
// attribution form editor: the attribute select, an icon-only delete button,
// the required checkbox and, for a disabled attribute, a "Disabled" badge,
// ordered by priority.
export function sortableRows(page: Page): Locator {
  return page.locator('.q-dialog .base-sortable-list-item');
}

// The input of a form field row that shows the name of the picked attribute.
export function formFieldAttributeInput(row: Locator): Locator {
  return row.locator('.q-select input');
}

// One row of the enum options editor (AttributeEnumOptionsInput renders every
// option as a BaseSortableListItem: the label input, a delete button and the
// "Pre-selected" / "Disabled" checkboxes in the after-slot). Rows are ordered
// by the option's position.
export function optionRow(page: Page, index: number): Locator {
  return sortableRows(page).nth(index);
}

// The icon-only delete button of an enum option row (disabled while the option
// is used by an attribution) or of a form field row.
export function rowDeleteButton(row: Locator): Locator {
  return row.getByRole('button').filter({ hasText: 'delete_outline' });
}

// The list shows the label ID and finds the entity by it (in lower case), and
// the view shows the label ID and offers printing.
export async function expectLabelIdShownSearchableAndPrintable(
  page: Page,
  listPath: string,
  rowName: string,
  labelId: string,
) {
  await page.goto(`${listPath}?s=${encodeURIComponent(labelId.toLowerCase())}`);
  await expect(listRow(page, rowName)).toHaveCount(1);
  await expect(listRow(page, rowName)).toContainText(labelId);

  await listRow(page, rowName).click();
  const dialog = page.locator('.q-dialog');
  await expect(
    dialog.getByRole('row').filter({ hasText: 'Label ID' }).first(),
  ).toContainText(labelId);
  await expect(
    dialog.getByRole('button', { name: 'Print', exact: true }),
  ).toBeVisible();
}

// The q-select option or plant group proposal highlighted by the arrow keys.
// The focus stays in the input, so the highlight is a class, not :focus.
export function highlightedMenuItem(page: Page): Locator {
  return page.locator('.q-menu .q-manual-focusable--focused');
}

const PLANT_GROUP_PROPOSAL_ID_PREFIX = 'plant-group-select-';

// The "Create" proposals of the plant group select, below its options.
export function plantGroupProposals(page: Page): Locator {
  return page.locator(`.q-menu [id^="${PLANT_GROUP_PROPOSAL_ID_PREFIX}"]`);
}

// The display name of the plant group a proposal creates.
export async function proposedPlantGroupName(
  proposal: Locator,
): Promise<string> {
  const id = await proposal.getAttribute('id');
  return (id ?? '').slice(PLANT_GROUP_PROPOSAL_ID_PREFIX.length);
}
