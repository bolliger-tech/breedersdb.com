import type { Locator, Page } from '@playwright/test';
import { expect } from '@playwright/test';
import { formField, selectOption } from './locators';
import type { PickerEntityType } from 'src/utils/scannedCodeUtils';
import { preseedPickerInputMethod } from './picker';
import type { Seeder } from './seed';

// Walk the attribution stepper up to the attribution form: select the form,
// set the author and pick the cultivar by name (which auto-advances to the
// form step).
export async function walkToForm(
  page: Page,
  formName: string,
  cultivarName: string,
  opts: { repeat?: number } = {},
): Promise<void> {
  await preseedPickerInputMethod(page, 'cultivar', 'name');
  // addInitScript only runs on a fresh document; goto guarantees one (see
  // fixtures.ts), so the preseeded picker mode is in place no matter where
  // the caller navigated before.
  await page.goto('/#/cultivars/attribute');

  // completed step panels stay rendered — the active step's button is last
  const continueButton = () =>
    page.getByRole('button', { name: 'Continue' }).last();

  await selectOption(page, formField(page, 'Select form'), formName);
  await continueButton().click();

  await formField(page, 'Who collects the data?')
    .locator('input')
    .fill('E2E Robot');
  if (opts.repeat) {
    await formField(page, 'Repeat').locator('.q-toggle').click();
    await formField(page, 'Number of attributions per object')
      .locator('input')
      .fill(String(opts.repeat));
  }
  await continueButton().click();

  await selectOption(page, formField(page, 'Cultivar name'), cultivarName, {
    resets: true,
  });
  await expect(page.getByRole('heading', { level: 2 })).toContainText(
    cultivarName,
  );
  // The form shows before the step transition ends, and once it ends the app
  // scrolls to the top (AttributionAddSteps' onAfterTransition). Interacting
  // earlier gets scrolled away, e.g. an open q-select menu ends up off-screen.
  // BaseStepper sets data-settled-step once that scroll is done.
  await expect(page.locator('.base-stepper')).toHaveAttribute(
    'data-settled-step',
    String(ATTRIBUTION_FORM_STEP),
  );
}

const ATTRIBUTION_FORM_STEP = 4;

// Set a photo on the attribution form and wait until the picked file has
// been processed (resized + hashed) — the preview image turning visible is
// the signal that the form actually holds the value. Clicking save earlier
// races the processing and the photo is silently dropped ("Nothing to save"
// when it is the only value).
export async function uploadPhoto(
  page: Page,
  fieldLabel: string,
  filePath: string,
): Promise<void> {
  const field = formField(page, fieldLabel);
  await field.locator('input[type="file"]').setInputFiles(filePath);
  await expect(
    field.locator('.attribute-form-input-photo__preview'),
  ).toBeVisible();
}

export function attributionSaveButton(page: Page): Locator {
  return page.locator('.attribute-form-save-btn .q-btn');
}

export async function saveAttribution(page: Page): Promise<void> {
  await attributionSaveButton(page).click();
  await expectAttributionSaved(page);
}

// Reopens the attribution in the form, through the toast of its save.
export async function editSavedAttribution(page: Page): Promise<void> {
  await page
    .locator('.q-notification')
    .getByRole('button', { name: 'Edit' })
    .click();
}

// The toast of an earlier save can still be visible.
async function expectAttributionSaved(page: Page): Promise<void> {
  await expect(page.locator('.q-notification').last()).toContainText(
    'Attribution saved.',
  );
}

// Steps 1 + 2: select the form, set the author. The entity picker's input
// method is preseeded.
export async function walkToEntityStep(
  page: Page,
  path: string,
  pickerEntity: PickerEntityType,
  pickerInputMethod: Parameters<typeof preseedPickerInputMethod>[2],
  formName: string,
): Promise<void> {
  await preseedPickerInputMethod(page, pickerEntity, pickerInputMethod);
  await page.goto(path);

  // completed step panels stay rendered — the active step's button is last
  const continueButton = () =>
    page.getByRole('button', { name: 'Continue' }).last();

  await selectOption(page, formField(page, 'Select form'), formName);
  await continueButton().click();
  await formField(page, 'Who collects the data?')
    .locator('input')
    .fill('E2E Robot');
  await continueButton().click();
}

// Walk to the entity step of the given attribute page and type the code into
// the picker's label ID field.
export async function enterPickerLabelId(
  page: Page,
  seed: Seeder,
  attributePath: string,
  pickerEntity: Exclude<PickerEntityType, 'plant'>,
  code: string,
): Promise<void> {
  const attribute = await seed.attribute({ dataType: 'TEXT' });
  const form = await seed.attributionForm([{ id: attribute.id }]);
  await walkToEntityStep(
    page,
    attributePath,
    pickerEntity,
    'label-id',
    form.name,
  );
  const input = formField(page, 'Label ID').locator('input');
  await input.fill(code);
  await input.press('Enter');
}
