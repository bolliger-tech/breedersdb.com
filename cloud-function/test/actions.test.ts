import { test, type TestContext } from 'node:test';
import assert from 'node:assert/strict';
import { handleActions } from '../dist/actions.js';
import { config } from '../dist/lib/config.js';
import { generateJws } from '../dist/lib/crypto.js';
import { getResponse, mockHasura } from './helpers.ts';

const failed = { errors: [{ message: 'database unavailable' }] };
const unknownToken = { data: { user_tokens_by_pk: null } };
const user = { id: 7, email: 'a@example.com', modified: 'then' };
const cookie = `breedersdb.id.token=1.secret; breedersdb.user={"id":7,"email":"a@example.com"}`;
const signInInput = { email: user.email, password: 'Asdfasdf.1' };

async function getErrorCode(
  t: TestContext,
  name: string,
  {
    input = {},
    headers = {},
    hasura,
  }: { input?: object; headers?: object; hasura: Record<string, unknown> },
) {
  const sentOperations = mockHasura(t, hasura);
  const { body } = await getResponse(handleActions, {
    headers: {
      'x-cloud-function-secret': config.CLOUD_FUNCTION_SECRET,
      ...headers,
    },
    body: { action: { name }, input },
  });
  return { code: body.extensions?.code, sentOperations };
}

const createResetInput = async () => ({
  newPassword: 'Asdfasdf.1',
  token: await generateJws({
    payload: {
      sub: user.email,
      aud: config.CLOUD_FUNCTION_URL,
      exp: '15m',
      mod: user.modified,
    },
    key: config.PASSWORD_RESET_SECRET,
  }),
});

const noRateLimit = {
  GetLoggedActions: { data: { logged_actions: [] } },
  InsertLoggedActionMutation: {
    data: { insert_logged_actions_one: { id: 1 } },
  },
};

for (const name of ['Me', 'SignOut']) {
  test(`${name} reports a failed cookie lookup as a temporary error`, async (t) => {
    const { code } = await getErrorCode(t, name, {
      headers: { cookie },
      hasura: { UserTokenQuery: failed },
    });
    assert.equal(code, 503);
  });

  test(`${name} rejects an unknown cookie`, async (t) => {
    const { code } = await getErrorCode(t, name, {
      headers: { cookie },
      hasura: { UserTokenQuery: unknownToken },
    });
    assert.equal(code, 401);
  });
}

test('Me reports a failed lookup of a personal access token as a temporary error', async (t) => {
  const { code } = await getErrorCode(t, 'Me', {
    headers: { authorization: 'Bearer 000000000001secret' },
    hasura: { UserTokenQuery: failed },
  });
  assert.equal(code, 503);
});

test('SignIn reports a failed cookie lookup as a temporary error', async (t) => {
  const { code } = await getErrorCode(t, 'SignIn', {
    input: signInInput,
    headers: { cookie },
    hasura: {
      UserQueryByEmail: { data: { users: [user] } },
      UserTokenQuery: failed,
    },
  });
  assert.equal(code, 503);
});

test('ChangePassword keeps the password if the cookie lookup fails', async (t) => {
  const { code, sentOperations } = await getErrorCode(t, 'ChangePassword', {
    input: { user_id: user.id, password: 'Asdfasdf.1' },
    headers: { cookie },
    hasura: {
      UserTokenQuery: failed,
      ChangePasswordMutation: { data: { update_users_by_pk: { id: user.id } } },
    },
  });
  assert.equal(code, 503);
  assert.deepEqual(sentOperations, ['UserTokenQuery']);
});

for (const [name, getInput, hasura] of [
  ['SignIn', async () => signInInput, {}],
  ['SendPasswordResetMail', async () => ({ email: user.email }), noRateLimit],
  ['ResetPassword', createResetInput, {}],
] as const) {
  test(`${name} reports a failed user lookup as a temporary error`, async (t) => {
    const { code } = await getErrorCode(t, name, {
      input: await getInput(),
      hasura: { ...hasura, UserQueryByEmail: failed },
    });
    assert.equal(code, 503);
  });

  test(`${name} reports an unknown user`, async (t) => {
    const { code } = await getErrorCode(t, name, {
      input: await getInput(),
      hasura: { ...hasura, UserQueryByEmail: { data: { users: [] } } },
    });
    assert.equal(code, 404);
  });
}
