import type { Page } from '@playwright/test';

// In dev, vite-plugin-checker shows a type or lint error in ANY file (e2e
// specs included) in a drawer that covers the lower part of the page, so tests
// would time out on their actions with no hint why. Fail with the error
// instead.
export async function failOnCheckerOverlay(page: Page) {
  const drawer = page.locator('vite-plugin-checker-overlay section.drawer');
  await page.addLocatorHandler(drawer, async () => {
    const diagnostics = drawer.locator('iframe').contentFrame().locator('#app');
    throw new Error(
      'vite-plugin-checker overlay blocks the page: fix the errors, then check with `bun --bun run tsc` and `bun --bun run lint`.\n\n' +
        (await diagnostics.innerText()),
    );
  });
}
