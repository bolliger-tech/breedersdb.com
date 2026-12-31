import type { Page } from '@playwright/test';
import { expect, test } from './support/fixtures';
import {
  expectDialogClosed,
  formField,
  listRow,
  navigateInApp,
  save,
} from './support/locators';
import { signIn } from './support/sign-in';

// The shared tester account must keep its tokens and its session, so both the
// signed-in user and the other user are created by the test.
test.use({ storageState: { cookies: [], origins: [] } });

async function openUser(page: Page, email: string) {
  await page.goto(`/#/users?s=${encodeURIComponent(email)}`);
  await listRow(page, email).click();
  await expect(page.getByRole('heading', { level: 2 })).toContainText(email);
}

function deleteAllButton(page: Page) {
  return page.getByRole('button', {
    name: 'Delete all access tokens',
    exact: true,
  });
}

async function deleteAllTokens(page: Page) {
  await deleteAllButton(page).click();
  await deleteAllButton(page).last().click();
}

test('users can delete all their personal access tokens', async ({
  page,
  seed,
}) => {
  const me = await seed.user();
  const token = await seed.userToken(me.email);
  await page.goto('/#/sign-in');
  await signIn(page, me);

  await openUser(page, me.email);
  await expect(page.getByText(token.name)).toBeVisible();
  await deleteAllTokens(page);

  await expect(page.getByText('All access tokens deleted.')).toBeVisible();
  // without a reload: the deletion updates the open dialog
  await expect(page.getByText(token.name)).toHaveCount(0);
  await expect(deleteAllButton(page)).toHaveCount(0);

  // a new token shows up although the user without tokens is cached
  const viewPath = new URL(page.url()).hash.slice(1);
  const newToken = `E2E UI PAT ${seed.uid()}`;
  await navigateInApp(page, '/personal-access-tokens/new');
  await formField(page, 'Name').locator('input').fill(newToken);
  await save(page);
  await page.getByRole('button', { name: 'Close', exact: true }).click();
  await expectDialogClosed(page);
  await navigateInApp(page, viewPath);
  await expect(page.getByText(newToken)).toBeVisible();
  await expect(deleteAllButton(page)).toBeVisible();
});

test('users can delete all personal access tokens of another user', async ({
  page,
  seed,
}) => {
  const me = await seed.user();
  const other = await seed.user();
  await seed.userToken(other.email);
  await seed.userToken(other.email);
  await page.goto('/#/sign-in');
  await signIn(page, me);

  await openUser(page, other.email);
  await deleteAllTokens(page);
  await expect(page.getByText('All access tokens deleted.')).toBeVisible();
  expect(await seed.countUserTokens(other.email)).toBe(0);

  // along with a password change
  await seed.userToken(other.email);
  await page.getByRole('button', { name: 'Edit', exact: true }).click();
  await page
    .getByRole('button', { name: 'Change Password', exact: true })
    .click();
  const passwordDialog = page.locator('.q-dialog').last();
  await formField(passwordDialog, 'New Password')
    .locator('input')
    .fill(`${other.password}.changed`);
  await passwordDialog
    .getByRole('checkbox', { name: 'Also delete all personal access tokens' })
    .click();
  await save(passwordDialog);
  await expect(page.locator('.q-dialog')).toHaveCount(1);
  expect(await seed.countUserTokens(other.email)).toBe(0);
});
