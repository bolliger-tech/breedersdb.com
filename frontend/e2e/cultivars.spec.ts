import type { Page } from '@playwright/test';
import { walkToEntityStep } from './support/attribute-flow';
import { expect, test } from './support/fixtures';
import type { Seeder } from './support/seed';
import {
  expectDialogClosed,
  expectRowGone,
  formField,
  listRow,
  save,
  selectOption,
} from './support/locators';

// CRUD on the most involved entity form: breeders-cultivar/variety toggle,
// lot select, composed name segment with async uniqueness validation.
test('cultivars can be created, viewed, edited and deleted', async ({
  page,
  seed,
}) => {
  const lot = await seed.lot();
  const fullName = `${lot.full_name}.001`;
  const renamed = `${lot.full_name}.002`;

  // create a breeders cultivar (the default type) in the seeded lot
  await page.goto('/#/cultivars/new');
  await selectOption(page, formField(page, 'Lot'), lot.full_name);
  await formField(page, 'Breeding name').locator('input').fill('001');
  await save(page);
  await expectDialogClosed(page); // modal closed = saved
  await seed.trackByName('cultivars', fullName, 'display_name');

  // list + search (default tab is breeders cultivars)
  await page.goto(`/#/cultivars?s=${encodeURIComponent(fullName)}`);
  await expect(listRow(page, fullName)).toHaveCount(1);

  // view
  await listRow(page, fullName).click();
  await expect(page.getByRole('heading', { level: 2 })).toContainText(fullName);

  // edit the breeding-name segment; the async uniqueness check must accept it
  await page.getByRole('button', { name: 'Edit', exact: true }).click();
  const segmentInput = formField(page, 'Breeding name').locator('input');
  await expect(segmentInput).toHaveValue('001');
  await segmentInput.fill('002');
  await save(page);
  await expectDialogClosed(page);

  await page.goto(`/#/cultivars?s=${encodeURIComponent(renamed)}`);
  await expect(listRow(page, renamed)).toHaveCount(1);

  // delete (confirmation dialog)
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
    `/#/cultivars?s=${encodeURIComponent(renamed)}`,
    renamed,
  );
});

// Moving a cultivar to a lot that descends from it would close an ancestry
// cycle: the field rejects it before saving.
test('a cultivar cannot move to a lot that descends from it', async ({
  page,
  seed,
}) => {
  const cultivar = await seed.cultivar();
  const childCrossing = await seed.crossing({ motherCultivarId: cultivar.id });
  const childLot = await seed.lot({ crossingId: childCrossing.id });

  await page.goto(`/#/cultivars/${cultivar.id}`);
  await page.getByRole('button', { name: 'Edit', exact: true }).click();
  const field = formField(page, 'Lot');
  await selectOption(page, field, childLot.full_name);
  const message =
    "The selected lot descends from this cultivar, so the cultivar can't belong to it.";
  await expect(field).toContainText(message);

  // saving is blocked: the modal stays open
  await save(page);
  await expect(field).toContainText(message);
  await expect(page.locator('.q-dialog')).toHaveCount(1);
});

// Cultivars get a generated label ID (C + id zero-filled to 8 digits), shown
// on the detail page and in the list, found by the search and printed as a QR
// label.
test('cultivars show their label id, are found by it and offer printing', async ({
  page,
  seed,
}) => {
  const cultivar = await seed.cultivar();
  const labelId = `C${String(cultivar.id).padStart(8, '0')}`;

  // list: label id column, search by (lowercase) label id
  await page.goto(
    `/#/cultivars?s=${encodeURIComponent(labelId.toLowerCase())}`,
  );
  await expect(listRow(page, cultivar.display_name)).toHaveCount(1);
  await expect(listRow(page, cultivar.display_name)).toContainText(labelId);

  // view shows the label id and offers printing
  await listRow(page, cultivar.display_name).click();
  const dialog = page.locator('.q-dialog');
  await expect(
    dialog.getByRole('row').filter({ hasText: 'Label ID' }),
  ).toContainText(labelId);
  await expect(
    dialog.getByRole('button', { name: 'Print', exact: true }),
  ).toBeVisible();
});

// The cultivar picker resolves a typed cultivar label ID to the cultivar,
// and a full code typed into the same field (as a keyboard scanner does)
// like a scanned label: lot codes show the "wrong label" error.
async function enterCultivarLabelId(
  page: Page,
  seed: Seeder,
  code: string,
): Promise<void> {
  const attribute = await seed.attribute({ dataType: 'TEXT' });
  const form = await seed.attributionForm([{ id: attribute.id }]);
  await walkToEntityStep(
    page,
    '/#/cultivars/attribute',
    'breedersdb-cultivar-selector-input-method',
    'cultivar-label-id',
    form.name,
  );
  const input = formField(page, 'Cultivar label ID').locator('input');
  await input.fill(code);
  await input.press('Enter');
}

test('the cultivar picker selects a cultivar by its label id', async ({
  page,
  seed,
}) => {
  const cultivar = await seed.cultivar();

  // leading zeros may be omitted
  await enterCultivarLabelId(page, seed, String(cultivar.id));
  await expect(page.getByRole('heading', { level: 2 })).toContainText(
    cultivar.display_name,
  );
});

test('the cultivar picker selects the cultivar of a plant group label id', async ({
  page,
  seed,
}) => {
  const cultivar = await seed.cultivar();
  const group = await seed.plantGroup({ cultivarId: cultivar.id });

  await enterCultivarLabelId(
    page,
    seed,
    `G${String(group.id).padStart(8, '0')}`,
  );
  await expect(page.getByRole('heading', { level: 2 })).toContainText(
    cultivar.display_name,
  );
});

test('the cultivar picker rejects a lot label', async ({ page, seed }) => {
  await enterCultivarLabelId(page, seed, 'L00000001');
  await expect(formField(page, 'Cultivar label ID')).toContainText(
    'This is a lot label. Scan a cultivar label.',
  );
});

test('the cultivar picker reports an unknown cultivar label id', async ({
  page,
  seed,
}) => {
  await enterCultivarLabelId(page, seed, '99999999');
  await expect(formField(page, 'Cultivar label ID')).toContainText(
    'Cultivar C99999999 not found',
  );
});
