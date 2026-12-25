import { enterPickerLabelId, walkToEntityStep } from './support/attribute-flow';
import { expect, test } from './support/fixtures';
import type { Page } from '@playwright/test';
import type { Seeder } from './support/seed';
import {
  expectDialogClosed,
  expectLocked,
  expectRowGone,
  formField,
  highlightedMenuItem,
  INPUT_DEBOUNCE_MS,
  listRow,
  navigateInApp,
  plantGroupProposals,
  proposedPlantGroupName,
  save,
  selectOption,
} from './support/locators';
import { failQuery, holdQuery, isQuery } from './support/queries';

const MOTHER_PLANTS_COUNT_QUERY = 'MotherPlantsWithPlantGroupCount';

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

// Else the cultivar could be changed before the mother plants that lock it are
// known, and the field would lock with the changed value.
test('the cultivar of a saved group is not editable while the mother plants load', async ({
  page,
  seed,
}) => {
  const cultivar = await seed.cultivar();
  const group = await seed.plantGroup({ cultivarId: cultivar.id });
  const release = await holdQuery(page, MOTHER_PLANTS_COUNT_QUERY);

  await page.goto(`/#/groups/${group.id}`);
  const countRequested = page.waitForRequest((request) =>
    isQuery(request, MOTHER_PLANTS_COUNT_QUERY),
  );
  await page.getByRole('button', { name: 'Edit', exact: true }).click();
  await countRequested;
  const input = formField(page, 'Cultivar').locator('input');
  await expectLocked(input, cultivar.display_name);

  // there are no mother plants, so the cultivar becomes editable
  release();
  await expect(input).toBeEnabled();
});

test('the cultivar of a saved group is not editable while a cached number of mother plants is refreshed', async ({
  page,
  seed,
}) => {
  const { cultivar, groups, plants } = await seed.hierarchy();
  const groupPath = `/groups/${groups[0]!.id}`;
  const field = formField(page, 'Cultivar');
  const input = field.locator('input');

  // cache that there are no mother plants
  await page.goto(`/#${groupPath}`);
  await page.getByRole('button', { name: 'Edit', exact: true }).click();
  await expect(input).toBeEnabled();
  await navigateInApp(page, '/groups');
  await expectDialogClosed(page);

  // someone else adds one
  await seed.motherPlant({ plantId: plants[0]!.id });

  const release = await holdQuery(page, MOTHER_PLANTS_COUNT_QUERY);
  await navigateInApp(page, groupPath);
  const countRequested = page.waitForRequest((request) =>
    isQuery(request, MOTHER_PLANTS_COUNT_QUERY),
  );
  await page.getByRole('button', { name: 'Edit', exact: true }).click();
  await countRequested;
  await expectLocked(input, cultivar.display_name);

  release();
  await expect(field).toContainText(
    'Cultivar cannot be changed, once a plant of the group is used as a mother plant.',
  );
  await expectLocked(input, cultivar.display_name);
});

test('the cultivar of a saved group stays locked if the mother plants fail to load', async ({
  page,
  seed,
}) => {
  const cultivar = await seed.cultivar();
  const group = await seed.plantGroup({ cultivarId: cultivar.id });
  await failQuery(page, MOTHER_PLANTS_COUNT_QUERY);

  await page.goto(`/#/groups/${group.id}`);
  await page.getByRole('button', { name: 'Edit', exact: true }).click();
  const field = formField(page, 'Cultivar');
  await expect(field).toContainText(
    "Failed to load the group's mother plants, therefore the value can't be changed.",
  );
  await expectLocked(field.locator('input'), cultivar.display_name);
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

// The switch next to the label ID field tells whether a short number is a
// group or a plant label ID. Switching keeps the typed number until the user
// confirms it, and the choice is kept across page loads.
test('the plant group picker reads a short number as a plant label id on request', async ({
  page,
  seed,
}) => {
  const group = await seed.plantGroup();
  const plant = await seed.plant({ plantGroupId: group.id, leadingZero: true });
  const shortLabelId = plant.label_id.replace(/^0+/, '');

  await enterPickerLabelId(
    page,
    seed,
    '/#/groups/attribute',
    'plant-group',
    shortLabelId,
  );
  await expect(formField(page, 'Label ID')).toContainText(
    `Group G${plant.label_id} not found`,
  );

  await formField(page, 'Label type')
    .getByRole('button', { name: 'Plant', exact: true })
    .click();
  const field = formField(page, 'Label ID');
  await expect(field.locator('input')).toHaveValue(shortLabelId);
  await expect(field).not.toContainText('not found');

  await field.locator('input').press('Enter');
  await expect(page.getByRole('heading', { level: 2 })).toHaveText(
    group.label_id,
  );

  const attribute = await seed.attribute({ dataType: 'TEXT' });
  const form = await seed.attributionForm([{ id: attribute.id }]);
  await walkToEntityStep(
    page,
    '/#/groups/attribute',
    'plant-group',
    'label-id',
    form.name,
  );
  // check before the lookup: a found group advances to the next step, which
  // removes the switch
  await expect(
    formField(page, 'Label type').getByRole('button', {
      name: 'Plant',
      exact: true,
    }),
  ).toHaveAttribute('aria-pressed', 'true');
  await field.locator('input').fill(shortLabelId);
  await field.locator('input').press('Enter');
  await expect(page.getByRole('heading', { level: 2 })).toHaveText(
    group.label_id,
  );
});

// The disabled error comes from the last looked up group, which must not
// outlive the typed number it was looked up for.
test('the plant group picker clears the disabled error when switching the label type', async ({
  page,
  seed,
}) => {
  const group = await seed.plantGroup({ disabled: true });

  await enterPickerLabelId(
    page,
    seed,
    '/#/groups/attribute',
    'plant-group',
    String(group.id),
  );
  const field = formField(page, 'Label ID');
  await expect(field).toContainText("Disabled groups can't be used here");

  await formField(page, 'Label type')
    .getByRole('button', { name: 'Plant', exact: true })
    .click();
  await expect(field.locator('input')).toHaveValue(String(group.id));
  await expect(field).not.toContainText("Disabled groups can't be used here");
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

// The group select of a new plant proposes groups to create below the
// existing options. The arrow keys move a highlight through both lists while
// the focus stays in the input.
async function typeIntoGroupSelect(page: Page, term: string) {
  await page.goto('/#/plants/new');
  const input = formField(page, 'Group').locator('input');
  await input.click();
  await input.fill(term);
  await page.waitForTimeout(INPUT_DEBOUNCE_MS + 100);
  return input;
}

async function pressDownUntilHighlighted(page: Page, text: string) {
  for (let i = 0; i < 5; i++) {
    await page.keyboard.press('ArrowDown');
    if ((await highlightedMenuItem(page).innerText()).includes(text)) return;
  }
  throw new Error(`"${text}" was never highlighted`);
}

async function seedLotWithGroup(seed: Seeder) {
  const crossing = await seed.crossing();
  const lot = await seed.lot({ crossingId: crossing.id });
  const cultivar = await seed.cultivar({ lotId: lot.id });
  const group = await seed.plantGroup({
    cultivarId: cultivar.id,
    nameSegment: 'A',
  });
  return { term: `${crossing.name}.${lot.name_segment}.`, group };
}

test('arrow down cycles through the options and the group proposals', async ({
  page,
  seed,
}) => {
  const { term } = await seedLotWithGroup(seed);
  await typeIntoGroupSelect(page, term);
  // group A as option; group S in the cultivar and in the next free cultivar
  await expect(plantGroupProposals(page)).toHaveCount(2);
  await expect(page.locator('.q-menu .q-item')).toHaveCount(3);

  const highlighted: string[] = [];
  for (let i = 0; i < 6; i++) {
    await page.keyboard.press('ArrowDown');
    highlighted.push(await highlightedMenuItem(page).innerText());
  }

  expect(new Set(highlighted.slice(0, 3)).size).toBe(3);
  expect(highlighted.slice(3)).toEqual(highlighted.slice(0, 3));
});

test('enter creates the highlighted group proposal and selects it', async ({
  page,
  seed,
}) => {
  const { term } = await seedLotWithGroup(seed);
  const input = await typeIntoGroupSelect(page, term);
  const lastProposal = plantGroupProposals(page).last();
  const name = await proposedPlantGroupName(lastProposal);

  await pressDownUntilHighlighted(page, await lastProposal.innerText());
  await page.keyboard.press('Enter');

  // a second create would fail on the unique name and log a console error
  await expect(input).toHaveValue(name);
});

test('enter creates the only group proposal without existing options', async ({
  page,
  seed,
}) => {
  const { term } = await seedLotWithGroup(seed);
  const input = await typeIntoGroupSelect(page, `${term}999`);
  await expect(plantGroupProposals(page)).toHaveCount(1);
  const name = await proposedPlantGroupName(plantGroupProposals(page));

  await page.keyboard.press('Enter');

  await expect(input).toHaveValue(name);
});

test('enter right after typing waits for the proposals of the typed term', async ({
  page,
  seed,
}) => {
  const { term } = await seedLotWithGroup(seed);
  const input = await typeIntoGroupSelect(page, `${term}999.NE`);
  await expect(plantGroupProposals(page)).toHaveCount(1);

  // within the debounce, the proposal still belongs to the group NE
  await page.keyboard.type('U');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(INPUT_DEBOUNCE_MS + 100);
  await expect(input).toHaveValue(`${term}999.NEU`);

  const name = await proposedPlantGroupName(plantGroupProposals(page));
  expect(name).toMatch(/\.NEU$/);
  await page.keyboard.press('Enter');
  await expect(input).toHaveValue(name);
});

test('enter selects the highlighted existing group', async ({ page, seed }) => {
  const { term, group } = await seedLotWithGroup(seed);
  const input = await typeIntoGroupSelect(page, term);
  await expect(plantGroupProposals(page)).toHaveCount(2);

  await pressDownUntilHighlighted(page, group.display_name);
  await page.keyboard.press('Enter');

  await expect(input).toHaveValue(group.display_name);
});

test('hover highlights options and group proposals alike, one at a time', async ({
  page,
  seed,
}) => {
  const { term, group } = await seedLotWithGroup(seed);
  await typeIntoGroupSelect(page, term);
  await expect(plantGroupProposals(page)).toHaveCount(2);
  const option = page
    .locator('.q-menu [role="option"]')
    .filter({ hasText: group.display_name });
  const proposal = plantGroupProposals(page).first();

  await option.hover();
  await expect(highlightedMenuItem(page)).toHaveCount(1);
  await expect(highlightedMenuItem(page)).toContainText(group.display_name);

  await proposal.hover();
  await expect(highlightedMenuItem(page)).toHaveCount(1);
  await expect(proposal).toHaveClass(/q-manual-focusable--focused/);

  await option.hover();
  await expect(highlightedMenuItem(page)).toHaveCount(1);
  await expect(highlightedMenuItem(page)).toContainText(group.display_name);
});
