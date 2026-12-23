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
import type { Page, Request } from '@playwright/test';

function isMotherPlantsQuery(request: Request) {
  return Boolean(request.postData()?.includes('query MotherPlants('));
}

// Holds back the mother plants of the crossing form until released.
async function holdMotherPlantsQuery(page: Page) {
  let release = () => {};
  const released = new Promise<void>((resolve) => (release = resolve));
  await page.route('**/v1/graphql', async (route) => {
    if (isMotherPlantsQuery(route.request())) await released;
    await route.continue();
  });
  return release;
}

// Full CRUD through the UI: mother/father cultivar selects plus a name
// restricted to 8 chars of [-_\w] with an async uniqueness validator.
test('crossings can be created, viewed, edited and deleted', async ({
  page,
  seed,
}) => {
  const mother = await seed.cultivar();
  const father = await seed.cultivar();
  const name = `E${seed.uid()}`; // 8 chars, no spaces allowed
  const renamed = `R${name.slice(1)}`;

  // create
  await page.goto('/#/crossings/new');
  await selectOption(
    page,
    formField(page, 'Mother Cultivar'),
    mother.display_name,
  );
  await selectOption(
    page,
    formField(page, 'Father Cultivar'),
    father.display_name,
  );
  await formField(page, 'Name').locator('input').fill(name);
  await save(page);
  await expectDialogClosed(page); // modal closed = saved
  await seed.trackByName('crossings', name); // cleanup even if the test fails below

  // list + search
  await page.goto(`/#/crossings?s=${encodeURIComponent(name)}`);
  await expect(listRow(page, name)).toHaveCount(1);

  // view shows name and both parent cultivars
  await listRow(page, name).click();
  await expect(page.getByRole('heading', { level: 2 })).toContainText(name);
  await expect(page.locator('.q-dialog')).toContainText(mother.display_name);
  await expect(page.locator('.q-dialog')).toContainText(father.display_name);

  // edit
  await page.getByRole('button', { name: 'Edit', exact: true }).click();
  const nameInput = formField(page, 'Name').locator('input');
  await expect(nameInput).toHaveValue(name);
  await nameInput.fill(renamed);
  await save(page);
  await expectDialogClosed(page);

  await page.goto(`/#/crossings?s=${encodeURIComponent(renamed)}`);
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
    `/#/crossings?s=${encodeURIComponent(renamed)}`,
    renamed,
  );
});

// A parent cultivar that descends from the crossing itself would close an
// ancestry cycle: the field rejects it before saving.
test('a cultivar of the crossing cannot become its parent', async ({
  page,
  seed,
}) => {
  const crossing = await seed.crossing();
  const lot = await seed.lot({ crossingId: crossing.id });
  const ownCultivar = await seed.cultivar({ lotId: lot.id });

  await page.goto(`/#/crossings/${crossing.id}`);
  await page.getByRole('button', { name: 'Edit', exact: true }).click();
  const field = formField(page, 'Mother Cultivar');
  await selectOption(page, field, ownCultivar.display_name);
  const message =
    "This cultivar descends from this crossing, so it can't be its parent.";
  await expect(field).toContainText(message);

  // saving is blocked: the modal stays open
  await save(page);
  await expect(field).toContainText(message);
  await expect(page.locator('.q-dialog')).toHaveCount(1);
});

test('a father is locked once a mother plant has pollen', async ({
  page,
  seed,
}) => {
  const { cultivar: mother, plants } = await seed.hierarchy();
  const father = await seed.cultivar();
  const pollen = await seed.pollen({ cultivarId: father.id });
  const crossing = await seed.crossing({
    motherCultivarId: mother.id,
    fatherCultivarId: father.id,
  });
  await seed.motherPlant({
    plantId: plants[0]!.id,
    crossingId: crossing.id,
    pollenId: pollen.id,
  });

  await page.goto(`/#/crossings/${crossing.id}`);
  await page.getByRole('button', { name: 'Edit', exact: true }).click();
  const field = formField(page, 'Father Cultivar');
  await expect(field).toContainText(
    "Mother plants rely on this crossing, therefore the value can't be changed.",
  );
  await expect(field.locator('input')).toHaveValue(father.display_name);
  await expect(field.locator('input')).toBeDisabled();
});

// Else a parent could be changed before the mother plants that lock it are
// known, and the field would lock with the changed value.
test('saved parents are not editable while the mother plants load', async ({
  page,
  seed,
}) => {
  const mother = await seed.cultivar();
  const father = await seed.cultivar();
  const crossing = await seed.crossing({
    motherCultivarId: mother.id,
    fatherCultivarId: father.id,
  });
  const release = await holdMotherPlantsQuery(page);

  await page.goto(`/#/crossings/${crossing.id}`);
  const mothersRequested = page.waitForRequest(isMotherPlantsQuery);
  await page.getByRole('button', { name: 'Edit', exact: true }).click();
  await mothersRequested;
  const motherInput = formField(page, 'Mother Cultivar').locator('input');
  const fatherInput = formField(page, 'Father Cultivar').locator('input');
  await expect(motherInput).toHaveValue(mother.display_name);
  await expect(motherInput).toBeDisabled();
  await expect(fatherInput).toHaveValue(father.display_name);
  await expect(fatherInput).toBeDisabled();

  // there are no mother plants, so the parents become editable
  release();
  await expect(motherInput).toBeEnabled();
  await expect(fatherInput).toBeEnabled();
});

test('saved parents are not editable while cached mother plants are refreshed', async ({
  page,
  seed,
}) => {
  const { cultivar: mother, plants } = await seed.hierarchy();
  const father = await seed.cultivar();
  const pollen = await seed.pollen({ cultivarId: father.id });
  const crossing = await seed.crossing({
    motherCultivarId: mother.id,
    fatherCultivarId: father.id,
  });
  const motherInput = formField(page, 'Mother Cultivar').locator('input');
  const fatherInput = formField(page, 'Father Cultivar').locator('input');

  // cache that there are no mother plants
  await page.goto(`/#/crossings/${crossing.id}`);
  await page.getByRole('button', { name: 'Edit', exact: true }).click();
  await expect(motherInput).toBeEnabled();
  await expect(fatherInput).toBeEnabled();
  // page.goto() would reload the page, which empties the cache
  await page.evaluate(() => (location.hash = '#/crossings'));
  await expectDialogClosed(page);

  // someone else adds one
  await seed.motherPlant({
    plantId: plants[0]!.id,
    crossingId: crossing.id,
    pollenId: pollen.id,
  });

  const release = await holdMotherPlantsQuery(page);
  await page.evaluate(
    (id) => (location.hash = `#/crossings/${id}`),
    crossing.id,
  );
  const mothersRequested = page.waitForRequest(isMotherPlantsQuery);
  await page.getByRole('button', { name: 'Edit', exact: true }).click();
  await mothersRequested;
  await expect(motherInput).toHaveValue(mother.display_name);
  await expect(motherInput).toBeDisabled();
  await expect(fatherInput).toHaveValue(father.display_name);
  await expect(fatherInput).toBeDisabled();

  release();
  const message =
    "Mother plants rely on this crossing, therefore the value can't be changed.";
  await expect(formField(page, 'Mother Cultivar')).toContainText(message);
  await expect(formField(page, 'Father Cultivar')).toContainText(message);
  await expect(motherInput).toBeDisabled();
  await expect(fatherInput).toBeDisabled();
});

test('saved parents stay locked if the mother plants fail to load', async ({
  page,
  seed,
}) => {
  const mother = await seed.cultivar();
  const father = await seed.cultivar();
  const crossing = await seed.crossing({
    motherCultivarId: mother.id,
    fatherCultivarId: father.id,
  });
  await page.route('**/v1/graphql', async (route) => {
    if (isMotherPlantsQuery(route.request())) {
      await route.fulfill({ json: { errors: [{ message: 'failed' }] } });
    } else {
      await route.continue();
    }
  });

  await page.goto(`/#/crossings/${crossing.id}`);
  await page.getByRole('button', { name: 'Edit', exact: true }).click();
  for (const [label, parent] of [
    ['Mother Cultivar', mother],
    ['Father Cultivar', father],
  ] as const) {
    const field = formField(page, label);
    await expect(field).toContainText(
      "Failed to load the crossing's mother plants, therefore the value can't be changed.",
    );
    await expect(field.locator('input')).toHaveValue(parent.display_name);
    await expect(field.locator('input')).toBeDisabled();
  }
});

// Crossings get a generated label ID (X + id zero-filled to 8 digits), shown
// on the detail page and in the list, found by the search and printed as a QR
// label.
test('crossings show their label id, are found by it and offer printing', async ({
  page,
  seed,
}) => {
  const crossing = await seed.crossing();

  await expectLabelIdShownSearchableAndPrintable(
    page,
    '/#/crossings',
    crossing.name,
    crossing.label_id,
  );
});

// The crossing query must load the orchard of its lots, else the column
// stays empty (#413).
test('the lots of a crossing show their orchard', async ({ page, seed }) => {
  const crossing = await seed.crossing();
  const orchard = await seed.orchard();
  const lot = await seed.lot({
    crossingId: crossing.id,
    orchardId: orchard.id,
  });

  await page.goto(`/#/crossings/${crossing.id}`);
  const lotRow = page
    .locator('.q-dialog tr')
    .filter({ hasText: lot.full_name });
  await expect(lotRow).toContainText(orchard.name);
});
