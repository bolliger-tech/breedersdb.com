import type { Page } from '@playwright/test';

// In dev, vite-plugin-checker shows a type or lint error in ANY file (e2e
// specs included) as an overlay that swallows every click, so each test would
// time out on its first action with no hint why. Fail with the error instead.
export async function failOnCheckerOverlay(page: Page) {
  const overlay = page.locator('vite-plugin-checker-error-overlay main.window');
  await page.addLocatorHandler(overlay, async () => {
    const messages = await overlay.locator('.message-item').allInnerTexts();
    throw new Error(
      'vite-plugin-checker overlay blocks the page: fix the errors, then check with `bun --bun run tsc` and `bun --bun run lint`.\n\n' +
        messages.join('\n\n'),
    );
  });
}
