import type { BrowserContext } from '@playwright/test';
import { expect, test } from './support/fixtures';
import {
  attributionSaveButton,
  saveAttribution,
  walkToForm,
} from './support/attribute-flow';
import { formField, listRow } from './support/locators';

function collectUnexpectedErrors(context: BrowserContext) {
  // Replaces the listener of failOnConsoleErrors: the failed requests are
  // logged as console errors on purpose, all others still fail the test.
  context.removeAllListeners('console');
  const unexpectedErrors: string[] = [];
  context.on('console', (msg) => {
    if (
      msg.type() === 'error' &&
      !/net::ERR_INTERNET_DISCONNECTED|\[Network\] Failed to fetch/.test(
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
