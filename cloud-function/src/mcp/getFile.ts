import { buffer } from 'node:stream/consumers';
import sharp from 'sharp';
import { getContentHeaders } from '../attachments/contentHeaders';
import {
  ATTACHMENT_FILE_NAME_REGEX,
  ATTACHMENT_STORAGE_PREFIX,
} from '../attachments/fileName';
import { attachmentUploadConfig } from '../attachments/upload';
import { imageCacheConfig } from '../images/cache';
import { IMAGE_FILE_NAME_REGEX } from '../images/fileName';
import { config } from '../lib/config';
import { getCachedImageAsBuffer } from '../lib/image';
import { downloadFile, getFileSize, isNotFoundError } from '../lib/storage';

// one of the cached widths
const PHOTO_WIDTH = 1024;
// Claude scales larger images down
const MAX_EDGE_LENGTH = 1568;

export async function getFile(
  fileName: string,
): Promise<{ jpeg: Buffer } | { url: string }> {
  const isPhotoName = IMAGE_FILE_NAME_REGEX.test(fileName);
  const isAttachmentName = ATTACHMENT_FILE_NAME_REGEX.test(fileName);
  if (!isPhotoName && !isAttachmentName) {
    throw new Error(
      'Invalid file name. Use the unchanged "text_value" of a PHOTO or ATTACHMENT attribute, or a "photo_note".',
    );
  }

  // a photo and a JPEG attachment can't be told apart by their names
  const file =
    (isPhotoName && (await ignoreNotFound(getPhoto(fileName)))) ||
    (isAttachmentName && (await ignoreNotFound(getAttachment(fileName))));
  if (!file) {
    throw new Error('File not found.');
  }
  return file;
}

async function getPhoto(fileName: string) {
  const photo = await getCachedImageAsBuffer({
    fileName,
    width: PHOTO_WIDTH,
    config: imageCacheConfig,
  });
  return { jpeg: await toJpeg(photo) };
}

async function getAttachment(fileName: string) {
  const storageFileName = ATTACHMENT_STORAGE_PREFIX + fileName;

  const contentType = getContentHeaders(fileName, fileName)['Content-Type'];
  if (contentType.startsWith('image/')) {
    return { jpeg: await toJpeg(await buffer(downloadFile(storageFileName))) };
  }

  await getFileSize(storageFileName); // throws if the file doesn't exist
  // the only configured URL with the public origin
  const { origin } = new URL(config.PASSWORD_RESET_URL);
  return { url: origin + attachmentUploadConfig.getUrl(fileName) };
}

function toJpeg(image: Buffer) {
  return sharp(image)
    .autoOrient()
    .resize({
      width: MAX_EDGE_LENGTH,
      height: MAX_EDGE_LENGTH,
      fit: 'inside',
      withoutEnlargement: true,
    })
    .flatten({ background: 'white' }) // JPEG has no transparency
    .jpeg()
    .toBuffer();
}

async function ignoreNotFound<T>(promise: Promise<T>) {
  try {
    return await promise;
  } catch (e) {
    if (isNotFoundError(e)) {
      return undefined;
    }
    throw e;
  }
}
