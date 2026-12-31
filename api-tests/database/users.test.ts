import { afterAll, beforeAll, describe, expect, test } from 'bun:test';
import { createSignedInUser, deleteUser } from '../cloud-function/helpers';
import { adminHeaders, post, postOrFail } from '../fetch';

const user = { email: 'users-test@example.com', password: 'Asdfasdf1!' };
let userId: number;

beforeAll(async () => {
  await createSignedInUser(user);
  const { data } = await postOrFail({
    query: /* GraphQL */ `
      query UserId($email: citext!) {
        users(where: { email: { _eq: $email } }) {
          id
        }
      }
    `,
    variables: { email: user.email },
  });
  userId = data.users[0].id;
});

afterAll(async () => {
  await setEmail(user.email);
  await deleteUser(user);
});

const setEmail = (email: string) =>
  post({
    query: /* GraphQL */ `
      mutation UpdateEmail($id: Int!, $email: citext!) {
        update_users_by_pk(pk_columns: { id: $id }, _set: { email: $email }) {
          email
        }
      }
    `,
    variables: { id: userId, email },
  });

const insertUser = (email: string) =>
  post(
    {
      query: /* GraphQL */ `
        mutation InsertUser($email: citext!, $password: String!) {
          InsertUser(object: { email: $email, password: $password }) {
            id
          }
        }
      `,
      variables: { email, password: user.password },
    },
    adminHeaders,
  );

describe('email', () => {
  test.each([
    ['an empty string', ''],
    ['no email address', 'not an email'],
    ['a semicolon', 'a;b@example.com'],
    ['an equals sign', 'a=b@example.com'],
    ['a domain without a dot', 'admin@localhost'],
    ['a leading space', ' jane@example.com'],
    ['a trailing line break', 'jane@example.com\n'],
    ['255 characters', 'a'.repeat(243) + '@example.com'],
  ])('refuses %s', async (_, email) => {
    const updated = await setEmail(email);
    expect(updated.errors[0].message).toContain('users_email_check');
  });

  test.each([
    ['plus sign and dash', 'jane.doe+trees@mail.example-farm.ch'],
    ['upper case letters', 'Jane.DOE@Example.COM'],
    ['254 characters', 'a'.repeat(242) + '@example.com'],
  ])('accepts %s', async (_, email) => {
    const updated = await setEmail(email);
    expect(updated.data.update_users_by_pk.email).toBe(email);
  });

  test('InsertUser refuses an invalid address with its own message', async () => {
    const inserted = await insertUser('a;b@example.com');
    expect(inserted.errors[0].message).toBe(
      'Bad Request: Enter a valid email address.',
    );
  });
});
