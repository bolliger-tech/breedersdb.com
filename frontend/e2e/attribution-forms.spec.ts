import type { Page } from '@playwright/test';
import { expect, test } from './support/fixtures';
import {
  expectDialogClosed,
  expectRowGone,
  formField,
  formFieldAttributeInput,
  formFieldRows,
  listRow,
  rowDeleteButton,
  save,
  selectOption,
} from './support/locators';
import { walkToForm } from './support/attribute-flow';
import type { Seeder } from './support/seed';

// Full CRUD through the UI: the form is composed via the "Add Field"
// attribute picker; each picked field row carries a required flag
// ("Warn if not filled out") and can be reordered by drag and drop.
test('attribution forms can be created, viewed, edited and deleted', async ({
  page,
  seed,
}) => {
  const attrA = await seed.attribute({ dataType: 'INTEGER' });
  const attrB = await seed.attribute({ dataType: 'TEXT' });
  const name = `E2E UI Form ${seed.uid()}`;
  const renamed = `${name} renamed`;

  // create: pick both attributes, flag the first as required
  await page.goto('/#/attribution-forms/new');
  await formField(page, 'Name').locator('input').fill(name);
  await selectOption(page, formField(page, 'Add Field'), attrA.name, {
    resets: true,
  });
  await selectOption(page, formField(page, 'Add Field'), attrB.name, {
    resets: true,
  });
  await page
    .getByText('Warn if not filled out', { exact: true })
    .first()
    .click();
  await save(page);
  await expectDialogClosed(page); // modal closed = saved
  await seed.trackByName('attribution_forms', name); // cleanup even if the test fails below

  // list + search
  await page.goto(`/#/attribution-forms?s=${encodeURIComponent(name)}`);
  await expect(listRow(page, name)).toHaveCount(1);

  // view shows both fields
  await listRow(page, name).click();
  await expect(page.getByRole('heading', { level: 2 })).toContainText(name);
  await expect(page.locator('.q-dialog')).toContainText(attrA.name);
  await expect(page.locator('.q-dialog')).toContainText(attrB.name);

  // edit: rename and check the picked fields kept their order and flags
  await page.getByRole('button', { name: 'Edit', exact: true }).click();
  const nameInput = formField(page, 'Name').locator('input');
  await expect(nameInput).toHaveValue(name);
  await expect(page.locator('.q-dialog .q-select input').first()).toHaveValue(
    attrA.name,
  );
  await expect(
    page.locator('.q-dialog [role="checkbox"]').first(),
  ).toHaveAttribute('aria-checked', 'true');
  await nameInput.fill(renamed);
  await save(page);
  await expectDialogClosed(page);

  await page.goto(`/#/attribution-forms?s=${encodeURIComponent(renamed)}`);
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
    `/#/attribution-forms?s=${encodeURIComponent(renamed)}`,
    renamed,
  );
});

async function toggleAttributeDisabled(
  page: Page,
  attributeId: number,
): Promise<void> {
  await page.goto(`/#/attributes/${attributeId}/edit`);
  await switchDisabledAndSave(page);
}

async function switchDisabledAndSave(page: Page): Promise<void> {
  await formField(page, 'Disabled').locator('.q-toggle').click();
  await save(page);
  await expectDialogClosed(page);
}

// page.goto loads a fresh document (see fixtures.ts), which empties the query
// cache. A hash change keeps it.
async function navigateInApp(page: Page, path: string): Promise<void> {
  await page.evaluate((hash) => {
    window.location.hash = hash;
  }, path);
}

async function expectFieldRows(
  page: Page,
  fields: { name: string; required: boolean }[],
): Promise<void> {
  await expect(formFieldRows(page)).toHaveCount(fields.length);
  for (const [index, field] of fields.entries()) {
    const row = formFieldRows(page).nth(index);
    await expect(formFieldAttributeInput(row)).toHaveValue(field.name);
    await expect(row.getByRole('checkbox')).toHaveAttribute(
      'aria-checked',
      String(field.required),
    );
  }
}

// A form with three fields. The middle one is required and gets disabled.
async function seedFormWithDisabledField(page: Page, seed: Seeder) {
  const first = await seed.attribute({ dataType: 'TEXT' });
  const disabled = await seed.attribute({ dataType: 'TEXT' });
  const last = await seed.attribute({ dataType: 'TEXT' });
  const form = await seed.attributionForm([
    { id: first.id },
    { id: disabled.id, required: true },
    { id: last.id },
  ]);
  await toggleAttributeDisabled(page, disabled.id);
  return { first, disabled, last, form };
}

test('saving a form keeps the field of a disabled attribute', async ({
  page,
  seed,
}) => {
  const { first, disabled, last, form } = await seedFormWithDisabledField(
    page,
    seed,
  );

  await page.goto(`/#/attribution-forms/${form.id}/edit`);
  await formField(page, 'Name').locator('input').fill(`${form.name} renamed`);
  await save(page);
  await expectDialogClosed(page);

  await toggleAttributeDisabled(page, disabled.id);

  await page.goto(`/#/attribution-forms/${form.id}/edit`);
  await expect(formField(page, 'Name').locator('input')).toHaveValue(
    `${form.name} renamed`,
  );
  await expectFieldRows(page, [
    { name: first.name, required: false },
    { name: disabled.name, required: true },
    { name: last.name, required: false },
  ]);
});

test('the form editor marks the field of a disabled attribute', async ({
  page,
  seed,
}) => {
  const { first, disabled, last, form } = await seedFormWithDisabledField(
    page,
    seed,
  );
  const dialog = page.locator('.q-dialog');

  await page.goto(`/#/attribution-forms/${form.id}/edit`);
  await expectFieldRows(page, [
    { name: first.name, required: false },
    { name: disabled.name, required: true },
    { name: last.name, required: false },
  ]);
  for (const [index, badges] of [0, 1, 0].entries()) {
    await expect(
      formFieldRows(page).nth(index).getByText('Disabled', { exact: true }),
    ).toHaveCount(badges);
  }

  // only the inputs in the preview are labelled with the attribute name
  await expect(formField(dialog, first.name)).toBeVisible();
  await expect(formField(dialog, last.name)).toBeVisible();
  await expect(dialog.getByText(disabled.name)).toHaveCount(0);

  // its inputs are locked, those of the other fields are not
  const disabledRow = formFieldRows(page).nth(1);
  await expect(formFieldAttributeInput(disabledRow)).toBeDisabled();
  await expect(disabledRow.getByRole('checkbox')).toBeDisabled();
  const firstRow = formFieldRows(page).nth(0);
  await expect(formFieldAttributeInput(firstRow)).toBeEnabled();
  await expect(firstRow.getByRole('checkbox')).toBeEnabled();

  // the attribute is not offered for selection
  await formField(dialog, 'Add Field').locator('input').fill(disabled.name);
  await expect(page.locator('.q-menu')).toContainText('No results');
});

test('a removed field of a disabled attribute stays removed', async ({
  page,
  seed,
}) => {
  const { first, disabled, last, form } = await seedFormWithDisabledField(
    page,
    seed,
  );

  await page.goto(`/#/attribution-forms/${form.id}/edit`);
  const disabledRow = formFieldRows(page).nth(1);
  await expect(formFieldAttributeInput(disabledRow)).toHaveValue(disabled.name);
  await rowDeleteButton(disabledRow).click();
  await save(page);
  await expectDialogClosed(page);

  await toggleAttributeDisabled(page, disabled.id);

  await page.goto(`/#/attribution-forms/${form.id}/edit`);
  await expectFieldRows(page, [
    { name: first.name, required: false },
    { name: last.name, required: false },
  ]);
});

test('a disabled attribute is hidden outside of the form editor', async ({
  page,
  seed,
}) => {
  const { first, disabled, last, form } = await seedFormWithDisabledField(
    page,
    seed,
  );
  const cultivar = await seed.cultivar();

  // attributing
  await walkToForm(page, form.name, cultivar.display_name);
  await expect(formField(page, first.name)).toBeVisible();
  await expect(formField(page, last.name)).toBeVisible();
  await expect(page.getByText(disabled.name)).toHaveCount(0);

  // list
  await page.goto(`/#/attribution-forms?s=${encodeURIComponent(form.name)}`);
  await expect(listRow(page, form.name)).toContainText(first.name);
  await expect(listRow(page, form.name)).not.toContainText(disabled.name);

  // detail view
  await listRow(page, form.name).click();
  const dialog = page.locator('.q-dialog');
  await expect(formField(dialog, first.name)).toBeVisible();
  await expect(formField(dialog, last.name)).toBeVisible();
  await expect(dialog.getByText(disabled.name)).toHaveCount(0);

  // a new form created from this one as template
  await page.goto(`/#/attribution-forms/new/${form.id}`);
  await expectFieldRows(page, [
    { name: first.name, required: false },
    { name: last.name, required: false },
  ]);
});

test('enabling the only attribute of a form updates the cached views', async ({
  page,
  seed,
}) => {
  const attribute = await seed.attribute({ dataType: 'TEXT' });
  const form = await seed.attributionForm([{ id: attribute.id }]);
  await toggleAttributeDisabled(page, attribute.id);

  const listPath = `/attribution-forms?s=${encodeURIComponent(form.name)}`;
  const viewPath = `/attribution-forms/${form.id}`;
  const templatePath = `/attribution-forms/new/${form.id}`;
  const dialog = page.locator('.q-dialog');
  const noFields = dialog.getByText('This form has no fields.');

  // visit all views to cache them without the disabled attribute
  await page.goto(`/#${listPath}`);
  await expect(listRow(page, form.name)).toHaveCount(1);
  await expect(listRow(page, form.name)).not.toContainText(attribute.name);
  await navigateInApp(page, viewPath);
  await expect(dialog.getByRole('heading', { level: 2 })).toContainText(
    form.name,
  );
  await expect(noFields).toBeVisible();
  await navigateInApp(page, templatePath);
  await expect(formField(dialog, 'Add Field')).toBeVisible();
  await expectFieldRows(page, []);

  await navigateInApp(page, `/attributes/${attribute.id}/edit`);
  await switchDisabledAndSave(page);

  await navigateInApp(page, listPath);
  await expect(listRow(page, form.name)).toContainText(attribute.name);
  await navigateInApp(page, viewPath);
  await expect(formField(dialog, attribute.name)).toBeVisible();
  await navigateInApp(page, templatePath);
  await expectFieldRows(page, [{ name: attribute.name, required: false }]);
});
