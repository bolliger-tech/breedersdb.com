import type { Page, Request } from '@playwright/test';

// Tests the loading states of a query of the app by its operation name.

function isQuery(request: Request, name: string): boolean {
  return Boolean(request.postData()?.includes(`query ${name}(`));
}

// Returns the function that releases the query.
export async function holdQuery(page: Page, name: string) {
  let release = () => {};
  const released = new Promise<void>((resolve) => (release = resolve));
  await page.route('**/v1/graphql', async (route) => {
    if (isQuery(route.request(), name)) await released;
    await route.continue();
  });
  return release;
}

// Fails with a GraphQL error, as network errors are retried.
export async function failQuery(page: Page, name: string): Promise<void> {
  await page.route('**/v1/graphql', async (route) => {
    if (isQuery(route.request(), name)) {
      await route.fulfill({ json: { errors: [{ message: 'failed' }] } });
    } else {
      await route.continue();
    }
  });
}

export function waitForQueryResponse(page: Page, name: string) {
  return page.waitForResponse((response) => isQuery(response.request(), name));
}

// Opens the edit form of the entity shown in the view modal and waits until
// the form has sent the query.
export async function openEditFormUntilQuery(
  page: Page,
  name: string,
): Promise<void> {
  const requested = page.waitForRequest((request) => isQuery(request, name));
  await page.getByRole('button', { name: 'Edit', exact: true }).click();
  await requested;
}
