import { test } from 'node:test';
import assert from 'node:assert/strict';
import { handleMcp } from '../dist/mcp/handleMcp.js';
import {
  authorization,
  failedLookup,
  getResponse,
  mockHasura,
  unknownToken,
} from './helpers.ts';

const getStatus = async (authorization: string) =>
  (await getResponse(handleMcp, { headers: { authorization } })).status;

test('handleMcp: an unknown token is unauthorized', async (t) => {
  mockHasura(t, { UserTokenQuery: unknownToken });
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
    UserTokenQuery: failedLookup,
  });
  assert.equal(await getStatus(authorization), 503);
});
