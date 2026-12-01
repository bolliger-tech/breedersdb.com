import { enterPickerLabelId } from './support/attribute-flow';
import { expect, test } from './support/fixtures';
import {
  expectDialogClosed,
  expectRowGone,
  formField,
  listRow,
  save,
  selectOption,
} from './support/locators';

// Full CRUD through the UI: readonly label id, cultivar select, free-text
// name segment ("Breeding name", <= 25 chars) with async uniqueness check.
test('plant groups can be created, viewed, edited and deleted', async ({
  page,
  seed,
}) => {
  const cultivar = await seed.cultivar();
  const segment = `G${seed.uid()}`;
  const displayName = `${cultivar.display_name}.${segment}`;
  const renamed = `${cultivar.display_name}.${segment}R`;

  // create
  await page.goto('/#/groups/new');
  await selectOption(page, formField(page, 'Cultivar'), cultivar.display_name);
  await formField(page, 'Breeding name').locator('input').fill(segment);
  await save(page);
  await expectDialogClosed(page); // modal closed = saved
  await seed.trackByName('plant_groups', displayName, 'display_name'); // cleanup even if the test fails below

  // list + search
  await page.goto(`/#/groups?s=${encodeURIComponent(displayName)}`);
  await expect(listRow(page, displayName)).toHaveCount(1);

  // view
  await listRow(page, displayName).click();
  await expect(page.getByRole('heading', { level: 2 })).toContainText(
    displayName,
  );

  // edit the name segment
  await page.getByRole('button', { name: 'Edit', exact: true }).click();
  const segmentInput = formField(page, 'Breeding name').locator('input');
  await expect(segmentInput).toHaveValue(segment);
  await segmentInput.fill(`${segment}R`);
  await save(page);
  await expectDialogClosed(page);

  await page.goto(`/#/groups?s=${encodeURIComponent(renamed)}`);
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
    `/#/groups?s=${encodeURIComponent(renamed)}`,
    renamed,
  );
});

// Crossing names and the display names of lots, cultivars and groups share
// one namespace (DB trigger prevent_name_override_conflicts): the field
// rejects a clash before saving instead of showing the raw DB error.
test('a group display name cannot be a crossing name', async ({
  page,
  seed,
}) => {
  const group = await seed.plantGroup();
  const crossing = await seed.crossing();

  await page.goto(`/#/groups/${group.id}`);
  await page.getByRole('button', { name: 'Edit', exact: true }).click();
  const field = formField(page, 'Display name');
  await field.locator('input').fill(crossing.name);
  const message = 'This name is already used by a crossing.';
  await expect(field).toContainText(message);

  // saving is blocked: the modal stays open
  await save(page);
  await expect(field).toContainText(message);
  await expect(page.locator('.q-dialog')).toHaveCount(1);
});

// The plant group picker resolves a typed group label ID to the group, and a
// full code typed into the same field (as a keyboard scanner does) like a
// scanned label: lot codes show the "wrong label" error.
test('the plant group picker selects a group by its label id', async ({
  page,
  seed,
}) => {
  const group = await seed.plantGroup();

  // leading zeros may be omitted
  await enterPickerLabelId(
    page,
    seed,
    '/#/groups/attribute',
    'plant-group',
    String(group.id),
  );
  await expect(page.getByRole('heading', { level: 2 })).toHaveText(
    group.label_id,
  );
});

// '#' marks eliminated plants, which aren't picked: a typed '#' code is looked
// up as a plant, not as a group label ID.
test('the plant group picker reads a typed plant code as a plant', async ({
  page,
  seed,
}) => {
  await enterPickerLabelId(
    page,
    seed,
    '/#/groups/attribute',
    'plant-group',
    '#99999999',
  );
  await expect(formField(page, 'Label ID')).toContainText(
    'Plant #99999999 not found',
  );
});

test('the plant group picker rejects a lot label', async ({ page, seed }) => {
  await enterPickerLabelId(
    page,
    seed,
    '/#/groups/attribute',
    'plant-group',
    'L00000001',
  );
  await expect(formField(page, 'Label ID')).toContainText(
    'This is a lot label. Scan a group label.',
  );
});

// Continue re-emits the picker's (empty) selection, which must not query
// the groups by an empty label ID.
test('the plant group picker does not look up a rejected label', async ({
  page,
  seed,
}) => {
  const group = await seed.plantGroup();
  let emptyLookups = 0;
  page.on('request', (request) => {
    const body = request.postData() ?? '';
    if (body.includes('PlantGroupByLabelId') && body.includes('"labelId":""'))
      emptyLookups++;
  });

  await enterPickerLabelId(
    page,
    seed,
    '/#/groups/attribute',
    'plant-group',
    'L00000001',
  );
  await expect(formField(page, 'Label ID')).toContainText(
    'This is a lot label. Scan a group label.',
  );
  await page.getByRole('button', { name: 'Continue' }).last().click();

  // a later lookup's response proves an earlier one would have been sent
  const input = formField(page, 'Label ID').locator('input');
  await input.fill(String(group.id));
  await input.press('Enter');
  await expect(page.getByRole('heading', { level: 2 })).toHaveText(
    group.label_id,
  );
  expect(emptyLookups).toBe(0);
});
