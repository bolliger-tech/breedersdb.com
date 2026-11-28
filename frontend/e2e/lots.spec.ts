import { expect, test } from './support/fixtures';
import {
  expectDialogClosed,
  expectRowGone,
  formField,
  listRow,
  save,
  selectOption,
} from './support/locators';

// Full CRUD through the UI: crossing + orchard selects and the masked
// name-segment input (\d\d[A-Z], displayed as "Breeding name" with the
// crossing name as prefix).
test('lots can be created, viewed, edited and deleted', async ({
  page,
  seed,
}) => {
  const crossing = await seed.crossing();
  const orchard = await seed.orchard();
  const fullName = `${crossing.name}.11Z`;
  const renamed = `${crossing.name}.22Z`;

  // create
  await page.goto('/#/lots/new');
  await selectOption(page, formField(page, 'Crossing'), crossing.name);
  await formField(page, 'Breeding name').locator('input').fill('11Z');
  await selectOption(page, formField(page, 'Orchard'), orchard.name);
  await save(page);
  await expectDialogClosed(page); // modal closed = saved
  await seed.trackByName('lots', fullName, 'full_name'); // cleanup even if the test fails below

  // list + search
  await page.goto(`/#/lots?s=${encodeURIComponent(fullName)}`);
  await expect(listRow(page, fullName)).toHaveCount(1);

  // view shows full name and the selected orchard
  await listRow(page, fullName).click();
  await expect(page.getByRole('heading', { level: 2 })).toContainText(fullName);
  await expect(page.locator('.q-dialog')).toContainText(orchard.name);

  // edit the name segment; the async uniqueness check must accept it
  await page.getByRole('button', { name: 'Edit', exact: true }).click();
  const segmentInput = formField(page, 'Breeding name').locator('input');
  await expect(segmentInput).toHaveValue('11Z');
  await segmentInput.fill('22Z');
  await save(page);
  await expectDialogClosed(page);

  await page.goto(`/#/lots?s=${encodeURIComponent(renamed)}`);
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
    `/#/lots?s=${encodeURIComponent(renamed)}`,
    renamed,
  );
});

// Moving a lot to a crossing that descends from it would close an ancestry
// cycle: the field rejects it before saving.
test('a lot cannot move to a crossing that descends from it', async ({
  page,
  seed,
}) => {
  const lot = await seed.lot();
  const cultivar = await seed.cultivar({ lotId: lot.id });
  const childCrossing = await seed.crossing({ motherCultivarId: cultivar.id });

  await page.goto(`/#/lots/${lot.id}`);
  await page.getByRole('button', { name: 'Edit', exact: true }).click();
  const field = formField(page, 'Crossing');
  await selectOption(page, field, childCrossing.name);
  const message =
    "The selected crossing descends from this lot, so the lot can't belong to it.";
  await expect(field).toContainText(message);

  // saving is blocked: the modal stays open
  await save(page);
  await expect(field).toContainText(message);
  await expect(page.locator('.q-dialog')).toHaveCount(1);
});

// Lots get a generated label ID (L + id zero-filled to 8 digits), shown on
// the detail page and in the list, found by the search and printed as a QR
// label.
test('lots show their label id, are found by it and offer printing', async ({
  page,
  seed,
}) => {
  const lot = await seed.lot();
  const labelId = `L${String(lot.id).padStart(8, '0')}`;

  // list: label id column, search by (lowercase) label id
  await page.goto(`/#/lots?s=${encodeURIComponent(labelId.toLowerCase())}`);
  await expect(listRow(page, lot.full_name)).toHaveCount(1);
  await expect(listRow(page, lot.full_name)).toContainText(labelId);

  // view shows the label id and offers printing
  await listRow(page, lot.full_name).click();
  const dialog = page.locator('.q-dialog');
  await expect(
    dialog.getByRole('row').filter({ hasText: 'Label ID' }),
  ).toContainText(labelId);
  await expect(
    dialog.getByRole('button', { name: 'Print', exact: true }),
  ).toBeVisible();
});
