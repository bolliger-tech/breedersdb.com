import {
  test,
  describe,
  expect,
  beforeAll,
  afterAll,
  afterEach,
} from 'bun:test';
import { createHmac } from 'node:crypto';
import { adminHeaders, post, postOrFail, postOrFailRaw } from '../fetch';
import { config } from '../config';

const UserFields = `
  id
  email
  locale
  failed_signin_attempts
  first_failed_signin_attempt
  last_signin
  last_seen
  created
  modified
`;

const deleteAllUsersMutation = /* GraphQL */ `
  mutation DeleteAllUsers {
    delete_user_tokens(where: {}) {
      affected_rows
    }
    delete_users(where: {}) {
      affected_rows
    }
  }
`;

const insertUserMutation = /* GraphQL */ `
  mutation InsertUser($email: citext!, $password: String!) {
    InsertUser(object: { email: $email, password: $password }) {
      email
      last_signin
      last_seen
      failed_signin_attempts
    }
  }
`;

const usersQuery = /* GraphQL */ `
  query Users {
    users(order_by: { created: asc }) {
      ${UserFields}
      password_hash
      user_tokens_aggregate(where: { type: { _eq: "cookie" } }) {
        aggregate {
          max {
            last_verify
          }
        }
      }
    }
  }
`;

const signinMutation = /* GraphQL */ `
  mutation SignIn($email: citext!, $password: String!) {
    SignIn(email: $email, password: $password) {
      ${UserFields}
    }
  }
`;

const meQuery = /* GraphQL */ `
  query Me {
    Me {
      id
      user {
        ${UserFields}
      }
    }
  }
`;

const signOutMutation = /* GraphQL */ `
  mutation SignOut {
    SignOut {
      user_id
    }
  }
`;

const changePasswordMutation = /* GraphQL */ `
  mutation ChangePassword($user_id: Int!, $password: String!) {
    ChangePassword(user_id: $user_id, password: $password) {
      id
      user {
        ${UserFields}
      }
    }
  }
`;

const createPersonalAccessTokenMutation = /* GraphQL */ `
  mutation CreatePersonalAccessToken(
    $name: citext!
    $expires: timestamptz = null
  ) {
    CreatePersonalAccessToken(object: { name: $name, expires: $expires }) {
      id
      user_id
      name
      token
      created
      expires
      last_verify
    }
  }
`;

const deletePersonalAccessTokenMutation = /* GraphQL */ `
  mutation DeletePersonalAccessToken($id: Int!) {
    delete_user_tokens_by_pk(id: $id) {
      id
    }
  }
`;

// from: 'breedersdb.user={"email":"testtest@breedersdb.com"}; SameSite=None; Max-Age=34473600; Path=/, breedersdb.id.token=10.b659a53895d7a2e66ca85abb64a05b0a55dbfd523faa62e2ed72cf55125f2f70; HttpOnly; SameSite=None; Max-Age=34473600; Path=/'
//   to: 'breedersdb.user={"email":"tester@breedersdb.com"}; breedersdb.id.token=9.d433bc46cf9629d9b351188ca113f0b0003811e781e207fa3542a5702d924183'
const cookieReqHeaderFromRespHeader = (cookies: string) =>
  cookies
    .split(/,\s*(?=breedersdb\.)/)
    .map((cookie) => cookie.split(';')[0]?.trim())
    .filter((cookie) => cookie?.startsWith('breedersdb.'))
    .join('; ');

async function signIn(email: string, password: string) {
  const { resp } = await postOrFailRaw({
    query: signinMutation,
    variables: { email, password },
  });
  return cookieReqHeaderFromRespHeader(resp.headers.get('set-cookie')!);
}

async function createToken(cookies: string, name: string) {
  const result = await postOrFail(
    { query: createPersonalAccessTokenMutation, variables: { name } },
    { Cookie: cookies },
  );
  return {
    Authorization: 'Bearer ' + result.data.CreatePersonalAccessToken.token,
  };
}

async function expectSignedIn(headers: HeadersInit, email: string) {
  const json = await postOrFail({ query: meQuery }, headers);
  expect(json.data.Me.user.email).toBe(email);
}

async function expectAccessDenied(headers: HeadersInit) {
  const json = await post({ query: meQuery }, headers);
  expect(json.errors[0].extensions.code).toBe('access-denied');
}

// ⚠️⚠️⚠️⚠️⚠️⚠️⚠️⚠️⚠️⚠️⚠️⚠️⚠️⚠️⚠️⚠️⚠️⚠️⚠️⚠️⚠️⚠️⚠️⚠️
// Warning: These tests are not independent but describe a sequence of actions
// that depend on each other. They should be run in the order they are defined.
// ⚠️⚠️⚠️⚠️⚠️⚠️⚠️⚠️⚠️⚠️⚠️⚠️⚠️⚠️⚠️⚠️⚠️⚠️⚠️⚠️⚠️⚠️⚠️⚠️

const user1 = {
  email: 'tester1@breedersdb.com',
  password: 'Asdfasdf1!',
  password2: 'Asdfasdf2!',
};
let user1Id: number;
let user1CookiesReqHeader: string;
let user1Pat: string;
const user2 = {
  email: 'tester2@breedersdb.com',
  password: 'Asdfasdf1?',
};
let user2CookiesReqHeader: string;
let user2Id: number;

beforeAll(async () => {
  await postOrFail({ query: deleteAllUsersMutation }, adminHeaders);
});

afterAll(async () => {
  await postOrFail({ query: deleteAllUsersMutation }, adminHeaders);
});

test('insert users', async () => {
  const result = await postOrFail(
    {
      query: insertUserMutation,
      variables: { email: user1.email, password: user1.password },
    },
    adminHeaders,
  );
  expect(result.data.InsertUser.email).toBe(user1.email);
  expect(result.data.InsertUser.last_signin).toBe(null);
  expect(result.data.InsertUser.last_seen).toBe(null);
  expect(result.data.InsertUser.failed_signin_attempts).toBe(0);

  const result2 = await postOrFail(
    {
      query: insertUserMutation,
      variables: { email: user2.email, password: user2.password },
    },
    adminHeaders,
  );
  expect(result2.data.InsertUser.email).toBe(user2.email);
});

test('email uniqueness', async () => {
  const result = await post({
    query: insertUserMutation,
    variables: { email: user1.email, password: user1.password },
  });
  expect(result.errors).not.toBe(undefined);
  expect(result.errors[0].message).toContain('Uniqueness violation.');
  expect(result.data).toBe(undefined);
});

test('email uniqueness not case sensitive', async () => {
  const result = await post({
    query: insertUserMutation,
    variables: {
      email: [...user1.email]
        .map((c, i) => (i % 2 === 0 ? c.toUpperCase() : c))
        .join(''),
      password: user1.password,
    },
  });
  expect(result.errors).not.toBe(undefined);
  expect(result.errors[0].message).toContain('Uniqueness violation.');
  expect(result.data).toBe(undefined);
});

test('get users', async () => {
  const result = await postOrFail({ query: usersQuery }, adminHeaders);
  expect(result.data.users.length).toBe(2);

  user1Id = result.data.users[0].id;
  expect(user1Id).toBeGreaterThan(0);
  expect(result.data.users[0].email).toBe(user1.email);
  expect(result.data.users[0].failed_signin_attempts).toBe(0);
  expect(result.data.users[0].last_signin).toBe(null);
  expect(result.data.users[0].last_seen).toBe(null);
  expect(result.data.users[0].locale).not.toBe(null);
  expect(result.data.users[0].password_hash).not.toContain(user1.password);

  user2Id = result.data.users[1].id;
  expect(result.data.users[1].email).toBe(user2.email);
  expect(result.data.users[1].failed_signin_attempts).toBe(0);
  expect(result.data.users[1].last_signin).toBe(null);
  expect(result.data.users[1].last_seen).toBe(null);
  expect(result.data.users[1].locale).not.toBe(null);
});

test('sign in with unknown email', async () => {
  const json = await post({
    query: signinMutation,
    variables: { email: 'wrong', password: user1.password },
  });
  expect(json.errors).not.toBe(undefined);
  expect(json.errors[0].message).toBe('Not Found: User not found');
  expect(json.data).toBe(undefined);
});

test('sign in', async () => {
  const { json, resp } = await postOrFailRaw({
    query: signinMutation,
    variables: { email: user1.email, password: user1.password },
  });
  expect(json.data.SignIn.id).toBe(user1Id);
  expect(json.data.SignIn.locale).toBe('de-CH');
  expect(json.data.SignIn.failed_signin_attempts).toBe(0);

  const respCookies = resp?.headers?.get('Set-Cookie');
  expect(respCookies).toMatch('breedersdb.id.token=');
  expect(respCookies).toMatch('breedersdb.user=');
  if (!respCookies) {
    throw new Error('No cookies');
  }
  user1CookiesReqHeader = cookieReqHeaderFromRespHeader(respCookies);
  expect(user1CookiesReqHeader).not.toContain(user1.password);
});

test('sign in user2', async () => {
  const { json, resp } = await postOrFailRaw({
    query: signinMutation,
    variables: { email: user2.email, password: user2.password },
  });
  expect(json.data.SignIn.id).toBeGreaterThan(0);

  const respCookies = resp?.headers?.get('Set-Cookie');
  expect(respCookies).toMatch('breedersdb.id.token=');
  expect(respCookies).toMatch('breedersdb.user=');
  if (!respCookies) {
    throw new Error('No cookies');
  }
  user2CookiesReqHeader = cookieReqHeaderFromRespHeader(respCookies);
});

test('me', async () => {
  if (!user1CookiesReqHeader) {
    throw new Error('No cookies');
  }
  const result = await postOrFail(
    { query: meQuery },
    { Cookie: user1CookiesReqHeader },
  );
  expect(result.data.Me.user.email).toBe(user1.email);
  expect(result.data.Me.user.locale).not.toBe(null);
  expect(result.data.Me.user.last_signin).not.toBe(null);
  expect(result.data.Me.user.last_seen).not.toBe(null);
  expect(result.data.Me.user.failed_signin_attempts).toBe(0);
  expect(result.data.Me.user.first_failed_signin_attempt).toBe(null);
});

test('sign out', async () => {
  if (!user1CookiesReqHeader) {
    throw new Error('No cookies');
  }
  const result = await postOrFail(
    { query: signOutMutation },
    { Cookie: user1CookiesReqHeader },
  );
  expect(result.data.SignOut.user_id).toBe(user1Id);
});

test('me after sign out', async () => {
  if (!user1CookiesReqHeader) {
    throw new Error('No cookies');
  }
  const json = await post(
    { query: meQuery },
    { Cookie: user1CookiesReqHeader },
  );
  expect(json.errors).not.toBe(undefined);
  expect(json.errors[0]?.extensions?.code).toBe('access-denied');
  expect(json.errors[0]?.message).toBe(
    'Authentication hook unauthorized this request',
  );
  expect(json.data).toBe(undefined);
});

test('sign in with wrong password', async () => {
  const json = await post({
    query: signinMutation,
    variables: { email: user1.email, password: 'wrong' },
  });
  expect(json.errors).not.toBe(undefined);
  expect(json.errors[0].message).toStartWith('Unauthorized: Invalid password');
  expect(json.errors[0].extensions.nextPossibleSignIn).not.toBe(undefined);
  expect(json.data).toBe(undefined);
});

test('failed sign in attempts', async () => {
  const result = await postOrFail({ query: usersQuery }, adminHeaders);
  expect(result.data.users.length).toBe(2);
  expect(result.data.users[0].email).toBe(user1.email);
  expect(result.data.users[0].failed_signin_attempts).toBe(1);
  expect(result.data.users[0].last_signin).not.toBe(null);
  expect(result.data.users[0].locale).not.toBe(null);

  expect(result.data.users[1].email).toBe(user2.email);
  expect(result.data.users[1].failed_signin_attempts).toBe(0);
  expect(result.data.users[1].last_signin).not.toBe(null);
  expect(result.data.users[1].locale).not.toBe(null);
});

test('failed sign in attempts reset', async () => {
  const { json, resp } = await postOrFailRaw({
    query: signinMutation,
    variables: { email: user1.email, password: user1.password },
  });
  expect(json.data.SignIn.id).toBe(user1Id);

  const respCookies = resp?.headers?.get('Set-Cookie');
  expect(respCookies).toMatch('breedersdb.id.token=');
  expect(respCookies).toMatch('breedersdb.user=');
  if (!respCookies) {
    throw new Error('No cookies');
  }
  user1CookiesReqHeader = cookieReqHeaderFromRespHeader(respCookies);

  const result = await postOrFail(
    { query: meQuery },
    { Cookie: user1CookiesReqHeader },
  );
  expect(result.data.Me.user.email).toBe(user1.email);
  expect(result.data.Me.user.locale).not.toBe(null);
  expect(result.data.Me.user.last_signin).not.toBe(null);
  expect(result.data.Me.user.failed_signin_attempts).toBe(0);
});

test('create personal access token before password change', async () => {
  const result = await postOrFail(
    {
      query: createPersonalAccessTokenMutation,
      variables: { name: 'before password change' },
    },
    { Cookie: user1CookiesReqHeader },
  );
  user1Pat = result.data.CreatePersonalAccessToken.token;
});

test('change password', async () => {
  const result = await postOrFail({
    query: changePasswordMutation,
    variables: { user_id: user1Id, password: user1.password2 },
  });
  expect(result.data.ChangePassword.id).toBe(user1Id);
  expect(
    new Date(result.data.ChangePassword.user.modified).valueOf(),
  ).toBeGreaterThan(
    new Date(result.data.ChangePassword.user.created).valueOf(),
  );
});

test('signed out after password change', async () => {
  const json = await post(
    { query: meQuery },
    { Cookie: user1CookiesReqHeader },
  );
  expect(json.errors).not.toBe(undefined);
  expect(json.errors[0]?.extensions?.code).toBe('access-denied');
  expect(json.errors[0]?.message).toBe(
    'Authentication hook unauthorized this request',
  );
  expect(json.data).toBe(undefined);
});

test('personal access token still valid after password change', async () => {
  const result = await postOrFail(
    { query: meQuery },
    { Authorization: 'Bearer ' + user1Pat },
  );
  expect(result.data.Me.user.email).toBe(user1.email);
});

test('user2 still signed in', async () => {
  const result = await postOrFail(
    { query: meQuery },
    { Cookie: user2CookiesReqHeader },
  );
  expect(result.data.Me.user.email).toBe(user2.email);
  expect(result.data.Me.user.locale).not.toBe(null);
  expect(result.data.Me.user.last_signin).not.toBe(null);
  expect(result.data.Me.user.failed_signin_attempts).toBe(0);
});

test('user token last verify', async () => {
  const result = await postOrFail({ query: usersQuery }, adminHeaders);
  expect(result.data.users.length).toBe(2);

  expect(result.data.users[0].email).toBe(user1.email);
  expect(result.data.users[0].failed_signin_attempts).toBe(0);
  expect(result.data.users[0].last_signin).not.toBe(null);
  expect(
    result.data.users[0].user_tokens_aggregate.aggregate.max.last_verify,
  ).toBe(null); // after the password change there is no cookie token left
  expect(result.data.users[0].last_seen).not.toBe(null); // kept after sign out

  expect(result.data.users[1].email).toBe(user2.email);
  expect(result.data.users[1].failed_signin_attempts).toBe(0);
  expect(result.data.users[1].last_signin).not.toBe(null);
  expect(
    result.data.users[1].user_tokens_aggregate.aggregate.max.last_verify,
  ).not.toBe(null); // still signed in
});

test('modified is bumped if last seen changes along with other columns', async () => {
  const before = (await postOrFail({ query: usersQuery }, adminHeaders)).data
    .users[1];
  expect(before.locale).not.toBe('en-US');

  const result = await postOrFail(
    {
      query: /* GraphQL */ `
        mutation UpdateUser($id: Int!, $last_seen: timestamptz!) {
          update_users_by_pk(
            pk_columns: { id: $id }
            _set: { last_seen: $last_seen, locale: "en-US" }
          ) {
            modified
          }
        }
      `,
      variables: { id: user2Id, last_seen: new Date().toISOString() },
    },
    adminHeaders,
  );
  expect(
    new Date(result.data.update_users_by_pk.modified).valueOf(),
  ).toBeGreaterThan(new Date(before.modified).valueOf());
});

test('sign-in with new password', async () => {
  const { json, resp } = await postOrFailRaw({
    query: signinMutation,
    variables: { email: user1.email, password: user1.password2 },
  });
  expect(json.data.SignIn.id).toBe(user1Id);

  const respCookies = resp?.headers?.get('Set-Cookie');
  expect(respCookies).toMatch('breedersdb.id.token=');
  expect(respCookies).toMatch('breedersdb.user=');
  if (!respCookies) {
    throw new Error('No cookies');
  }
  user1CookiesReqHeader = cookieReqHeaderFromRespHeader(respCookies);

  const result = await postOrFail(
    { query: meQuery },
    { Cookie: user1CookiesReqHeader },
  );
  expect(result.data.Me.user.email).toBe(user1.email);
});

// rate limiting
test('sign in with wrong password rate limited', async () => {
  const date_start = new Date();
  for (let i = 0; i <= 3; i++) {
    const json = await post({
      query: signinMutation,
      variables: { email: user1.email, password: 'wrong' },
    });
    expect(json.errors).not.toBe(undefined);
    expect(json.data).toBe(undefined);

    switch (i) {
      case 0:
      case 1:
      case 2:
        expect(json.errors[0].message).toStartWith(
          'Unauthorized: Invalid password. Next possible sign in attempt is after',
        );
        break;
      case 3:
        expect(json.errors[0].message).toStartWith(
          'Forbidden: Too many failed sign in attempts, try again after',
        );
        break;
    }

    expect(json.errors[0].extensions.nextPossibleSignIn).not.toBe(undefined);
    const nextPossibleSignIn = new Date(
      json.errors[0].extensions.nextPossibleSignIn,
    );

    switch (i) {
      case 0:
      case 1:
        expect(nextPossibleSignIn.getTime()).toBeGreaterThan(
          date_start.getTime(),
        );
        expect(nextPossibleSignIn.getTime()).toBeLessThan(
          date_start.getTime() + 500,
        );
        break;
      case 2:
      case 3:
        expect(nextPossibleSignIn.getTime()).toBeGreaterThan(
          date_start.getTime() + 1500,
        );
        expect(nextPossibleSignIn.getTime()).toBeLessThan(
          date_start.getTime() + 2500,
        );
        break;
    }
  }
});

test('failed sign in attempts after rate limited', async () => {
  const result = await postOrFail({ query: usersQuery }, adminHeaders);
  expect(result.data.users.length).toBe(2);
  expect(result.data.users[0].email).toBe(user1.email);
  expect(result.data.users[0].failed_signin_attempts).toBe(3);
  expect(result.data.users[0].first_failed_signin_attempt).not.toBe(null);
  expect(result.data.users[0].last_signin).not.toBe(null);
  expect(result.data.users[0].locale).not.toBe(null);

  expect(result.data.users[1].email).toBe(user2.email);
  expect(result.data.users[1].failed_signin_attempts).toBe(0);
  expect(result.data.users[1].first_failed_signin_attempt).toBe(null);
  expect(result.data.users[1].last_signin).not.toBe(null);
  expect(result.data.users[1].locale).not.toBe(null);
});

test('change password resets failed sign in attempts', async () => {
  const result = await postOrFail({
    query: changePasswordMutation,
    variables: { user_id: user1Id, password: user1.password },
  });
  expect(result.data.ChangePassword.id).toBe(user1Id);
  expect(result.data.ChangePassword.user.failed_signin_attempts).toBe(0);
  expect(result.data.ChangePassword.user.first_failed_signin_attempt).toBe(
    null,
  );
});

// -----------------------------------------------------------------------------
// Password reset flow
// -----------------------------------------------------------------------------
describe('password reset flow', () => {
  const sendPasswordResetMailMutation = /* GraphQL */ `
    mutation SendPasswordResetMail($email: citext!) {
      SendPasswordResetMail(email: $email) {
        id
      }
    }
  `;
  const resetPasswordMutation = /* GraphQL */ `
    mutation ResetPassword($token: String!, $password: String!) {
      ResetPassword(token: $token, newPassword: $password) {
        id
      }
    }
  `;

  function expectError(json: any, code: number, message: string) {
    expect(json.errors[0].extensions.code).toBe(code);
    expect(json.errors[0].message).toBe(message);
    expect(json.data).toBe(undefined);
  }

  // a token for user1 that is valid except for the given overrides
  async function signResetToken({
    key = config.PASSWORD_RESET_SECRET,
    claims = {},
  }: {
    key?: string;
    claims?: object;
  }) {
    const { data } = await postOrFail({ query: usersQuery }, adminHeaders);
    const unsigned = [
      { alg: 'HS256' },
      {
        iss: process.env.CLOUD_FUNCTION_URL,
        aud: process.env.CLOUD_FUNCTION_URL,
        sub: user1.email,
        mod: data.users[0].modified,
        exp: Math.floor(Date.now() / 1000) + 3600,
        ...claims,
      },
    ]
      .map((part) => Buffer.from(JSON.stringify(part)).toString('base64url'))
      .join('.');
    const signature = createHmac('sha256', key)
      .update(unsigned)
      .digest('base64url');
    return `${unsigned}.${signature}`;
  }

  async function getLatestMailId() {
    const resp = await fetch(
      `${config.MAILPIT_URL}/api/v1/search?query=to:${user1.email}&limit=1`,
    );
    const { messages } = (await resp.json()) as { messages: { ID: string }[] };
    return messages[0]?.ID;
  }

  async function requestResetMail(headers?: HeadersInit) {
    // mailpit keeps the mails of earlier runs
    const previousMailId = await getLatestMailId();
    const { data } = await postOrFail(
      {
        query: sendPasswordResetMailMutation,
        variables: { email: user1.email },
        operationName: 'SendPasswordResetMail',
      },
      headers,
    );
    expect(data.SendPasswordResetMail.id).toBe(user1Id);

    let mailId = await getLatestMailId();
    for (let i = 0; i < 20 && mailId === previousMailId; i++) {
      await Bun.sleep(100);
      mailId = await getLatestMailId();
    }
    if (!mailId || mailId === previousMailId) {
      throw new Error('No password reset mail received');
    }

    const resp = await fetch(`${config.MAILPIT_URL}/api/v1/message/${mailId}`);
    const { Subject, Text, HTML } = (await resp.json()) as {
      Subject: string;
      Text: string;
      HTML: string;
    };
    const [link, token] =
      Text.match(/https?:\/\/\S+\/#\/reset-password\?token=([\w.-]+)/) ?? [];
    if (!link || !token) {
      throw new Error('No reset link in the password reset mail');
    }
    return { subject: Subject, text: Text, html: HTML, link, token };
  }

  async function requestResetToken(headers?: HeadersInit) {
    return (await requestResetMail(headers)).token;
  }

  afterEach(async () => {
    // reset rate limiting
    await postOrFail(
      {
        query: /* GraphQL */ `
          mutation DeleteAllLoggedActions {
            delete_logged_actions(where: {}) {
              affected_rows
            }
          }
        `,
      },
      adminHeaders,
    );
  });

  describe('request password reset', () => {
    test('invalid email', async () => {
      const json = await post({
        query: sendPasswordResetMailMutation,
        variables: { email: 'invalid' },
      });
      expectError(json, 400, 'Bad Request: Enter a valid email address.');
    });

    test('rate limited', async () => {
      let json;
      for (let i = 0; i < 6; i++) {
        json = await post({
          query: sendPasswordResetMailMutation,
          variables: { email: 'tester@breedersdb.com' },
        });
      }
      expectError(
        json,
        429,
        'Too Many Requests: Too many password reset requests',
      );
    });

    test('unknown email', async () => {
      const json = await post({
        query: sendPasswordResetMailMutation,
        variables: { email: 'tester@breedersdb.com' },
      });
      expectError(json, 404, 'Not Found: User not found');
    });

    const english = {
      subject: 'Your Password Reset Request for BreedersDB',
      text: 'Hi,\n\nFollow this link to reset your password: LINK\n\nIf you did not request a password reset, please ignore this email.\n\nHave an excellent day,\nBreedersDB',
      html: '<p>Hi,</p><p>Click the following link to reset your password: <a href="LINK">LINK</a></p><p>If you did not request a password reset, please ignore this email.</p><p>Have an excellent day,<br />BreedersDB</p>',
    };
    const german = {
      subject: 'Deine Anfrage zum Zurücksetzen des Passworts für BreedersDB',
      text: 'Hallo\n\nÖffne diesen Link, um dein Passwort zurückzusetzen: LINK\n\nFalls du das Zurücksetzen des Passworts nicht angefordert hast, ignoriere bitte diese E-Mail.\n\nEinen schönen Tag wünscht dir\nBreedersDB',
      html: '<p>Hallo</p><p>Klicke auf den folgenden Link, um dein Passwort zurückzusetzen: <a href="LINK">LINK</a></p><p>Falls du das Zurücksetzen des Passworts nicht angefordert hast, ignoriere bitte diese E-Mail.</p><p>Einen schönen Tag wünscht dir<br />BreedersDB</p>',
    };

    test.each([
      ['en-US', english],
      ['xx-XX', english],
      // last, because the later tests use the same user and this is the default
      ['de-CH', german],
    ])('mail for the locale %s', async (locale, expected) => {
      await postOrFail(
        {
          query: /* GraphQL */ `
            mutation SetLocale($id: Int!, $locale: String!) {
              update_users_by_pk(
                pk_columns: { id: $id }
                _set: { locale: $locale }
              ) {
                id
              }
            }
          `,
          variables: { id: user1Id, locale },
        },
        adminHeaders,
      );

      const { subject, text, html, link, token } = await requestResetMail();
      expect({
        subject,
        text: text.replaceAll('\r\n', '\n').replace(link, 'LINK').trim(),
        html: html.replaceAll(link, 'LINK').trim(),
      }).toEqual(expected);

      const reset = await postOrFail({
        query: resetPasswordMutation,
        variables: { token, password: user1.password },
      });
      expect(reset.data.ResetPassword.id).toBe(user1Id);
    });
  });

  describe('with the cookie of a revoked session', () => {
    let revokedSession: { Cookie: string };

    beforeAll(async () => {
      revokedSession = { Cookie: await signIn(user1.email, user1.password) };
      await postOrFail({ query: signOutMutation }, revokedSession);
      await expectAccessDenied(revokedSession);
    });

    test('sends the password reset mail', async () => {
      await requestResetToken(revokedSession);
    });

    test('sets the new password', async () => {
      await postOrFail(
        {
          query: resetPasswordMutation,
          variables: {
            token: await signResetToken({}),
            password: user1.password2,
          },
          operationName: 'ResetPassword',
        },
        revokedSession,
      );
      await signIn(user1.email, user1.password2);
    });
  });

  describe('reset password', () => {
    test('missing token', async () => {
      const json = await post({
        query: resetPasswordMutation,
        variables: { password: 'Asdfasdf1!', token: '' },
      });
      expectError(
        json,
        400,
        'Bad Request: Missing or malformatted newPassword or token',
      );
    });

    test('missing password', async () => {
      const json = await post({
        query: resetPasswordMutation,
        variables: { token: 'asdf', password: '' },
      });
      expectError(
        json,
        400,
        'Bad Request: Missing or malformatted newPassword or token',
      );
    });

    test.each([
      ['invalid signature', { key: 'wrong key' }],
      ['invalid issuer', { claims: { iss: 'http://wrong' } }],
      ['invalid audience', { claims: { aud: 'http://wrong' } }],
      ['expired', { claims: { exp: Math.floor(Date.now() / 1000) - 60 } }],
    ])('invalid token: %s', async (_, override) => {
      const json = await post({
        query: resetPasswordMutation,
        variables: {
          token: await signResetToken(override),
          password: user1.password2,
        },
      });
      expectError(json, 401, 'Unauthorized: Invalid token');
    });

    // also proves that the tokens above are valid except for the override
    test('unknown email', async () => {
      const json = await post({
        query: resetPasswordMutation,
        variables: {
          token: await signResetToken({
            claims: { sub: 'unknown@breedersdb.com' },
          }),
          password: user1.password2,
        },
      });
      expectError(json, 404, 'Not Found: User not found');
    });

    test('invalid password', async () => {
      const json = await post({
        query: resetPasswordMutation,
        variables: { token: await requestResetToken(), password: 'weak' },
      });
      expectError(
        json,
        400,
        'Bad Request: Make the password longer or more complex.' +
          ' (8 characters if: uppercase+lowercase+number+special character,' +
          ' 12 characters if: uppercase+lowercase+number, 32 characters otherwise)',
      );
    });

    test('the mailed token sets a new password once', async () => {
      const token = await requestResetToken();

      const reset = await postOrFail({
        query: resetPasswordMutation,
        variables: { token, password: user1.password2 },
      });
      expect(reset.data.ResetPassword.id).toBe(user1Id);

      // before the sign-in, which could also modify the user
      const json = await post({
        query: resetPasswordMutation,
        variables: { token, password: user1.password },
      });
      expectError(
        json,
        403,
        'Unauthorized: User was modified since token was created',
      );

      const signIn = await postOrFail({
        query: signinMutation,
        variables: { email: user1.email, password: user1.password2 },
      });
      expect(signIn.data.SignIn.id).toBe(user1Id);
    });

    test('signs the user out but keeps the personal access tokens', async () => {
      const cookies = await signIn(user1.email, user1.password2);
      const token = await createToken(cookies, 'before password reset');

      await postOrFail({
        query: resetPasswordMutation,
        variables: {
          token: await signResetToken({}),
          password: user1.password,
        },
      });

      await expectAccessDenied({ Cookie: cookies });
      await expectSignedIn(token, user1.email);
      await expectSignedIn({ Cookie: user2CookiesReqHeader }, user2.email);
    });
  });
});

// -----------------------------------------------------------------------------
// Personal Access Tokens
// -----------------------------------------------------------------------------
describe('personal access tokens', () => {
  let pat1: {
    id: number;
    token: string;
    expires?: string | null;
  };
  let pat2: {
    id: number;
    token: string;
    expires?: string | null;
  };

  test('create personal access token', async () => {
    if (!user2CookiesReqHeader) {
      throw new Error('No cookies');
    }
    const result = await postOrFail(
      {
        query: createPersonalAccessTokenMutation,
        variables: { name: 'my first pat' },
      },
      { Cookie: user2CookiesReqHeader },
    );

    expect(result.data.CreatePersonalAccessToken.id).toBeGreaterThan(0);
    expect(result.data.CreatePersonalAccessToken.user_id).toBe(user2Id);
    expect(result.data.CreatePersonalAccessToken.name).toBe('my first pat');
    expect(result.data.CreatePersonalAccessToken.token).toHaveLength(76);
    expect(result.data.CreatePersonalAccessToken.expires).toBe(null);
    expect(result.data.CreatePersonalAccessToken.last_verify).toBe(null);
    pat1 = {
      id: result.data.CreatePersonalAccessToken.id,
      token: result.data.CreatePersonalAccessToken.token,
      expires: result.data.CreatePersonalAccessToken.expires,
    };
  });

  test('create expired personal access token', async () => {
    if (!user2CookiesReqHeader) {
      throw new Error('No cookies');
    }
    const soon = new Date(Date.now() + 1000); // 1 second in the future
    const result = await postOrFail(
      {
        query: createPersonalAccessTokenMutation,
        variables: {
          name: 'expires soon',
          expires: soon.toISOString(),
        },
      },
      { Cookie: user2CookiesReqHeader },
    );

    expect(result.data.CreatePersonalAccessToken.id).toBeGreaterThan(0);
    expect(result.data.CreatePersonalAccessToken.name).toBe('expires soon');
    expect(result.data.CreatePersonalAccessToken.token).toHaveLength(76);
    expect(new Date(result.data.CreatePersonalAccessToken.expires)).toEqual(
      soon,
    );
    pat2 = {
      id: result.data.CreatePersonalAccessToken.id,
      token: result.data.CreatePersonalAccessToken.token,
      expires: result.data.CreatePersonalAccessToken.expires,
    };
  });

  test('personal access token use updates last seen but not modified', async () => {
    const getUser2 = async () =>
      (await postOrFail({ query: usersQuery }, adminHeaders)).data.users[1];
    const before = await getUser2();

    await postOrFail(
      { query: meQuery },
      { Authorization: 'Bearer ' + pat1.token },
    );

    const after = await getUser2();
    expect(new Date(after.last_seen).valueOf()).toBeGreaterThan(
      new Date(before.last_seen).valueOf(),
    );
    expect(after.modified).toBe(before.modified);
  });

  test('get me with personal access token', async () => {
    const json = await postOrFail(
      { query: meQuery },
      { Authorization: 'Bearer ' + pat1.token },
    );
    expect(json.data.Me.user.email).toBe(user2.email);
  });

  test('fail to get me with expired personal access token', async () => {
    const wait = new Date(pat2.expires!).getTime() - Date.now() + 2000;
    await new Promise((r) => setTimeout(r, wait));

    const json = await post(
      { query: meQuery },
      { Authorization: 'Bearer ' + pat2.token },
    );
    expect(json.errors).not.toBe(undefined);
    expect(json.errors[0]?.extensions?.code).toBe('access-denied');
    expect(json.data).toBe(undefined);
  });

  test('fail to get me without bearer in header', async () => {
    const json = await post({ query: meQuery }, { Authorization: pat1.token });
    expect(json.errors).not.toBe(undefined);
    expect(json.errors[0]?.extensions?.code).toBe('access-denied');
    expect(json.data).toBe(undefined);
  });

  test('fail to get me with missing space in header', async () => {
    const json = await post(
      { query: meQuery },
      { Authorization: 'Bearer' + pat1.token },
    );
    expect(json.errors).not.toBe(undefined);
    expect(json.errors[0]?.extensions?.code).toBe('access-denied');
    expect(json.data).toBe(undefined);
  });

  test('can get me with multiple spaces in header', async () => {
    const json = await postOrFail(
      { query: meQuery },
      { Authorization: 'Bearer     ' + pat1.token + '   ' },
    );
    expect(json.data.Me.user.email).toBe(user2.email);
  });

  test('can get me with lower case in header', async () => {
    const json = await postOrFail(
      { query: meQuery },
      { authorization: 'bearer     ' + pat1.token + '   ' },
    );
    expect(json.data.Me.user.email).toBe(user2.email);
  });

  test('last verify is not null after use', async () => {
    const json = await postOrFail(
      { query: meQuery },
      { Authorization: 'Bearer ' + pat1.token },
    );
    expect(json.data.Me.user.email).toBe(user2.email);
    expect(json.data.Me.user.last_verify).not.toBe(null);
  });

  test('fail to get me with invalid tail personal access token', async () => {
    const invalid = pat1.token.slice(0, -1) + 'x';
    const json = await post(
      { query: meQuery },
      { Authorization: 'Bearer ' + invalid },
    );
    expect(json.errors).not.toBe(undefined);
    expect(json.errors[0]?.extensions?.code).toBe('access-denied');
    expect(json.data).toBe(undefined);
  });

  test('fail to get me with invalid head personal access token', async () => {
    const invalid = 'x' + pat1.token.slice(1);
    const json = await post(
      { query: meQuery },
      { Authorization: 'Bearer ' + invalid },
    );
    expect(json.errors).not.toBe(undefined);
    expect(json.errors[0]?.extensions?.code).toBe('access-denied');
    expect(json.data).toBe(undefined);
  });

  test('fail to get me with tail shortened personal access token', async () => {
    const invalid = pat1.token.slice(0, -1);
    const json = await post(
      { query: meQuery },
      { Authorization: 'Bearer ' + invalid },
    );
    expect(json.errors).not.toBe(undefined);
    expect(json.errors[0]?.extensions?.code).toBe('access-denied');
    expect(json.data).toBe(undefined);
  });

  test('fail to get me with head shortened personal access token', async () => {
    const invalid = pat1.token.slice(1);
    const json = await post(
      { query: meQuery },
      { Authorization: 'Bearer ' + invalid },
    );
    expect(json.errors).not.toBe(undefined);
    expect(json.errors[0]?.extensions?.code).toBe('access-denied');
    expect(json.data).toBe(undefined);
  });

  test('fail to get me with empty personal access token', async () => {
    const invalid = '';
    const json = await post(
      { query: meQuery },
      { Authorization: 'Bearer ' + invalid },
    );
    expect(json.errors).not.toBe(undefined);
    expect(json.errors[0]?.extensions?.code).toBe('access-denied');
    expect(json.data).toBe(undefined);
  });

  test('fail to get me with over long personal access token', async () => {
    const invalid = pat1.token + pat1.token;
    const json = await post(
      { query: meQuery },
      { Authorization: 'Bearer ' + invalid },
    );
    expect(json.errors).not.toBe(undefined);
    expect(json.errors[0]?.extensions?.code).toBe('access-denied');
    expect(json.data).toBe(undefined);
  });

  test('delete personal access token', async () => {
    if (!user2CookiesReqHeader) {
      throw new Error('No cookies');
    }
    const result = await postOrFail(
      {
        query: deletePersonalAccessTokenMutation,
        variables: { id: pat1.id },
      },
      { Authorization: 'Bearer ' + pat1.token },
    );
    expect(result.data.delete_user_tokens_by_pk.id).toBe(pat1.id);
  });

  test('fail to get me with deleted personal access token', async () => {
    const json = await post(
      { query: meQuery },
      { Authorization: 'Bearer ' + pat1.token },
    );
    expect(json.errors).not.toBe(undefined);
    expect(json.errors[0]?.extensions?.code).toBe('access-denied');
    expect(json.data).toBe(undefined);
  });

  test('fail to create personal access token without auth', async () => {
    const json = await post({
      query: createPersonalAccessTokenMutation,
      variables: { name: 'no auth' },
    });
    expect(json.errors).not.toBe(undefined);
    expect(json.errors[0]?.extensions?.code).toBe(401);
    expect(json.errors[0]?.message).toBe(
      'Unauthorized: User not authenticated',
    );
    expect(json.data).toBe(undefined);
  });

  test('fail to insert personal access token directly', async () => {
    const json = await post({
      query: /* GraphQL */ `
        mutation MyMutation($hash: String!, $user1Id: Int!) {
          insert_user_tokens_one(
            object: {
              name: "directly inserted"
              token_hash: $hash
              type: "pat"
              user_id: $user1Id
            }
          ) {
            id
          }
        }
      `,
      variables: { hash: pat1.token, user1Id: user1Id },
    });
    expect(json.errors).not.toBe(undefined);
    expect(json.errors[0]?.message).toBe(
      "field 'insert_user_tokens_one' not found in type: 'mutation_root'",
    );
    expect(json.data).toBe(undefined);
  });

  describe('delete all personal access tokens of a user', () => {
    const deletePersonalAccessTokensMutation = /* GraphQL */ `
      mutation DeletePersonalAccessTokens($user_id: Int!) {
        delete_user_tokens(
          where: { user_id: { _eq: $user_id }, type: { _eq: "pat" } }
        ) {
          affected_rows
        }
      }
    `;
    const changePasswordAndDeleteTokensMutation = /* GraphQL */ `
      mutation ChangePasswordAndDeleteTokens(
        $user_id: Int!
        $password: String!
      ) {
        ChangePassword(user_id: $user_id, password: $password) {
          id
        }
        delete_user_tokens(
          where: { user_id: { _eq: $user_id }, type: { _eq: "pat" } }
        ) {
          affected_rows
        }
      }
    `;

    let user1Cookies: string;

    beforeAll(async () => {
      await postOrFail(
        {
          query: deletePersonalAccessTokensMutation,
          variables: { user_id: user1Id },
        },
        adminHeaders,
      );
      user1Cookies = await signIn(user1.email, user1.password);
    });

    test('deletes the tokens of another user but keeps the sessions', async () => {
      const first = await createToken(user1Cookies, 'first');
      const second = await createToken(user1Cookies, 'second');
      const ofUser2 = await createToken(user2CookiesReqHeader, 'of user2');

      const result = await postOrFail(
        {
          query: deletePersonalAccessTokensMutation,
          variables: { user_id: user1Id },
        },
        { Cookie: user2CookiesReqHeader },
      );

      expect(result.data.delete_user_tokens.affected_rows).toBe(2);
      await expectAccessDenied(first);
      await expectAccessDenied(second);
      await expectSignedIn({ Cookie: user1Cookies }, user1.email);
      await expectSignedIn(ofUser2, user2.email);
    });

    test('does not delete the sessions of another user', async () => {
      const result = await postOrFail(
        {
          query: /* GraphQL */ `
            mutation DeleteSessions($user_id: Int!) {
              delete_user_tokens(where: { user_id: { _eq: $user_id } }) {
                affected_rows
              }
            }
          `,
          variables: { user_id: user1Id },
        },
        { Cookie: user2CookiesReqHeader },
      );

      expect(result.data.delete_user_tokens.affected_rows).toBe(0);
      await expectSignedIn({ Cookie: user1Cookies }, user1.email);
    });

    test('keeps the tokens if the password change of the same request fails', async () => {
      const token = await createToken(user1Cookies, 'rejected password');

      const json = await post(
        {
          query: changePasswordAndDeleteTokensMutation,
          variables: { user_id: user1Id, password: 'weak' },
        },
        { Cookie: user1Cookies },
      );

      expect(json.errors[0].message).toStartWith(
        'Bad Request: Make the password longer or more complex.',
      );
      await expectSignedIn(token, user1.email);
    });

    test('deletes the own tokens along with a password change', async () => {
      const token = await createToken(user1Cookies, 'accepted password');

      await postOrFail(
        {
          query: changePasswordAndDeleteTokensMutation,
          variables: { user_id: user1Id, password: user1.password2 },
        },
        { Cookie: user1Cookies },
      );

      await expectAccessDenied(token);
      await expectAccessDenied({ Cookie: user1Cookies });
    });
  });
});
