import { test, describe, expect, beforeAll, afterAll } from 'bun:test';
import { config } from '../config';
import {
  createSignedInUser,
  deleteUser,
  sha256,
  uniqueFile,
  uniqueJpeg,
  upload,
  type AssetType,
} from './helpers';

const MAX_SIZE_BYTES = 16 * 1024 * 1024;

const user = { email: 'uploader@breedersdb.com', password: 'Asdfasdf1!' };
let cookie: string;

beforeAll(async () => {
  cookie = await createSignedInUser(user);
});

afterAll(() => deleteUser(user));

async function uploadAndDownload(
  type: AssetType,
  file: Buffer<ArrayBuffer>,
  fileName: string,
) {
  const uploaded = await upload(type, file, fileName, { Cookie: cookie });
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
      { Cookie: cookie },
    );
    await expectRejected(resp, 400, 'File too large, max 16MB');
  });

  test('not a JPEG as image', async () => {
    const png = Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
      'base64',
    );
    const resp = await upload('images', png, 'photo.jpg', {
      Cookie: cookie,
    });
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
