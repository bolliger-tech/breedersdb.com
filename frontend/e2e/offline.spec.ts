import { expect, test } from './support/fixtures';
import { walkToForm } from './support/attribute-flow';
import { formField } from './support/locators';

// In the field, the connection can drop while the user records attributions.
test('a failed save offline tells the user and keeps the entered value', async ({
  page,
  context,
  seed,
}) => {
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

  const attribute = await seed.attribute({ dataType: 'TEXT' });
  const form = await seed.attributionForm([{ id: attribute.id }]);
  const cultivar = await seed.cultivar();
  const value = `recorded offline ${seed.uid()}`;
  await walkToForm(page, form.name, cultivar.display_name);
  const input = formField(page, attribute.name).locator('textarea');
  await input.fill(value);
  const saveButton = page.locator('.attribute-form-save-btn .q-btn');

  await context.setOffline(true);
  await saveButton.click();

  const error = page.locator('.q-menu').filter({ hasText: 'Network error' });
  await expect(error).toContainText('Are you connected to the internet?');
  await expect(input).toHaveValue(value);
  await expect(page.locator('.q-notification')).toHaveCount(0);

  await context.setOffline(false);
  await saveButton.click();
  await expect(page.locator('.q-notification')).toContainText(
    'Attribution saved.',
  );

  await page.goto(`/#/cultivars/${cultivar.id}`);
  await expect(page.locator('.q-dialog')).toContainText(value);
  expect(unexpectedErrors).toEqual([]);
});
