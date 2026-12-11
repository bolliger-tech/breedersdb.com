import type { Locator, Page } from '@playwright/test';
import { expect, test } from './support/fixtures';
import { formField, listRow } from './support/locators';
import { walkToForm } from './support/attribute-flow';

// Not attributable ("NA") values: the NA toggle on every attribute input of
// the attribution form, saving them, and showing them as "NA".

const naToggle = (page: Page, attributeName: string): Locator =>
  formField(page, attributeName).getByRole('button', {
    name: 'Not assessable',
  });

const save = (page: Page) =>
  page.locator('.attribute-form-save-btn .q-btn').click();

test('NA can be recorded for every data type and is shown as NA', async ({
  page,
  seed,
}) => {
  const dataTypes = [
    'TEXT',
    'INTEGER',
    'FLOAT',
    'BOOLEAN',
    'DATE',
    'RATING',
    'ENUM',
    'PHOTO',
    'ATTACHMENT',
  ] as const;
  const attributes = [];
  for (const dataType of dataTypes) {
    attributes.push(await seed.attribute({ dataType }));
  }
  const form = await seed.attributionForm(
    attributes.map((attribute) => ({ id: attribute.id })),
  );
  const cultivar = await seed.cultivar();

  await walkToForm(page, form.name, cultivar.display_name);

  for (const attribute of attributes) {
    const toggle = naToggle(page, attribute.name);
    await toggle.click();
    await expect(toggle).toHaveAttribute('aria-pressed', 'true');
  }
  await save(page);
  await expect(page.locator('.q-notification')).toContainText(
    'Attribution saved.',
  );

  // the attribution list shows NA in the value chip
  for (const attribute of attributes) {
    await page.goto(`/#/attributions?s=${encodeURIComponent(attribute.name)}`);
    const row = listRow(page, cultivar.display_name);
    await expect(row).toHaveCount(1);
    await expect(row.locator('.props-value-chip')).toHaveText('NA');
  }

  // the attribution list of the cultivar shows NA
  await page.goto(`/#/cultivars/${cultivar.id}`);
  const dialog = page.locator('.q-dialog');
  const observations = dialog
    .locator('.entity-related-table tbody tr')
    .filter({ hasText: attributes[0]!.name });
  await expect(observations).toContainText('NA');
});

test('NA clears and disables the input, toggling off gives an empty input', async ({
  page,
  seed,
}) => {
  const attribute = await seed.attribute({ dataType: 'INTEGER' });
  const form = await seed.attributionForm([{ id: attribute.id }]);
  const cultivar = await seed.cultivar();

  await walkToForm(page, form.name, cultivar.display_name);

  const input = formField(page, attribute.name).locator('input');
  await input.fill('42');

  await naToggle(page, attribute.name).click();
  await expect(input).toHaveValue('');
  await expect(input).not.toBeEditable();

  await naToggle(page, attribute.name).click();
  await expect(naToggle(page, attribute.name)).toHaveAttribute(
    'aria-pressed',
    'false',
  );
  await expect(input).toHaveValue('');
  await expect(input).toBeEditable();
});

test('a required field set to NA saves without the empty warning', async ({
  page,
  seed,
}) => {
  const required = await seed.attribute({ dataType: 'TEXT' });
  const form = await seed.attributionForm([
    { id: required.id, required: true },
  ]);
  const cultivar = await seed.cultivar();

  await walkToForm(page, form.name, cultivar.display_name);

  // formField can't match the label of a required field ("name *"), and this
  // is the only field
  await page.getByRole('button', { name: 'Not assessable' }).click();
  await save(page);
  await expect(page.locator('.q-notification')).toContainText(
    'Attribution saved.',
  );
  await expect(page.locator('.q-dialog')).toHaveCount(0);

  await page.goto(`/#/attributions?s=${encodeURIComponent(required.name)}`);
  await expect(
    listRow(page, cultivar.display_name).locator('.props-value-chip'),
  ).toHaveText('NA');
});

const reasonInput = (page: Page, attributeName: string): Locator =>
  formField(page, attributeName).getByRole('textbox', { name: 'Note' });

// the note cell of the attribute's row in the cultivar's observations table
async function cultivarObservationNote(
  page: Page,
  attributeName: string,
): Promise<Locator> {
  const table = page.locator('.q-dialog .entity-related-table').first();
  const row = table.locator('tbody tr').filter({ hasText: attributeName });
  await expect(row).toContainText('NA');
  // sortable headers also hold the sort icon's ligature
  const headers = await table.locator('thead th').allInnerTexts();
  const noteIndex = headers.findIndex((h) => /\bNote\b/.test(h));
  expect(noteIndex).toBeGreaterThanOrEqual(0);
  return row.locator('td').nth(noteIndex);
}

test('selecting NA asks for a reason, which is saved as the text note', async ({
  page,
  seed,
}) => {
  const attribute = await seed.attribute({ dataType: 'INTEGER' });
  const form = await seed.attributionForm([{ id: attribute.id }]);
  const cultivar = await seed.cultivar();

  await walkToForm(page, form.name, cultivar.display_name);

  await naToggle(page, attribute.name).click();
  const reason = reasonInput(page, attribute.name);
  await expect(reason).toBeFocused();
  await expect(formField(page, attribute.name)).toContainText(
    'Why is it not assessable? (optional)',
  );
  await reason.fill('hail damage');
  await save(page);
  await expect(page.locator('.q-notification')).toContainText(
    'Attribution saved.',
  );

  await page.goto(`/#/cultivars/${cultivar.id}`);
  const note = await cultivarObservationNote(page, attribute.name);
  await expect(note).toHaveText('hail damage');
});

test('NA is saved without a note when the reason prompt is left empty', async ({
  page,
  seed,
}) => {
  const attribute = await seed.attribute({ dataType: 'INTEGER' });
  const form = await seed.attributionForm([{ id: attribute.id }]);
  const cultivar = await seed.cultivar();

  await walkToForm(page, form.name, cultivar.display_name);

  await naToggle(page, attribute.name).click();
  const reason = reasonInput(page, attribute.name);
  await expect(reason).toBeFocused();
  // leaving the empty prompt closes it
  await reason.blur();
  await expect(reason).toHaveCount(0);
  await save(page);
  await expect(page.locator('.q-notification')).toContainText(
    'Attribution saved.',
  );

  await page.goto(`/#/cultivars/${cultivar.id}`);
  const note = await cultivarObservationNote(page, attribute.name);
  await expect(note).toHaveText('');
});
