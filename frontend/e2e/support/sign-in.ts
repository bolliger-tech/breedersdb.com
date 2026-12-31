import { expect, type Page } from '@playwright/test';

// The form has no test ids; autocomplete tokens are the stable hook and are
// locale independent, unlike the labels.
export const emailInput = 'input[autocomplete="username"]';
export const passwordInput = 'input[autocomplete="current-password"]';

// Fills and submits the open sign-in form.
export async function signIn(
  page: Page,
  user: { email: string; password: string },
): Promise<void> {
  await page.fill(emailInput, user.email);
  await page.fill(passwordInput, user.password);
  await page.click('button[type="submit"]');
  await expect(page).toHaveURL(/#\/plants$/);
}
