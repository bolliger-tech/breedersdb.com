import type { Page, Request } from '@playwright/test';

// Tests the loading states of a query of the app by its operation name.

export function isQuery(request: Request, name: string): boolean {
  return Boolean(request.postData()?.includes(`query ${name}(`));
}

// Holds back a query until released.
export async function holdQuery(page: Page, name: string) {
  let release = () => {};
  const released = new Promise<void>((resolve) => (release = resolve));
  await page.route('**/v1/graphql', async (route) => {
    if (isQuery(route.request(), name)) await released;
    await route.continue();
  });
  return release;
}

export async function failQuery(page: Page, name: string): Promise<void> {
  await page.route('**/v1/graphql', async (route) => {
    if (isQuery(route.request(), name)) {
      await route.fulfill({ json: { errors: [{ message: 'failed' }] } });
    } else {
      await route.continue();
    }
  });
}
