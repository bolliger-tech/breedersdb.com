import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import { createSignedInUser, deleteUser } from '../cloud-function/helpers';
import { post } from '../fetch';

const user = { email: 'user-tokens-test@example.com', password: 'Asdfasdf1!' };
let cookies: string;

beforeAll(async () => {
  cookies = await createSignedInUser(user);
});

afterAll(() => deleteUser(user));

const createToken = (name: string, expires: string | null = null) =>
  post(
    {
      query: /* GraphQL */ `
        mutation CreateToken($name: citext!, $expires: timestamptz) {
          CreatePersonalAccessToken(
            object: { name: $name, expires: $expires }
          ) {
            id
            name
            token
          }
        }
      `,
      variables: { name, expires },
    },
    { Cookie: cookies },
  );

const updateToken = (id: number, changes: object) =>
  post(
    {
      query: /* GraphQL */ `
        mutation UpdateToken($id: Int!, $changes: user_tokens_set_input!) {
          update_user_tokens_by_pk(pk_columns: { id: $id }, _set: $changes) {
            name
            expires
          }
        }
      `,
      variables: { id, changes },
    },
    { Cookie: cookies },
  );

async function createTokenOrFail(name: string) {
  const { data, errors } = await createToken(name);
  expect(errors).toBe(undefined);
  return data.CreatePersonalAccessToken as { id: number; token: string };
}

describe('name', () => {
  test('is trimmed on create', async () => {
    const created = await createToken(' created ');
    expect(created.data.CreatePersonalAccessToken.name).toBe('created');
  });

  test('is trimmed on update', async () => {
    const { id } = await createTokenOrFail('before update');
    const updated = await updateToken(id, { name: ' updated ' });
    expect(updated.data.update_user_tokens_by_pk.name).toBe('updated');
  });

  test('must not be blank', async () => {
    const created = await createToken(' ');
    expect(created.errors[0].message).toContain('user_tokens_check');

    const { id } = await createTokenOrFail('not blank');
    const updated = await updateToken(id, { name: ' ' });
    expect(updated.errors[0].message).toContain('user_tokens_check');
  });

  test('must differ from the other tokens of the user after trimming', async () => {
    await createTokenOrFail('taken');

    const created = await createToken(' taken ');
    expect(created.errors[0].message).toContain('Uniqueness violation.');

    const { id } = await createTokenOrFail('free');
    const updated = await updateToken(id, { name: ' taken ' });
    expect(updated.errors[0].message).toContain('Uniqueness violation.');
  });
});

describe('expires', () => {
  test.each(['infinity', '-infinity'])('refuses %s', async (expires) => {
    const { id } = await createTokenOrFail(`expires ${expires}`);
    const updated = await updateToken(id, { expires });
    expect(updated.errors[0].message).toContain('user_tokens_expires_check');
  });

  test.each([
    ['a past date', '2001-01-01T00:00:00+00:00'],
    ['a date in the far future', '2500-01-01T00:00:00+00:00'],
    ['null', null],
  ])('accepts %s', async (label, expires) => {
    const { id } = await createTokenOrFail(`expires ${label}`);
    const updated = await updateToken(id, { expires });
    expect(updated.data.update_user_tokens_by_pk.expires).toBe(expires);
  });

  test('CreatePersonalAccessToken refuses a past date with its own message', async () => {
    const created = await createToken('past', '2001-01-01T00:00:00Z');
    expect(created.errors[0].message).toBe(
      'Bad Request: expires must be in the future',
    );
  });
});
