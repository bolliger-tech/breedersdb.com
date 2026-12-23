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

// The pollen of a mother plant must be of its crossing's father cultivar. If
// the pollen was recorded first, the father can still be set, but only to the
// pollen's cultivar (#412).
test('an empty father can only be set to the cultivar of the pollen', async ({
  page,
  seed,
}) => {
  const { cultivar: mother, plants } = await seed.hierarchy();
  const father = await seed.cultivar();
  const other = await seed.cultivar();
  const pollen = await seed.pollen({ cultivarId: father.id });
  const crossing = await seed.crossing({ motherCultivarId: mother.id });
  await seed.motherPlant({
    plantId: plants[0]!.id,
    crossingId: crossing.id,
    pollenId: pollen.id,
  });
  let updateRequests = 0;
  page.on('request', (request) => {
    if (request.postData()?.includes('UpdateCrossing')) updateRequests++;
  });

  await page.goto(`/#/crossings/${crossing.id}`);
  await page.getByRole('button', { name: 'Edit', exact: true }).click();
  const field = formField(page, 'Father Cultivar');
  const message = `The selected cultivar (${other.display_name}) does not match the cultivar of the pollen of the crossing's mother plants (${father.display_name}).`;
  await selectOption(page, field, other.display_name);
  await expect(field).toContainText(message);

  // saving is blocked: the modal stays open and nothing is sent
  await save(page);
  await expect(page.getByText('Invalid form fields')).toBeVisible();
  await expect(field).toContainText(message);
  expect(updateRequests).toBe(0);

  await selectOption(page, field, father.display_name);
  await expect(field).not.toContainText(message);
  await save(page);
  await expectDialogClosed(page);
  expect(updateRequests).toBe(1);

  // once saved, the father is locked
  await page.goto(`/#/crossings/${crossing.id}`);
  await page.getByRole('button', { name: 'Edit', exact: true }).click();
  await expect(field.locator('input')).toHaveValue(father.display_name);
  await expect(field.locator('input')).toBeDisabled();
  await expect(field).toContainText(
    "Mother plants rely on this crossing, therefore the value can't be changed.",
  );
});

// Else the father could be cleared before the pollen that locks it is known,
// and the field would lock while empty.
test('a saved father is not editable while the mother plants load', async ({
  page,
  seed,
}) => {
  const father = await seed.cultivar();
  const crossing = await seed.crossing({ fatherCultivarId: father.id });
  let respond = () => {};
  const released = new Promise<void>((resolve) => (respond = resolve));
  await page.route('**/v1/graphql', async (route) => {
    if (route.request().postData()?.includes('query MotherPlants(')) {
      await released;
    }
    await route.continue();
  });

  await page.goto(`/#/crossings/${crossing.id}`);
  const mothersRequested = page.waitForRequest((request) =>
    Boolean(request.postData()?.includes('query MotherPlants(')),
  );
  await page.getByRole('button', { name: 'Edit', exact: true }).click();
  await mothersRequested;
  const input = formField(page, 'Father Cultivar').locator('input');
  await expect(input).toHaveValue(father.display_name);
  await expect(input).toBeDisabled();

  // no mother plant has pollen, so the father becomes editable
  respond();
  await expect(input).toBeEnabled();
});

test('no father can be set if the pollen is of several cultivars', async ({
  page,
  seed,
}) => {
  const { cultivar: mother, plants } = await seed.hierarchy({
    plantsPerGroup: 2,
  });
  const crossing = await seed.crossing({ motherCultivarId: mother.id });
  const fathers = [await seed.cultivar(), await seed.cultivar()];
  for (const [i, father] of fathers.entries()) {
    const pollen = await seed.pollen({ cultivarId: father.id });
    await seed.motherPlant({
      plantId: plants[i]!.id,
      crossingId: crossing.id,
      pollenId: pollen.id,
    });
  }
  const renamed = `R${crossing.name.slice(1)}`;

  await page.goto(`/#/crossings/${crossing.id}`);
  await page.getByRole('button', { name: 'Edit', exact: true }).click();
  const field = formField(page, 'Father Cultivar');
  const message = "so the father cultivar can't be set";
  await selectOption(page, field, fathers[0]!.display_name);
  await expect(field).toContainText(message);
  for (const father of fathers) {
    await expect(field).toContainText(father.display_name);
  }

  // an empty father is valid
  await field.getByRole('button', { name: 'Clear' }).click();
  await expect(field).not.toContainText(message);
  await formField(page, 'Name').locator('input').fill(renamed);
  await save(page);
  await expectDialogClosed(page);
  await page.goto(`/#/crossings?s=${encodeURIComponent(renamed)}`);
  await expect(listRow(page, renamed)).toHaveCount(1);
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
