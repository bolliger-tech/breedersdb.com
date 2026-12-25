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

// Full CRUD through the UI: the crossing must declare the selected plant's
// cultivar as its mother cultivar, so the spec seeds a full hierarchy plus a
// matching crossing.
test('mother plants can be created, viewed, edited and deleted', async ({
  page,
  seed,
}) => {
  const { cultivar, plants } = await seed.hierarchy();
  const crossing = await seed.crossing({ motherCultivarId: cultivar.id });
  const plant = plants[0]!;
  const name = `E2E UI Mother ${seed.uid()}`;
  const renamed = `${name} renamed`;

  // create
  await page.goto('/#/mother-plants/new');
  await formField(page, 'Name').locator('input').fill(name);
  await selectOption(page, formField(page, 'Crossing'), crossing.name);
  await selectOption(page, formField(page, 'Plant (label ID)'), plant.label_id);
  await save(page);
  await expectDialogClosed(page); // modal closed = saved
  await seed.trackByName('mother_plants', name); // cleanup even if the test fails below

  // list + search
  await page.goto(`/#/mother-plants?s=${encodeURIComponent(name)}`);
  await expect(listRow(page, name)).toHaveCount(1);

  // view shows name, crossing and plant
  await listRow(page, name).click();
  await expect(page.getByRole('heading', { level: 2 })).toContainText(name);
  await expect(page.locator('.q-dialog')).toContainText(crossing.name);
  await expect(page.locator('.q-dialog')).toContainText(plant.label_id);

  // edit
  await page.getByRole('button', { name: 'Edit', exact: true }).click();
  const nameInput = formField(page, 'Name').locator('input');
  await expect(nameInput).toHaveValue(name);
  await nameInput.fill(renamed);
  await save(page);
  await expectDialogClosed(page);

  await page.goto(`/#/mother-plants?s=${encodeURIComponent(renamed)}`);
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
    `/#/mother-plants?s=${encodeURIComponent(renamed)}`,
    renamed,
  );
});

// The pollen must be of the crossing's father cultivar, so the father has to be
// known first.
test('pollen can only be set if the crossing has a father cultivar', async ({
  page,
  seed,
}) => {
  const { cultivar: mother, plants } = await seed.hierarchy();
  const father = await seed.cultivar();
  const pollen = await seed.pollen({ cultivarId: father.id });
  const withoutFather = await seed.crossing({ motherCultivarId: mother.id });
  const withFather = await seed.crossing({
    motherCultivarId: mother.id,
    fatherCultivarId: father.id,
  });
  const motherPlant = await seed.motherPlant({
    plantId: plants[0]!.id,
    crossingId: withoutFather.id,
  });
  let updateRequests = 0;
  page.on('request', (request) => {
    if (request.postData()?.includes('UpdateMotherPlant')) updateRequests++;
  });

  await page.goto(`/#/mother-plants/${motherPlant.id}`);
  await page.getByRole('button', { name: 'Edit', exact: true }).click();
  const field = formField(page, 'Pollen');
  const message =
    'The crossing must have a father cultivar before pollen can be assigned to its mother plants.';
  await selectOption(page, field, pollen.name);
  await expect(field).toContainText(message);

  // saving is blocked: the modal stays open and nothing is sent
  await save(page);
  await expect(page.getByText('Invalid form fields')).toBeVisible();
  expect(updateRequests).toBe(0);

  // a crossing with the father of the pollen is accepted
  await selectOption(page, formField(page, 'Crossing'), withFather.name);
  await expect(field).not.toContainText(message);
  await save(page);
  await expectDialogClosed(page);
  expect(updateRequests).toBe(1);
});

// Mother plants get a generated label ID (M + id zero-filled to 8 digits),
// shown on the detail page and in the list, found by the search and printed as
// a QR label.
test('mother plants show their label id, are found by it and offer printing', async ({
  page,
  seed,
}) => {
  const motherPlant = await seed.motherPlant();

  // digits alone also match the label id
  await page.goto(`/#/mother-plants?s=${motherPlant.id}`);
  await expect(listRow(page, motherPlant.name)).toHaveCount(1);

  await expectLabelIdShownSearchableAndPrintable(
    page,
    '/#/mother-plants',
    motherPlant.name,
    motherPlant.label_id,
  );
});
