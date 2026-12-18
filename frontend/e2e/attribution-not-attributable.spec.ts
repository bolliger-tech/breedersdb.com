import type { Locator, Page } from '@playwright/test';
import { expect, test } from './support/fixtures';
import {
  expectDialogClosed,
  formField,
  listRow,
  save as saveModal,
} from './support/locators';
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

  // the attribution list shows NA in the value chip. One load for all
  // attributes: every goto reloads the app, and one per attribute took the
  // test past its timeout under load (#405).
  await page.goto(
    `/#/attributions?tab=cultivars&s=${encodeURIComponent(cultivar.display_name)}`,
  );
  for (const attribute of attributes) {
    const row = listRow(page, attribute.name);
    await expect(row).toHaveCount(1);
    await expect(row).toContainText(cultivar.display_name);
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

test('NA clears the input, toggling off gives an empty input', async ({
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
  await expect(input).toBeEditable();

  await naToggle(page, attribute.name).click();
  await expect(naToggle(page, attribute.name)).toHaveAttribute(
    'aria-pressed',
    'false',
  );
  await expect(input).toHaveValue('');
});

test('entering a value turns NA off', async ({ page, seed }) => {
  const attribute = await seed.attribute({ dataType: 'INTEGER' });
  const form = await seed.attributionForm([{ id: attribute.id }]);
  const cultivar = await seed.cultivar();

  await walkToForm(page, form.name, cultivar.display_name);

  await naToggle(page, attribute.name).click();
  await reasonInput(page, attribute.name).fill('hail damage');
  await formField(page, attribute.name).locator('input').first().fill('42');
  await expect(naToggle(page, attribute.name)).toHaveAttribute(
    'aria-pressed',
    'false',
  );
  await expect(reasonInput(page, attribute.name)).toHaveValue('hail damage');

  await save(page);
  await expect(page.locator('.q-notification')).toContainText(
    'Attribution saved.',
  );
  await page.goto(`/#/cultivars/${cultivar.id}`);
  const row = page
    .locator('.q-dialog .entity-related-table tbody tr')
    .filter({ hasText: attribute.name });
  await expect(row).toContainText('42');
  await expect(row).not.toContainText('NA');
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
    'Why is it not assessable?',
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

test('the reason input stays visible while NA is selected', async ({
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
  await reason.blur();
  await expect(reason).toBeVisible();

  await naToggle(page, attribute.name).click();
  await expect(reason).toHaveCount(0);
});

test('toggling NA off keeps the note without asking', async ({
  page,
  seed,
}) => {
  const attribute = await seed.attribute({ dataType: 'INTEGER' });
  const form = await seed.attributionForm([{ id: attribute.id }]);
  const cultivar = await seed.cultivar();

  await walkToForm(page, form.name, cultivar.display_name);

  await naToggle(page, attribute.name).click();
  await reasonInput(page, attribute.name).fill('hail damage');
  await naToggle(page, attribute.name).click();

  await expect(naToggle(page, attribute.name)).toHaveAttribute(
    'aria-pressed',
    'false',
  );
  await expect(page.locator('.q-dialog')).toHaveCount(0);
  await expect(reasonInput(page, attribute.name)).toHaveValue('hail damage');

  await formField(page, attribute.name).locator('input').first().fill('42');
  await save(page);
  await expect(page.locator('.q-notification')).toContainText(
    'Attribution saved.',
  );

  await page.goto(`/#/cultivars/${cultivar.id}`);
  const row = page
    .locator('.q-dialog .entity-related-table tbody tr')
    .filter({ hasText: attribute.name });
  await expect(row).toContainText('42');
  await expect(row).toContainText('hail damage');
});

test('a note left without a value after NA is off blocks the save', async ({
  page,
  seed,
}) => {
  const attribute = await seed.attribute({ dataType: 'INTEGER' });
  const form = await seed.attributionForm([{ id: attribute.id }]);
  const cultivar = await seed.cultivar();

  await walkToForm(page, form.name, cultivar.display_name);

  await naToggle(page, attribute.name).click();
  await reasonInput(page, attribute.name).fill('hail damage');
  await naToggle(page, attribute.name).click();
  await save(page);

  const error = formField(page, attribute.name).getByRole('alert');
  await expect(error).toHaveText(
    'Add a value or remove the note / photo for this attribute.',
  );
  await expect(page.locator('.q-notification')).toHaveCount(0);

  await formField(page, attribute.name).locator('input').first().fill('42');
  await expect(error).toHaveCount(0);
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
  await save(page);
  await expect(page.locator('.q-notification')).toContainText(
    'Attribution saved.',
  );

  await page.goto(`/#/cultivars/${cultivar.id}`);
  const note = await cultivarObservationNote(page, attribute.name);
  await expect(note).toHaveText('');
});

// Cardinality (ADR 0001): an NA value is a normal value of a unique attribute.

const uniqueHint = (page: Page, attributeName: string): Locator =>
  formField(page, attributeName).locator('.attribution-add-unique-hint');

test('unique block: a recorded NA blocks the input and shows as NA', async ({
  page,
  seed,
}) => {
  const attribute = await seed.attribute({
    dataType: 'TEXT',
    cardinality: 'UNIQUE_BLOCK',
  });
  const form = await seed.attributionForm([{ id: attribute.id }]);
  const cultivar = await seed.cultivar();
  await seed.attribution({
    formId: form.id,
    cultivarId: cultivar.id,
    values: [{ attributeId: attribute.id, notAttributable: true }],
  });

  await walkToForm(page, form.name, cultivar.display_name);

  await expect(uniqueHint(page, attribute.name)).toContainText(
    'cannot be overwritten (blocking)',
  );
  await expect(naToggle(page, attribute.name)).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await expect(naToggle(page, attribute.name)).toBeDisabled();
  await expect(
    formField(page, attribute.name).locator('textarea'),
  ).toBeDisabled();
});

test('unique block: a recorded value blocks recording NA', async ({
  page,
  seed,
}) => {
  const attribute = await seed.attribute({
    dataType: 'TEXT',
    cardinality: 'UNIQUE_BLOCK',
  });
  const form = await seed.attributionForm([{ id: attribute.id }]);
  const cultivar = await seed.cultivar();
  await seed.attribution({
    formId: form.id,
    cultivarId: cultivar.id,
    values: [{ attributeId: attribute.id, dataType: 'TEXT', value: 'old' }],
  });

  await walkToForm(page, form.name, cultivar.display_name);

  await expect(uniqueHint(page, attribute.name)).toContainText(
    'cannot be overwritten (blocking)',
  );
  await expect(naToggle(page, attribute.name)).toHaveAttribute(
    'aria-pressed',
    'false',
  );
  await expect(naToggle(page, attribute.name)).toBeDisabled();
});

test('unique replace: NA replaces a recorded value', async ({ page, seed }) => {
  const attribute = await seed.attribute({
    dataType: 'TEXT',
    cardinality: 'UNIQUE_REPLACE',
  });
  const form = await seed.attributionForm([{ id: attribute.id }]);
  const cultivar = await seed.cultivar();
  await seed.attribution({
    formId: form.id,
    cultivarId: cultivar.id,
    values: [{ attributeId: attribute.id, dataType: 'TEXT', value: 'old' }],
  });

  await walkToForm(page, form.name, cultivar.display_name);

  await formField(page, attribute.name)
    .getByRole('button', { name: 'Replace value' })
    .click();
  await naToggle(page, attribute.name).click();
  await expect(uniqueHint(page, attribute.name)).toContainText(
    /A new value replaces “old” from \S+/,
  );
  await save(page);
  await expect(page.locator('.q-notification')).toContainText(
    'Attribution saved.',
  );

  await page.goto(`/#/attributions?s=${encodeURIComponent(attribute.name)}`);
  const row = listRow(page, cultivar.display_name);
  await expect(row).toHaveCount(1);
  await expect(row.locator('.props-value-chip')).toHaveText('NA');
});

test('unique replace: a value replaces a recorded NA', async ({
  page,
  seed,
}) => {
  const attribute = await seed.attribute({
    dataType: 'TEXT',
    cardinality: 'UNIQUE_REPLACE',
  });
  const photo = await seed.attribute({
    dataType: 'PHOTO',
    cardinality: 'UNIQUE_REPLACE',
  });
  const form = await seed.attributionForm([
    { id: attribute.id },
    { id: photo.id },
  ]);
  const cultivar = await seed.cultivar();
  await seed.attribution({
    formId: form.id,
    cultivarId: cultivar.id,
    values: [
      { attributeId: attribute.id, notAttributable: true },
      { attributeId: photo.id, notAttributable: true },
    ],
  });

  await walkToForm(page, form.name, cultivar.display_name);

  // locked: the recorded NA is shown
  await expect(naToggle(page, attribute.name)).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await expect(naToggle(page, photo.name)).toHaveAttribute(
    'aria-pressed',
    'true',
  );

  // unlocked: the hint names the replaced NA, also for photos
  for (const name of [attribute.name, photo.name]) {
    await formField(page, name)
      .getByRole('button', { name: 'Replace value' })
      .click();
    await expect(uniqueHint(page, name)).toContainText(
      /A new value replaces “NA” from \S+/,
    );
  }
  await expect(naToggle(page, attribute.name)).toHaveAttribute(
    'aria-pressed',
    'false',
  );
  await formField(page, attribute.name).locator('textarea').fill('new');
  await save(page);
  await expect(page.locator('.q-notification')).toContainText(
    'Attribution saved.',
  );

  await page.goto(`/#/attributions?s=${encodeURIComponent(attribute.name)}`);
  const row = listRow(page, cultivar.display_name);
  await expect(row).toHaveCount(1);
  await expect(row.locator('.props-value-chip')).toHaveText('new');
});

test('a unique attribute filled with a value and NA in one form blocks the save', async ({
  page,
  seed,
}) => {
  const attribute = await seed.attribute({
    dataType: 'TEXT',
    cardinality: 'UNIQUE_REPLACE',
  });
  const form = await seed.attributionForm([
    { id: attribute.id },
    { id: attribute.id },
  ]);
  const cultivar = await seed.cultivar();

  await walkToForm(page, form.name, cultivar.display_name);

  const fields = formField(page, attribute.name);
  await fields.nth(0).locator('textarea').fill('one');
  await fields.nth(1).getByRole('button', { name: 'Not assessable' }).click();
  for (const i of [0, 1]) {
    await expect(fields.nth(i)).toContainText(
      'This attribute may only be filled once.',
    );
  }

  await save(page);
  await expect(
    page.locator('.entity-modal-content__error-tooltip'),
  ).toContainText('This attribute may only be filled once.');
  await expect(page.locator('.q-notification')).toHaveCount(0);
});

// The edit dialog of a single attribution value: the note stays as it is.

async function openEditDialog(
  page: Page,
  attributeName: string,
  cultivarName: string,
) {
  await page.goto(`/#/attributions?s=${encodeURIComponent(attributeName)}`);
  await listRow(page, cultivarName).click();
  await page.getByRole('button', { name: 'Edit', exact: true }).click();
}

async function expectSavedValue(
  page: Page,
  attributeName: string,
  cultivarName: string,
  value: string,
  note: string,
) {
  await page.goto(`/#/attributions?s=${encodeURIComponent(attributeName)}`);
  const row = listRow(page, cultivarName);
  await expect(row).toHaveCount(1);
  await expect(row.locator('.props-value-chip')).toHaveText(value);
  await row.click();
  await expect(page.locator('.q-dialog')).toContainText(note);
}

test('edit: a value can be changed to NA', async ({ page, seed }) => {
  const attribute = await seed.attribute({ dataType: 'INTEGER' });
  const form = await seed.attributionForm([{ id: attribute.id }]);
  const cultivar = await seed.cultivar();
  await seed.attribution({
    formId: form.id,
    cultivarId: cultivar.id,
    values: [
      {
        attributeId: attribute.id,
        dataType: 'INTEGER',
        value: 5,
        textNote: 'first note',
      },
    ],
  });

  await openEditDialog(page, attribute.name, cultivar.display_name);
  const dialog = page.locator('.q-dialog');
  const input = dialog.locator('input[type="number"]');
  await expect(input).toHaveValue('5');
  await dialog.getByRole('button', { name: 'Not assessable' }).click();
  await expect(input).toHaveValue('');
  await saveModal(page);
  await expectDialogClosed(page);

  await expectSavedValue(
    page,
    attribute.name,
    cultivar.display_name,
    'NA',
    'first note',
  );
});

test('edit: an NA value can be changed to a value', async ({ page, seed }) => {
  const attribute = await seed.attribute({ dataType: 'INTEGER' });
  const form = await seed.attributionForm([{ id: attribute.id }]);
  const cultivar = await seed.cultivar();
  await seed.attribution({
    formId: form.id,
    cultivarId: cultivar.id,
    values: [
      { attributeId: attribute.id, notAttributable: true, textNote: 'hail' },
    ],
  });

  await openEditDialog(page, attribute.name, cultivar.display_name);
  const dialog = page.locator('.q-dialog');
  const toggle = dialog.getByRole('button', { name: 'Not assessable' });
  await expect(toggle).toHaveAttribute('aria-pressed', 'true');
  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-pressed', 'false');
  const input = dialog.locator('input[type="number"]');
  await expect(input).toHaveValue('');
  await input.fill('7');
  await saveModal(page);
  await expectDialogClosed(page);

  await expectSavedValue(
    page,
    attribute.name,
    cultivar.display_name,
    '7',
    'hail',
  );
});

// The toast's edit action reopens the attribution in the form, which saves by
// deleting and re-inserting all values. The NA value and its note must survive.
test('form edit: an NA value and its note are kept', async ({ page, seed }) => {
  const attribute = await seed.attribute({ dataType: 'INTEGER' });
  const form = await seed.attributionForm([{ id: attribute.id }]);
  const cultivar = await seed.cultivar();

  await walkToForm(page, form.name, cultivar.display_name);
  await naToggle(page, attribute.name).click();
  await reasonInput(page, attribute.name).fill('hail');
  await save(page);
  await expect(page.locator('.q-notification')).toContainText(
    'Attribution saved.',
  );

  await page
    .locator('.q-notification')
    .getByRole('button', { name: 'Edit' })
    .click();
  await expect(naToggle(page, attribute.name)).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await save(page);
  await expect(page.locator('.q-notification').last()).toContainText(
    'Attribution saved.',
  );

  await expectSavedValue(
    page,
    attribute.name,
    cultivar.display_name,
    'NA',
    'hail',
  );
});
