import { expect, test } from './support/fixtures';
import {
  expectDialogClosed,
  expectRowGone,
  expectLabelIdShownSearchableAndPrintable,
  formField,
  listRow,
  navigateInApp,
  save,
  saveButton,
  selectOption,
} from './support/locators';
import type { Seeder } from './support/seed';
import { failQuery, holdQuery, isQuery } from './support/queries';

const MOTHER_PLANTS_COUNT_QUERY = 'MotherPlantsWithPollenCount';
const IMMUTABLE_CULTIVAR_MESSAGE =
  'Cultivar cannot be changed, once the pollen is used in a mother plant.';

// The crossing must declare the cultivars of the plant and of the pollen.
async function seedMotherPlantWithPollen(
  seed: Seeder,
  pollen: { id: number; cultivarId: number },
) {
  const { cultivar: mother, plants } = await seed.hierarchy();
  const crossing = await seed.crossing({
    motherCultivarId: mother.id,
    fatherCultivarId: pollen.cultivarId,
  });
  await seed.motherPlant({
    plantId: plants[0]!.id,
    crossingId: crossing.id,
    pollenId: pollen.id,
  });
}

// Full CRUD through the UI: name with uniqueness check, required cultivar
// select, optional harvest date and note.
test('pollen can be created, viewed, edited and deleted', async ({
  page,
  seed,
}) => {
  const cultivar = await seed.cultivar();
  const name = `E2E UI Pollen ${seed.uid()}`;
  const renamed = `${name} renamed`;

  // create
  await page.goto('/#/pollen/new');
  await formField(page, 'Name').locator('input').fill(name);
  await selectOption(page, formField(page, 'Cultivar'), cultivar.display_name);
  await save(page);
  await expectDialogClosed(page); // modal closed = saved
  await seed.trackByName('pollen', name); // cleanup even if the test fails below

  // list + search
  await page.goto(`/#/pollen?s=${encodeURIComponent(name)}`);
  await expect(listRow(page, name)).toHaveCount(1);

  // view shows the name and the cultivar
  await listRow(page, name).click();
  await expect(page.getByRole('heading', { level: 2 })).toContainText(name);
  await expect(page.locator('.q-dialog')).toContainText(cultivar.display_name);

  // edit
  await page.getByRole('button', { name: 'Edit', exact: true }).click();
  const nameInput = formField(page, 'Name').locator('input');
  await expect(nameInput).toHaveValue(name);
  await nameInput.fill(renamed);
  await save(page);
  await expectDialogClosed(page);

  await page.goto(`/#/pollen?s=${encodeURIComponent(renamed)}`);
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
    `/#/pollen?s=${encodeURIComponent(renamed)}`,
    renamed,
  );
});

// Saving waits for the number of mother plants, else the user would get the raw
// error of the database.
test('a changed cultivar of pollen is validated once the mother plants are loaded', async ({
  page,
  seed,
}) => {
  const cultivar = await seed.cultivar();
  const pollen = await seed.pollen({ cultivarId: cultivar.id });
  const otherCultivar = await seed.cultivar();
  await seedMotherPlantWithPollen(seed, {
    id: pollen.id,
    cultivarId: cultivar.id,
  });
  const release = await holdQuery(page, MOTHER_PLANTS_COUNT_QUERY);

  await page.goto(`/#/pollen/${pollen.id}`);
  const countRequested = page.waitForRequest((request) =>
    isQuery(request, MOTHER_PLANTS_COUNT_QUERY),
  );
  await page.getByRole('button', { name: 'Edit', exact: true }).click();
  await countRequested;
  const field = formField(page, 'Cultivar');
  await selectOption(page, field, otherCultivar.display_name);
  await saveButton(page).click();

  release();
  await expect(field).toContainText(IMMUTABLE_CULTIVAR_MESSAGE);
  await expect(page.locator('.q-dialog')).toHaveCount(1);
});

test('a changed cultivar of pollen without mother plants is saved once they are loaded', async ({
  page,
  seed,
}) => {
  const pollen = await seed.pollen();
  const otherCultivar = await seed.cultivar();
  const release = await holdQuery(page, MOTHER_PLANTS_COUNT_QUERY);

  await page.goto(`/#/pollen/${pollen.id}`);
  await page.getByRole('button', { name: 'Edit', exact: true }).click();
  await selectOption(
    page,
    formField(page, 'Cultivar'),
    otherCultivar.display_name,
  );
  await saveButton(page).click();
  release();
  await expectDialogClosed(page);

  await page.goto(`/#/pollen/${pollen.id}`);
  await expect(page.locator('.q-dialog')).toContainText(
    otherCultivar.display_name,
  );
});

test('a changed cultivar of pollen is validated with the refreshed instead of the cached number of mother plants', async ({
  page,
  seed,
}) => {
  const cultivar = await seed.cultivar();
  const pollen = await seed.pollen({ cultivarId: cultivar.id });
  const otherCultivar = await seed.cultivar();
  const field = formField(page, 'Cultivar');

  // cache that there are no mother plants
  await page.goto(`/#/pollen/${pollen.id}`);
  const countLoaded = page.waitForResponse((response) =>
    isQuery(response.request(), MOTHER_PLANTS_COUNT_QUERY),
  );
  await page.getByRole('button', { name: 'Edit', exact: true }).click();
  await countLoaded;
  await expect(field.locator('.q-spinner')).toHaveCount(0);
  await navigateInApp(page, '/pollen');
  await expectDialogClosed(page);

  // someone else adds one
  await seedMotherPlantWithPollen(seed, {
    id: pollen.id,
    cultivarId: cultivar.id,
  });

  const release = await holdQuery(page, MOTHER_PLANTS_COUNT_QUERY);
  await navigateInApp(page, `/pollen/${pollen.id}`);
  const countRequested = page.waitForRequest((request) =>
    isQuery(request, MOTHER_PLANTS_COUNT_QUERY),
  );
  await page.getByRole('button', { name: 'Edit', exact: true }).click();
  await countRequested;
  await selectOption(page, field, otherCultivar.display_name);
  await saveButton(page).click();

  release();
  await expect(field).toContainText(IMMUTABLE_CULTIVAR_MESSAGE);
  await expect(page.locator('.q-dialog')).toHaveCount(1);
});

test('the cultivar of pollen can only be changed back if the mother plants fail to load', async ({
  page,
  seed,
}) => {
  const cultivar = await seed.cultivar();
  const pollen = await seed.pollen({ cultivarId: cultivar.id });
  const otherCultivar = await seed.cultivar();
  await failQuery(page, MOTHER_PLANTS_COUNT_QUERY);

  await page.goto(`/#/pollen/${pollen.id}`);
  await page.getByRole('button', { name: 'Edit', exact: true }).click();
  const field = formField(page, 'Cultivar');
  await selectOption(page, field, otherCultivar.display_name);
  await save(page);
  const message =
    "Failed to load the pollen's mother plants, therefore the cultivar can't be changed.";
  await expect(field).toContainText(message);
  await expect(page.locator('.q-dialog')).toHaveCount(1);

  await selectOption(page, field, cultivar.display_name);
  await expect(field).not.toContainText(message);
  await save(page);
  await expectDialogClosed(page);
});

// Pollen gets a generated label ID (P + id zero-filled to 8 digits), shown on
// the detail page and in the list, found by the search and printed as a QR
// label.
test('pollen shows its label id, is found by it and offers printing', async ({
  page,
  seed,
}) => {
  const pollen = await seed.pollen();

  await expectLabelIdShownSearchableAndPrintable(
    page,
    '/#/pollen',
    pollen.name,
    pollen.label_id,
  );
});
