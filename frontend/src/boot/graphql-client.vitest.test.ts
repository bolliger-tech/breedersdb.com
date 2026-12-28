import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { installQuasarPlugin } from '@quasar/quasar-app-extension-testing-unit-vitest';
import { LoadingBar } from 'quasar';
import { createUrqlClient } from './graphql-client';

installQuasarPlugin({ plugins: { LoadingBar } });

const hasuraError = (message: string, code: string) => ({
  errors: [{ message, extensions: { path: '$', code } }],
});
const success = { data: { users: [{ id: 1 }] } };

function mockHasura(...responses: object[]) {
  const fetchMock = vi.fn<typeof fetch>();
  responses.forEach((response) =>
    fetchMock.mockResolvedValueOnce(Response.json(response)),
  );
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

const queryUsers = () =>
  createUrqlClient().query('query Users { users { id } }', {}).toPromise();

describe('createUrqlClient', () => {
  const reload = vi.spyOn(window.location, 'reload');

  beforeEach(() => {
    reload.mockReset();
    document.cookie = 'breedersdb.user=1; Path=/';
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it.each([
    'webhook authentication request failed',
    'Invalid response from authorization hook',
  ])('retries and keeps the user signed in on "%s"', async (message) => {
    const fetchMock = mockHasura(hasuraError(message, 'unexpected'), success);

    const { data, error } = await queryUsers();

    expect(error).toBeUndefined();
    expect(data).toEqual(success.data);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(document.cookie).toContain('breedersdb.user=1');
    expect(reload).not.toHaveBeenCalled();
  });

  it('signs the user out on access-denied', async () => {
    const fetchMock = mockHasura(
      hasuraError(
        'Authentication hook unauthorized this request',
        'access-denied',
      ),
    );

    await queryUsers();

    expect(fetchMock).toHaveBeenCalledTimes(1);
    // only the value, as happy-dom keeps an expired cookie until the next
    // millisecond
    expect(document.cookie).not.toContain('breedersdb.user=1');
    expect(reload).toHaveBeenCalledOnce();
  });
});
