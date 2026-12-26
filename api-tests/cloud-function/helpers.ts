import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { crc32, deflateSync } from 'node:zlib';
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

/**
 * A landscape JPEG with an EXIF tag that tells viewers to rotate it by 90°.
 */
export async function createRotatedJpeg() {
  const jpeg = await uniqueJpeg();
  const exif = Buffer.concat([
    Buffer.from('Exif\0\0MM\0*\0\0\0\x08', 'latin1'), // big-endian TIFF header
    // one tag: orientation (0x0112), type short, count 1, value 6; no next IFD
    Buffer.from('0001011200030000000100060000' + '00000000', 'hex'),
  ]);
  const marker = Buffer.from([0xff, 0xe1, 0, exif.length + 2]);
  return Buffer.concat([jpeg.subarray(0, 2), marker, exif, jpeg.subarray(2)]);
}

export function getJpegSize(jpeg: Buffer) {
  // skip the segments before the frame header (baseline or progressive)
  let offset = 2;
  while (![0xc0, 0xc2].includes(jpeg[offset + 1])) {
    offset += 2 + jpeg.readUInt16BE(offset + 2);
  }
  return {
    width: jpeg.readUInt16BE(offset + 7),
    height: jpeg.readUInt16BE(offset + 5),
  };
}

/**
 * A square PNG of random pixels, which compresses worse than any photo.
 */
export function createNoisePng(edgeLength: number) {
  const chunk = (type: string, data: Buffer) => {
    const typeAndData = Buffer.concat([Buffer.from(type), data]);
    const length = Buffer.alloc(4);
    length.writeUInt32BE(data.length);
    const checksum = Buffer.alloc(4);
    checksum.writeUInt32BE(crc32(typeAndData));
    return Buffer.concat([length, typeAndData, checksum]);
  };

  const header = Buffer.alloc(13);
  header.writeUInt32BE(edgeLength, 0);
  header.writeUInt32BE(edgeLength, 4);
  header.set([8, 2], 8); // 8 bits per channel, RGB

  // each row starts with its filter type, 0 is none
  const rows = Array.from({ length: edgeLength }, () =>
    Buffer.concat([Buffer.from([0]), randomBytes(edgeLength * 3)]),
  );

  return Buffer.concat([
    Buffer.from('\x89PNG\r\n\x1a\n', 'latin1'),
    chunk('IHDR', header),
    chunk('IDAT', deflateSync(Buffer.concat(rows))),
    chunk('IEND', Buffer.alloc(0)),
  ]);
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
