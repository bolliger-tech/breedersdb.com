import { expect, test } from './support/fixtures';
import {
  expectDialogClosed,
  expectRowGone,
  expectLabelIdShownSearchableAndPrintable,
  formField,
  listRow,
  save,
  selectOption,
} from './support/locators';

// Full CRUD through the UI: name + required orchard select + optional
// created/eliminated dates.
test('plant rows can be created, viewed, edited and deleted', async ({
  page,
  seed,
}) => {
  const orchard = await seed.orchard();
  const name = `E2E UI Row ${seed.uid()}`;
  const renamed = `${name} renamed`;

  // create
  await page.goto('/#/rows/new');
  await formField(page, 'Name').locator('input').fill(name);
  await selectOption(page, formField(page, 'Orchard'), orchard.name);
  await save(page);
  await expectDialogClosed(page); // modal closed = saved
  await seed.trackByName('plant_rows', name); // cleanup even if the test fails below

  // list + search
  await page.goto(`/#/rows?s=${encodeURIComponent(name)}`);
  await expect(listRow(page, name)).toHaveCount(1);

  // view shows the name and the selected orchard
  await listRow(page, name).click();
  await expect(page.getByRole('heading', { level: 2 })).toContainText(name);
  await expect(page.locator('.q-dialog')).toContainText(orchard.name);

  // edit
  await page.getByRole('button', { name: 'Edit', exact: true }).click();
  const nameInput = formField(page, 'Name').locator('input');
  await expect(nameInput).toHaveValue(name);
  await nameInput.fill(renamed);
  await save(page);
  await expectDialogClosed(page);

  await page.goto(`/#/rows?s=${encodeURIComponent(renamed)}`);
  await expect(listRow(page, renamed)).toHaveCount(1);

  // delete (from the view modal, with confirmation dialog)
  await listRow(page, renamed).click();
  await page.getByRole('button', { name: 'Delete', exact: true }).click();
  await page
    .locator('.q-dialog')
    .last()
    .getByRole('button', { name: 'Delete', exact: true })
    .click();
  await expectDialogClosed(page);
  await expectRowGone(
    page,
    `/#/rows?s=${encodeURIComponent(renamed)}`,
    renamed,
  );
});

// Plant rows get a generated label ID (R + id zero-filled to 8 digits), shown
// on the detail page and in the list, found by the search and printed as a QR
// label.
test('plant rows show their label id, are found by it and offer printing', async ({
  page,
  seed,
}) => {
  const plantRow = await seed.plantRow();

  await expectLabelIdShownSearchableAndPrintable(
    page,
    '/#/rows',
    plantRow.name,
    plantRow.label_id,
  );
});

// The form has a notes field: the note is saved, shown in the view and loaded
// into the edit form (#419).
test('plant rows save their note', async ({ page, seed }) => {
  const orchard = await seed.orchard();
  const name = `E2E UI Row ${seed.uid()}`;
  const note = `E2E note ${seed.uid()}`;

  await page.goto('/#/rows/new');
  await formField(page, 'Name').locator('input').fill(name);
  await selectOption(page, formField(page, 'Orchard'), orchard.name);
  await formField(page, 'Notes').locator('textarea').fill(note);
  await save(page);
  await expectDialogClosed(page);
  await seed.trackByName('plant_rows', name);

  await page.goto(`/#/rows?s=${encodeURIComponent(name)}`);
  await listRow(page, name).click();
  await expect(page.locator('.q-dialog')).toContainText(note);

  await page.getByRole('button', { name: 'Edit', exact: true }).click();
  await expect(formField(page, 'Notes').locator('textarea')).toHaveValue(note);
});

// Row names are unique only within their orchard, case ignored (#418). The
// form checks the name again when the orchard changes.
test('plant row names are unique per orchard', async ({ page, seed }) => {
  const orchard = await seed.orchard();
  const otherOrchard = await seed.orchard();
  const row = await seed.plantRow({ orchardId: orchard.id });
  const name = row.name.toLowerCase();
  const nameField = formField(page, 'Name');
  const notUnique = nameField.getByText('This name is already in use.');

  await page.goto('/#/rows/new');
  await selectOption(page, formField(page, 'Orchard'), orchard.name);
  await nameField.locator('input').fill(name);
  await expect(notUnique).toBeVisible();

  await selectOption(page, formField(page, 'Orchard'), otherOrchard.name);
  await expect(notUnique).toHaveCount(0);

  await selectOption(page, formField(page, 'Orchard'), orchard.name);
  await expect(notUnique).toBeVisible();

  await selectOption(page, formField(page, 'Orchard'), otherOrchard.name);
  await expect(notUnique).toHaveCount(0);
  await save(page);
  await expectDialogClosed(page);
  await seed.trackByName('plant_rows', name);

  await page.goto(`/#/rows?s=${encodeURIComponent(row.name)}`);
  await expect(listRow(page, otherOrchard.name)).toHaveCount(1);
});
