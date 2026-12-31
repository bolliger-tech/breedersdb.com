import type { BrowserContext } from '@playwright/test';
import { expect, test } from './support/fixtures';
import {
  attributionSaveButton,
  editSavedAttribution,
  saveAttribution,
  walkToForm,
} from './support/attribute-flow';
import { formField, listRow } from './support/locators';
import { waitForQueryResponse } from './support/queries';

function collectUnexpectedErrors(context: BrowserContext) {
  // Replaces the listener of failOnConsoleErrors: the failed requests are
  // logged as console errors on purpose, all others still fail the test.
  context.removeAllListeners('console');
  const unexpectedErrors: string[] = [];
  context.on('console', (msg) => {
    if (
      msg.type() === 'error' &&
      !/net::ERR_(INTERNET_DISCONNECTED|CONNECTION_RESET)|\[Network\] Failed to fetch/.test(
        msg.text(),
      )
    )
      unexpectedErrors.push(msg.text());
  });
  return unexpectedErrors;
}

// In the field, the connection can drop while the user records attributions.
test('a failed save offline tells the user and keeps the entered value', async ({
  page,
  context,
  seed,
}) => {
  const unexpectedErrors = collectUnexpectedErrors(context);

  const attribute = await seed.attribute({ dataType: 'TEXT' });
  const form = await seed.attributionForm([{ id: attribute.id }]);
  const cultivar = await seed.cultivar();
  const value = `recorded offline ${seed.uid()}`;
  await walkToForm(page, form.name, cultivar.display_name);
  const input = formField(page, attribute.name).locator('textarea');
  await input.fill(value);
  const saveButton = attributionSaveButton(page);

  await context.setOffline(true);
  await saveButton.click();

  const error = page.locator('.q-menu').filter({ hasText: 'Network error' });
  await expect(error).toContainText('Are you connected to the internet?');
  await expect(input).toHaveValue(value);
  await expect(page.locator('.q-notification')).toHaveCount(0);

  await context.setOffline(false);
  await saveAttribution(page);

  await page.goto(`/#/cultivars/${cultivar.id}`);
  await expect(page.locator('.q-dialog')).toContainText(value);
  expect(unexpectedErrors).toEqual([]);
});

test('an attribution is recorded once if the response of the save is lost', async ({
  page,
  context,
  seed,
}) => {
  const unexpectedErrors = collectUnexpectedErrors(context);
  const attribute = await seed.attribute({ dataType: 'TEXT' });
  const form = await seed.attributionForm([{ id: attribute.id }]);
  const cultivar = await seed.cultivar();
  const responses: unknown[] = [];
  await page.route('**/v1/graphql', async (route) => {
    if (route.request().postDataJSON()?.operationName !== 'InsertAttributions')
      return route.fallback();
    const response = await route.fetch(); // the server saves
    responses.push(await response.json());
    if (responses.length === 1) return route.abort('connectionreset');
    return route.fulfill({ response });
  });

  await walkToForm(page, form.name, cultivar.display_name);
  const input = formField(page, attribute.name).locator('textarea');
  await input.fill('recorded once');
  await saveAttribution(page);
  // the server has handled both attempts
  expect(responses).toHaveLength(2);
  for (const response of responses)
    expect(response).not.toHaveProperty('errors');

  await editSavedAttribution(page);
  await expect(
    page.getByRole('button', { name: 'Delete Attribution' }),
  ).toBeVisible();
  await expect(input).toHaveValue('recorded once');

  await page.goto(`/#/attributions?s=${encodeURIComponent(attribute.name)}`);
  const row = listRow(page, attribute.name);
  await expect(row).toHaveText(/recorded once/);
  expect(unexpectedErrors).toEqual([]);
});

// The form must not take the values of its own lost save for recorded values
// of another attribution, which lock the inputs of unique attributes.
test('saving again keeps the unique values if all responses of the first save are lost', async ({
  page,
  context,
  seed,
}) => {
  const unexpectedErrors = collectUnexpectedErrors(context);
  const unique = await seed.attribute({
    dataType: 'TEXT',
    cardinality: 'UNIQUE_BLOCK',
  });
  const repeatable = await seed.attribute({ dataType: 'TEXT' });
  const form = await seed.attributionForm([
    { id: unique.id },
    { id: repeatable.id },
  ]);
  const cultivar = await seed.cultivar();
  let isConnectionBroken = true;
  await page.route('**/v1/graphql', async (route) => {
    if (route.request().postDataJSON()?.operationName !== 'InsertAttributions')
      return route.fallback();
    const response = await route.fetch(); // the server saves
    if (isConnectionBroken) return route.abort('connectionreset');
    return route.fulfill({ response });
  });

  await walkToForm(page, form.name, cultivar.display_name);
  const input = (attribute: { name: string }) =>
    formField(page, attribute.name).locator('textarea');
  await input(unique).fill('unique value');
  await input(repeatable).fill('first');
  // the failed save makes the form check the recorded values again
  const checkedAgain = waitForQueryResponse(
    page,
    'ExistingUniqueAttributionValues',
  );
  await attributionSaveButton(page).click();
  await expect(
    page.locator('.q-menu').filter({ hasText: 'Network error' }),
  ).toBeVisible();
  await checkedAgain;

  isConnectionBroken = false;
  await input(repeatable).fill('second');
  await saveAttribution(page);

  await page.goto(`/#/cultivars/${cultivar.id}`);
  const dialog = page.locator('.q-dialog');
  await expect(dialog).toContainText('second');
  await expect(dialog).toContainText('unique value');
  await expect(dialog).not.toContainText('first');
  expect(unexpectedErrors).toEqual([]);
});

// A failed delete also reloads the edited attribution, which fails as well.
test('a failed delete offline tells the user and keeps the edit mode open', async ({
  page,
  context,
  seed,
}) => {
  const unexpectedErrors = collectUnexpectedErrors(context);
  const attribute = await seed.attribute({ dataType: 'TEXT' });
  const form = await seed.attributionForm([{ id: attribute.id }]);
  const cultivar = await seed.cultivar();
  await walkToForm(page, form.name, cultivar.display_name);
  const input = formField(page, attribute.name).locator('textarea');
  await input.fill('saved');
  await saveAttribution(page);
  await editSavedAttribution(page);
  await expect(input).toHaveValue('saved');
  await input.fill('changed');

  let failedReloads = 0;
  page.on('requestfailed', (request) => {
    if (request.postDataJSON()?.operationName === 'Attributions')
      failedReloads++;
  });
  await context.setOffline(true);
  const deleteButton = page.getByRole('button', { name: 'Delete Attribution' });
  await deleteButton.click();
  const dialog = page.locator('.q-dialog');
  await dialog.getByRole('button', { name: 'Delete Attribution' }).click();

  await expect(dialog).toContainText('Are you connected to the internet?');
  // the reload fails for good after the last retry, see maxNumberAttempts
  await expect.poll(() => failedReloads).toBe(10);
  await expect(dialog).toContainText('Are you connected to the internet?');
  await expect(page.getByText('Attribution deleted.')).toHaveCount(0);
  await dialog.getByRole('button', { name: 'Cancel' }).click();
  await expect(input).toHaveValue('changed');

  await context.setOffline(false);
  await deleteButton.click();
  await dialog.getByRole('button', { name: 'Delete Attribution' }).click();
  await expect(page.getByText('Attribution deleted.')).toBeVisible();
  expect(unexpectedErrors).toEqual([]);
});

test('a failed export offline tells the user and can be started again', async ({
  page,
  context,
  seed,
}) => {
  const unexpectedErrors = collectUnexpectedErrors(context);
  const orchard = await seed.orchard();
  await page.goto(`/#/orchards?s=${encodeURIComponent(orchard.name)}`);
  const row = listRow(page, orchard.name);
  await expect(row).toHaveCount(1);
  const exportButton = page.getByRole('button', { name: 'Export' });

  await context.setOffline(true);
  await exportButton.click();

  await expect(page.locator('.q-notification')).toHaveText(
    /Export failed\. Please try again\./,
  );
  await expect(row).toHaveCount(1);

  await context.setOffline(false);
  const downloadPromise = page.waitForEvent('download');
  await exportButton.click();
  await downloadPromise;
  expect(unexpectedErrors).toEqual([]);
});
