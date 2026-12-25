import { expect, type Locator, type Page } from '@playwright/test';
import {
  escapeRegExp,
  expectDialogClosed,
  formField,
  save,
  waitForInputDebounce,
} from './locators';

// Helpers for the analyze filter UI. The rule selects are raw q-selects with
// inline labels (no BaseInputLabel wrapper), so the formField helper does not
// apply here.

// Wait until the analyze page is interactive: every initial GraphQL load
// re-renders the filter tree and silently discards the add-fab's open state.
export async function openAnalyzePage(page: Page, path: string): Promise<void> {
  await page.goto(path);
  await page.waitForLoadState('networkidle');
}

// Fill and submit the "Save as …" / rename / duplicate name dialog.
export async function saveNameDialog(page: Page, name: string): Promise<void> {
  const dialog = page.locator('.q-dialog');
  await formField(dialog, 'Name').locator('input').fill(name);
  await save(dialog);
  await expectDialogClosed(page);
}

// Add a rule to a filter tree and fill its column / operator / term.
// `column` must narrow the option list to exactly one match (e.g.
// "Cultivar > Name" or an attribute's unique name). `section` 0 is the base
// filter (table rows), 1 the attribution filter (cell values).
export async function addFilterRule(
  page: Page,
  section: 0 | 1,
  column: string,
  operator: string | RegExp,
  term?: string,
): Promise<void> {
  await (await searchFilterColumn(page, section, column)).click();
  await expect(page.locator('.q-menu')).toHaveCount(0);

  await selectFilterOperator(page, operator);

  if (term !== undefined) {
    await page.getByLabel('Value', { exact: true }).last().fill(term);
  }
}

// Add a rule and type `column` into its column picker. Returns the one
// matching option without picking it, so the spec can inspect it first.
export async function searchFilterColumn(
  page: Page,
  section: 0 | 1,
  column: string,
): Promise<Locator> {
  const options = await searchFilterColumns(page, section, column);
  await expect(options).toHaveCount(1);
  return options;
}

// Add a rule and type `search` into its column picker. Returns all options
// once the (debounced) filter has narrowed the list to them.
export async function searchFilterColumns(
  page: Page,
  section: 0 | 1,
  search: string,
): Promise<Locator> {
  // the data-test attribute sits on the q-fab wrapper, the toggle is inside;
  // only the two root fabs carry the --root class
  const addFab = page
    .locator(
      '[data-test="analyze-filter-node__action-btn"].analyze-filter-node__action-btn--root',
    )
    .nth(section);
  await addFab.getByRole('button').first().click();
  await expect(addFab).toHaveClass(/q-fab--opened/);
  await addFab
    .locator('[data-test="analyze-filter-node__action-btn-and"]')
    .click();

  // exact accessible names — a bare hasText 'Column' would also match the
  // result table's "Add Column" selector
  const columnInput = page
    .getByRole('combobox', { name: 'Column', exact: true })
    .last();
  await columnInput.click();
  await columnInput.fill(search);
  const options = page.locator('.q-menu [role="option"]');
  await expect(async () => {
    const texts = await options.allTextContents();
    expect(texts.length).toBeGreaterThan(0);
    // the option renders the ` > ` with non-breaking spaces
    for (const text of texts)
      expect(text.replace(/\s+/g, ' ')).toContain(search);
  }).toPass();
  return options;
}

// Pick the operator of the last filter rule.
export async function selectFilterOperator(
  page: Page,
  operator: string | RegExp,
): Promise<void> {
  await page
    .getByRole('combobox', { name: 'Operator', exact: true })
    .last()
    .click();
  await page
    .locator('.q-menu [role="option"]')
    .filter({
      hasText:
        typeof operator === 'string'
          ? new RegExp(`^${escapeRegExp(operator)}$`)
          : operator,
    })
    .click();
  await expect(page.locator('.q-menu')).toHaveCount(0);
}

// Backwards-compatible shorthand for the base filter.
export async function addBaseFilterRule(
  page: Page,
  column: string,
  operator: string | RegExp,
  term?: string,
): Promise<void> {
  await addFilterRule(page, 0, column, operator, term);
}

// Make a column visible in the result table via the "Add Column" selector.
// `search` narrows the option list (it must be a substring of the option's
// internal label — the attribute name works); `name` is the exact visible
// option text to pick, since attribute columns come with aggregation
// variants like "Attribute > x Count". `name` defaults to `search`.
export async function addResultColumn(
  page: Page,
  search: string,
  name?: string,
): Promise<void> {
  await searchResultColumn(page, search);
  await page.getByRole('option', { name: name ?? search, exact: true }).click();
  await expect(page.locator('.q-menu')).toHaveCount(0);
}

// Type `search` into the "Add Column" selector. Returns the options that
// contain it without picking one, so the spec can inspect them first.
export async function searchResultColumn(
  page: Page,
  search: string,
): Promise<Locator> {
  const input = page
    .getByRole('combobox', { name: 'Add Column', exact: true })
    .first();
  await input.click();
  await input.fill(search);
  // the sought option is already in the unfiltered list, so picking it would
  // otherwise race the pending @filter - see waitForInputDebounce
  await waitForInputDebounce(page);
  return page.locator('.q-menu [role="option"]').filter({ hasText: search });
}

// ENUM columns render the rule's term control as a q-select over the
// attribute's option labels instead of a free-text input. Picks `label` and
// returns every label the control offered.
export async function selectFilterTerm(
  page: Page,
  label: string,
): Promise<string[]> {
  await page
    .getByRole('combobox', { name: 'Value', exact: true })
    .last()
    .click();
  const options = page.locator('.q-menu [role="option"]');
  await expect(options.filter({ hasText: label })).toHaveCount(1);
  const offered = await options.allTextContents();
  await options.filter({ hasText: label }).click();
  await expect(page.locator('.q-menu')).toHaveCount(0);
  return offered.map((text) => text.trim());
}

// The popup with the details of an attribution value in the result table. It
// opens on hover or click of the value.
export function valueDetails(page: Page): Locator {
  return page.locator('.result-table-cell-attribution__overlay');
}
