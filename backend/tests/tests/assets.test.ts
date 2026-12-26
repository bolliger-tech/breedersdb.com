import { test, describe, expect, beforeAll, afterAll } from 'bun:test';
import { createHash, randomUUID } from 'node:crypto';
import { postOrFail, postOrFailRaw } from '../fetch';
import { config } from '../config';

type AssetType = 'images' | 'attachments';

const MAX_SIZE_BYTES = 16 * 1024 * 1024;

const user = { email: 'uploader@breedersdb.com', password: 'Asdfasdf1!' };
let cookie: string;

const adminHeaders = {
  'X-Hasura-Admin-Secret': config.HASURA_GRAPHQL_ADMIN_SECRET,
};

async function deleteUser() {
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
      variables: { email: user.email },
    },
    adminHeaders,
  );
}

beforeAll(async () => {
  await deleteUser();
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
  cookie = resp.headers
    .getSetCookie()
    .map((setCookie) => setCookie.split(';')[0])
    .join('; ');
});

afterAll(deleteUser);

const sha256 = (file: Buffer<ArrayBuffer>) =>
  createHash('sha256').update(file).digest('hex');

// files are stored by their hash and outlive the test run. unique content
// ensures that a download returns the file of the current run.
const uniqueFile = () => Buffer.from(`test ${randomUUID()}`);

async function uniqueJpeg() {
  const jpeg = await Bun.file(
    new URL('../../../cloud-function/dev/smoke.jpg', import.meta.url),
  ).bytes();
  // decoders ignore data after the end of the image
  return Buffer.concat([jpeg, uniqueFile()]);
}

function upload(
  type: AssetType,
  file: Buffer<ArrayBuffer>,
  fileName: string,
  headers: Record<string, string> = { Cookie: cookie },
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

async function uploadAndDownload(
  type: AssetType,
  file: Buffer<ArrayBuffer>,
  fileName: string,
) {
  const uploaded = await upload(type, file, fileName);
  expect(uploaded.status).toBe(200);
  const { url } = (await uploaded.json()) as { url: string };
  expect(url).toStartWith(`/api/assets/${type}/`);

  const downloaded = await fetch(
    config.ASSETS_URL + url.replace('/api/assets', ''),
  );
  expect(downloaded.status).toBe(200);
  return downloaded;
}

const content = async (resp: Response) => Buffer.from(await resp.arrayBuffer());

async function expectRejected(resp: Response, status: number, message: string) {
  expect(await resp.text()).toBe(message);
  expect(resp.status).toBe(status);
}

describe('upload and download', () => {
  test('an image keeps its content', async () => {
    const jpeg = await uniqueJpeg();
    const resp = await uploadAndDownload('images', jpeg, 'photo.jpg');
    expect((await content(resp)).equals(jpeg)).toBe(true);
  });

  test.each([
    ['report.pdf', 'inline'],
    ['data.csv', 'attachment'],
  ])(
    'the attachment %s keeps its content and is served as %s',
    async (fileName, disposition) => {
      const file = uniqueFile();
      const resp = await uploadAndDownload('attachments', file, fileName);
      expect((await content(resp)).equals(file)).toBe(true);
      expect(resp.headers.get('content-disposition')).toStartWith(
        `${disposition};`,
      );
      expect(resp.headers.get('x-content-type-options')).toBe('nosniff');
    },
  );
});

describe('rejected uploads', () => {
  test('not signed in', async () => {
    const resp = await upload('attachments', uniqueFile(), 'a.txt', {});
    await expectRejected(resp, 401, 'Unauthorized');
  });

  test('invalid personal access token, even with a valid cookie', async () => {
    const resp = await upload('attachments', uniqueFile(), 'a.txt', {
      Cookie: cookie,
      Authorization: 'Bearer invalid',
    });
    await expectRejected(resp, 401, 'Unauthorized');
  });

  test('wrong hash', async () => {
    const resp = await upload('attachments', uniqueFile(), 'a.txt', {
      Cookie: cookie,
      'x-file-hash': sha256(uniqueFile()),
    });
    await expectRejected(resp, 400, 'Hash mismatch');
  });

  test('larger than 16 MB', async () => {
    const resp = await upload(
      'attachments',
      Buffer.alloc(MAX_SIZE_BYTES + 1),
      'a.bin',
    );
    await expectRejected(resp, 400, 'File too large, max 16MB');
  });

  test('not a JPEG as image', async () => {
    const png = Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
      'base64',
    );
    const resp = await upload('images', png, 'photo.jpg');
    await expectRejected(resp, 400, 'Invalid image format, must be JPEG');
  });
});

describe('rejected downloads', () => {
  const download = (type: AssetType, fileName: string) =>
    fetch(`${config.ASSETS_URL}/${type}/x?file=${fileName}`);

  test.each(['images', 'attachments'] as const)(
    'invalid file name in %s',
    async (type) => {
      const resp = await download(type, 'invalid.jpg');
      await expectRejected(resp, 400, 'Bad Request: invalid parameter "file"');
    },
  );

  test.each(['images', 'attachments'] as const)(
    'missing file in %s',
    async (type) => {
      const resp = await download(type, `${sha256(uniqueFile())}.jpg`);
      await expectRejected(resp, 404, 'Not Found');
    },
  );
});
