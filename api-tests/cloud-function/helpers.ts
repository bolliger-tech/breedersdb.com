import { createHash, randomUUID } from 'node:crypto';
import { adminHeaders, postOrFail, postOrFailRaw } from '../fetch';
import { config } from '../config';

export type AssetType = 'images' | 'attachments';

type Credentials = { email: string; password: string };

export async function deleteUser({ email }: Credentials) {
  await postOrFail(
    {
      query: /* GraphQL */ `
        mutation DeleteUser($email: citext!) {
          delete_user_tokens(where: { user: { email: { _eq: $email } } }) {
            affected_rows
          }
          delete_users(where: { email: { _eq: $email } }) {
            affected_rows
          }
        }
      `,
      variables: { email },
    },
    adminHeaders,
  );
}

/**
 * Replaces the user if it exists.
 * @returns the auth cookie of the user
 */
export async function createSignedInUser(user: Credentials) {
  await deleteUser(user);
  await postOrFail(
    {
      query: /* GraphQL */ `
        mutation InsertUser($email: citext!, $password: String!) {
          InsertUser(object: { email: $email, password: $password }) {
            email
          }
        }
      `,
      variables: user,
    },
    adminHeaders,
  );
  const { resp } = await postOrFailRaw({
    query: /* GraphQL */ `
      mutation SignIn($email: citext!, $password: String!) {
        SignIn(email: $email, password: $password) {
          id
        }
      }
    `,
    variables: user,
  });
  return resp.headers
    .getSetCookie()
    .map((setCookie) => setCookie.split(';')[0])
    .join('; ');
}

export const sha256 = (file: Buffer<ArrayBuffer>) =>
  createHash('sha256').update(file).digest('hex');

// files are stored by their hash and outlive the test run. unique content
// ensures that a download returns the file of the current run.
export const uniqueFile = () => Buffer.from(`test ${randomUUID()}`);

export async function uniqueJpeg() {
  const jpeg = await Bun.file(
    new URL('../../cloud-function/dev/smoke.jpg', import.meta.url),
  ).bytes();
  // decoders ignore data after the end of the image
  return Buffer.concat([jpeg, uniqueFile()]);
}

export function upload(
  type: AssetType,
  file: Buffer<ArrayBuffer>,
  fileName: string,
  headers: Record<string, string>,
) {
  return fetch(`${config.ASSETS_URL}/upload/${type}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/octet-stream',
      'x-file-hash': sha256(file),
      'x-file-name': fileName,
      ...headers,
    },
    body: file,
  });
}
