import { test, type TestContext } from 'node:test';
import assert from 'node:assert/strict';
import { handleMcp } from '../dist/mcp/handleMcp.js';
import { validatePersonalAccessToken } from '../dist/auth/validatePersonalAccessToken.js';

const authorization = 'Bearer 000000000001secret';

function mockHasuraResponse(t: TestContext, body: unknown) {
  t.mock.method(console, 'error', () => {});
  t.mock.method(globalThis, 'fetch', async () => Response.json(body));
}

async function getStatus(authorization: string) {
  let status: number | undefined;
  const res = {
    status(code: number) {
      status = code;
      return res;
    },
    set: () => res,
    send: () => res,
  };
  await handleMcp({ headers: { authorization } } as any, res as any);
  return status;
}

test('handleMcp: an unknown token is unauthorized', async (t) => {
  mockHasuraResponse(t, { data: { user_tokens_by_pk: null } });
  assert.equal(await getStatus(authorization), 401);
});

test('handleMcp: a token with an impossible id is unauthorized', async (t) => {
  // Hasura answers with an error if the id is not a 32-bit integer
  mockHasuraResponse(t, { errors: [{ message: 'integer overflow' }] });
  assert.equal(await getStatus('Bearer 999999999999secret'), 401);
});

test('handleMcp: a failed token lookup is not reported as an invalid token', async (t) => {
  mockHasuraResponse(t, { errors: [{ message: 'database unavailable' }] });
  assert.equal(await getStatus(authorization), 503);
});

test('validatePersonalAccessToken: a failed lookup is not authenticated', async (t) => {
  mockHasuraResponse(t, { errors: [{ message: 'database unavailable' }] });
  assert.equal(await validatePersonalAccessToken(authorization), null);
});
