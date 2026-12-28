import { test } from 'node:test';
import assert from 'node:assert/strict';
import { handleMcp } from '../dist/mcp/handleMcp.js';
import { getResponse, mockHasura } from './helpers.ts';

const authorization = 'Bearer 000000000001secret';

const getStatus = async (authorization: string) =>
  (await getResponse(handleMcp, { headers: { authorization } })).status;

test('handleMcp: an unknown token is unauthorized', async (t) => {
  mockHasura(t, { UserTokenQuery: { data: { user_tokens_by_pk: null } } });
  assert.equal(await getStatus(authorization), 401);
});

test('handleMcp: a token with an impossible id is unauthorized', async (t) => {
  // Hasura answers with an error if the id is not a 32-bit integer
  mockHasura(t, {
    UserTokenQuery: { errors: [{ message: 'integer overflow' }] },
  });
  assert.equal(await getStatus('Bearer 999999999999secret'), 401);
});

test('handleMcp: a failed token lookup is not reported as an invalid token', async (t) => {
  mockHasura(t, {
    UserTokenQuery: { errors: [{ message: 'database unavailable' }] },
  });
  assert.equal(await getStatus(authorization), 503);
});
