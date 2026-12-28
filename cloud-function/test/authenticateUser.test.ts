import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { authenticateHasuraRequest } from '../dist/auth/authenticateHasuraRequest.js';
import { imageUploadConfig } from '../dist/images/upload.js';
import { hashToken } from '../dist/lib/crypto.js';
import { handleUpload } from '../dist/lib/upload.js';
import { getResponse, mockHasura } from './helpers.ts';

const failedLookup = {
  UserTokenQuery: { errors: [{ message: 'database unavailable' }] },
};
const unknownToken = { UserTokenQuery: { data: { user_tokens_by_pk: null } } };

const getCookie = (tokenId: number | string) =>
  `breedersdb.id.token=${tokenId}.secret; breedersdb.user={"id":7,"email":"a@example.com"}`;

const credentials = {
  cookie: { cookie: getCookie(1) },
  'personal access token': { authorization: 'Bearer 000000000001secret' },
};

const callWebhook = (headers: object, operationName?: string) =>
  getResponse(authenticateHasuraRequest, {
    body: { headers, request: { operationName } },
  });

const upload = (headers: object) =>
  getResponse((req, res) => handleUpload(req, res, imageUploadConfig), {
    method: 'POST',
    headers,
  });

for (const [name, headers] of Object.entries(credentials)) {
  describe(`with a ${name}`, () => {
    test('the webhook reports a failed lookup as a temporary error', async (t) => {
      mockHasura(t, failedLookup);
      assert.equal((await callWebhook(headers)).status, 503);
    });

    test('the webhook rejects an unknown token', async (t) => {
      mockHasura(t, unknownToken);
      assert.equal((await callWebhook(headers)).status, 401);
    });

    test('the upload reports a failed lookup as a temporary error', async (t) => {
      mockHasura(t, failedLookup);
      assert.equal((await upload(headers)).status, 503);
    });

    test('the upload rejects an unknown token', async (t) => {
      mockHasura(t, unknownToken);
      assert.equal((await upload(headers)).status, 401);
    });
  });
}

test('the webhook accepts a valid cookie', async (t) => {
  mockHasura(t, {
    UserTokenQuery: {
      data: {
        user_tokens_by_pk: {
          id: 1,
          type: 'cookie',
          user_id: 7,
          token_hash: hashToken('secret'),
          last_verify: new Date().toISOString(),
        },
      },
    },
  });
  assert.deepEqual((await callWebhook(credentials.cookie)).body, {
    'X-Hasura-User-Id': '7',
    'X-Hasura-Role': 'user',
  });
});

test('the webhook allows SignIn with an invalid cookie', async (t) => {
  mockHasura(t, unknownToken);
  const { status, body } = await callWebhook(credentials.cookie, 'SignIn');
  assert.equal(status, 200);
  assert.deepEqual(body, { 'X-Hasura-Role': 'public' });
});

test('the webhook reports a failed lookup during SignIn as a temporary error', async (t) => {
  mockHasura(t, failedLookup);
  assert.equal((await callWebhook(credentials.cookie, 'SignIn')).status, 503);
});

for (const [name, headers] of Object.entries({
  'cookie with a too large id': { cookie: getCookie(2147483648) },
  'cookie with a too small id': { cookie: getCookie(-2147483649) },
  'personal access token with a too large id': {
    authorization: 'Bearer 002147483648secret',
  },
  'personal access token with a too small id': {
    authorization: 'Bearer -02147483649secret',
  },
})) {
  test(`the webhook rejects a ${name} without a lookup`, async (t) => {
    const sentOperations = mockHasura(t, failedLookup);
    assert.equal((await callWebhook(headers)).status, 401);
    assert.deepEqual(sentOperations, []);
  });
}
