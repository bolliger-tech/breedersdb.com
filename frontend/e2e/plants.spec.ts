import { expect, test } from './support/fixtures';
import {
  expectDialogClosed,
  expectNotLoading,
  expectRowGone,
  formField,
  listRow,
  navigateInApp,
  save,
  saveButton,
  selectOption,
} from './support/locators';
import {
  failQuery,
  holdQuery,
  openEditFormUntilQuery,
  waitForQueryResponse,
} from './support/queries';

const MOTHER_PLANTS_COUNT_QUERY = 'MotherPlantsCount';
const IMMUTABLE_CULTIVAR_MESSAGE =
  'The plant is used as a mother plant. It can only be moved to a group of the same cultivar.';

// CRUD through the UI: 8-digit label id with uniqueness check, required
// group select plus row/rootstock/grafting selects, and elimination (plants
// offer no UI delete; the Eliminate button #-prefixes the label id and moves
// the plant to the "Disabled" tab).
test('plants can be created, viewed, edited and eliminated', async ({
  page,
  seed,
}) => {
  const group = await seed.plantGroup();
  const row = await seed.plantRow();
  const rootstock = await seed.rootstock();
  const grafting = await seed.grafting();
  const labelId = seed.labelId();

  // create
  await page.goto('/#/plants/new');
  await formField(page, 'Label ID').locator('input').fill(labelId);
  await selectOption(page, formField(page, 'Group'), group.display_name);
  await selectOption(page, formField(page, 'Row'), row.name);
  await selectOption(page, formField(page, 'Rootstock'), rootstock.name);
  await selectOption(page, formField(page, 'Grafting'), grafting.name);
  await save(page);
  await expectDialogClosed(page); // modal closed = saved
  await seed.trackByName('plants', labelId, 'label_id'); // cleanup even if the test fails below

  // list + search
  await page.goto(`/#/plants?s=${encodeURIComponent(labelId)}`);
  await expect(listRow(page, labelId)).toHaveCount(1);

  // view shows label id and the selected relations
  await listRow(page, labelId).click();
  await expect(page.getByRole('heading', { level: 2 })).toContainText(labelId);
  await expect(page.locator('.q-dialog')).toContainText(rootstock.name);
  await expect(page.locator('.q-dialog')).toContainText(grafting.name);

  // edit: move the plant along its row
  await page.getByRole('button', { name: 'Edit', exact: true }).click();
  await expect(formField(page, 'Label ID').locator('input')).toHaveValue(
    labelId,
  );
  await formField(page, 'Distance to row start').locator('input').fill('1.5');
  await save(page);
  await expectDialogClosed(page);
  await page.goto(`/#/plants?s=${encodeURIComponent(labelId)}`);
  await listRow(page, labelId).click();
  await expect(page.locator('.q-dialog')).toContainText('1.5');

  // eliminate (button on the view modal, with confirmation dialog; the view
  // modal itself stays open)
  await page.getByRole('button', { name: 'Eliminate', exact: true }).click();
  await page
    .locator('.q-dialog')
    .last()
    .getByRole('button', { name: 'Eliminate', exact: true })
    .click();
  await expect(page.locator('.q-dialog')).toHaveCount(1);

  // eliminating prefixes the label id with # and moves the plant from the
  // active tab to the disabled one. Assert the active tab with the *old*
  // label id: searching a #-prefixed one makes IndexPage switch the list to
  // the "All" tab (it watches `search` for exactly that), which puts the
  // eliminated plant back on screen 20ms later.
  const eliminatedLabel = `#${labelId}`;
  await expectRowGone(
    page,
    `/#/plants?tab=active&s=${encodeURIComponent(labelId)}`,
    labelId,
  );
  await page.goto(
    `/#/plants?tab=disabled&s=${encodeURIComponent(eliminatedLabel)}`,
  );
  await expect(listRow(page, eliminatedLabel)).toHaveCount(1);
});

// "Save & new copy" opens /plants/new/<id>: the copy is a new, active plant,
// so the template's elimination date must not carry over (#352).
test('a copy of an eliminated plant has no elimination date', async ({
  page,
  seed,
}) => {
  const group = await seed.plantGroup();
  const plant = await seed.plant({
    plantGroupId: group.id,
    dateEliminated: '2024-05-01',
  });

  await page.goto(`/#/plants/new/${plant.id}`);
  // the template is loaded once its group shows up
  await expect(formField(page, 'Group').locator('input')).toHaveValue(
    group.display_name,
  );
  await expect(formField(page, 'Date eliminated').locator('input')).toHaveValue(
    '',
  );
});

// Saving waits for the number of mother plants, else the user would get the raw
// error of the database.
test('moving a plant to another cultivar is validated once the mother plants are loaded', async ({
  page,
  seed,
}) => {
  const plant = await seed.plant();
  const otherGroup = await seed.plantGroup();
  await seed.motherPlant({ plantId: plant.id });
  const release = await holdQuery(page, MOTHER_PLANTS_COUNT_QUERY);

  await page.goto(`/#/plants/${plant.id}`);
  await openEditFormUntilQuery(page, MOTHER_PLANTS_COUNT_QUERY);
  const field = formField(page, 'Group');
  await selectOption(page, field, otherGroup.display_name);
  await saveButton(page).click();

  release();
  await expect(field).toContainText(IMMUTABLE_CULTIVAR_MESSAGE);
  await expect(page.locator('.q-dialog')).toHaveCount(1);
});

test('a mother plant can be moved to another group of its cultivar', async ({
  page,
  seed,
}) => {
  const { groups, plants } = await seed.hierarchy({ groups: 2 });
  const plant = plants[0]!;
  const sameCultivarGroup = groups[1]!;
  await seed.motherPlant({ plantId: plant.id });

  await page.goto(`/#/plants/${plant.id}`);
  await page.getByRole('button', { name: 'Edit', exact: true }).click();
  await selectOption(
    page,
    formField(page, 'Group'),
    sameCultivarGroup.display_name,
  );
  await save(page);
  await expectDialogClosed(page);

  await page.goto(`/#/plants/${plant.id}`);
  await expect(page.locator('.q-dialog')).toContainText(
    sameCultivarGroup.display_name,
  );
});

test('a plant without mother plants is moved to another cultivar once they are loaded', async ({
  page,
  seed,
}) => {
  const plant = await seed.plant();
  const otherGroup = await seed.plantGroup();
  const release = await holdQuery(page, MOTHER_PLANTS_COUNT_QUERY);

  await page.goto(`/#/plants/${plant.id}`);
  await page.getByRole('button', { name: 'Edit', exact: true }).click();
  await selectOption(page, formField(page, 'Group'), otherGroup.display_name);
  await saveButton(page).click();
  release();
  await expectDialogClosed(page);

  await page.goto(`/#/plants/${plant.id}`);
  await expect(page.locator('.q-dialog')).toContainText(
    otherGroup.display_name,
  );
});

test('moving a plant to another cultivar is validated with the refreshed instead of the cached number of mother plants', async ({
  page,
  seed,
}) => {
  const plant = await seed.plant();
  const otherGroup = await seed.plantGroup();
  const field = formField(page, 'Group');

  // cache that there are no mother plants
  await page.goto(`/#/plants/${plant.id}`);
  const countLoaded = waitForQueryResponse(page, MOTHER_PLANTS_COUNT_QUERY);
  await page.getByRole('button', { name: 'Edit', exact: true }).click();
  await countLoaded;
  await expectNotLoading(field);
  await navigateInApp(page, '/plants');
  await expectDialogClosed(page);

  // someone else adds one
  await seed.motherPlant({ plantId: plant.id });

  const release = await holdQuery(page, MOTHER_PLANTS_COUNT_QUERY);
  await navigateInApp(page, `/plants/${plant.id}`);
  await openEditFormUntilQuery(page, MOTHER_PLANTS_COUNT_QUERY);
  await selectOption(page, field, otherGroup.display_name);
  await saveButton(page).click();

  release();
  await expect(field).toContainText(IMMUTABLE_CULTIVAR_MESSAGE);
  await expect(page.locator('.q-dialog')).toHaveCount(1);
});

test('a mother plant can only be moved within its cultivar if the mother plants fail to load', async ({
  page,
  seed,
}) => {
  const { groups, plants } = await seed.hierarchy({ groups: 2 });
  const plant = plants[0]!;
  const sameCultivarGroup = groups[1]!;
  const otherGroup = await seed.plantGroup();
  await seed.motherPlant({ plantId: plant.id });
  await failQuery(page, MOTHER_PLANTS_COUNT_QUERY);

  await page.goto(`/#/plants/${plant.id}`);
  await page.getByRole('button', { name: 'Edit', exact: true }).click();
  const field = formField(page, 'Group');
  await selectOption(page, field, otherGroup.display_name);
  await save(page);
  const message =
    "Failed to load the plant's mother plants, therefore the cultivar can't be changed.";
  await expect(field).toContainText(message);
  await expect(page.locator('.q-dialog')).toHaveCount(1);

  await selectOption(page, field, sameCultivarGroup.display_name);
  await expect(field).not.toContainText(message);
  await save(page);
  await expectDialogClosed(page);

  await page.goto(`/#/plants/${plant.id}`);
  await expect(page.locator('.q-dialog')).toContainText(
    sameCultivarGroup.display_name,
  );
});
