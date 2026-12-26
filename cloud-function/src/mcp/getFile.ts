import { buffer } from 'node:stream/consumers';
import sharp from 'sharp';
import { getInlineContentType } from '../attachments/contentHeaders';
import {
  ATTACHMENT_FILE_NAME_REGEX,
  ATTACHMENT_STORAGE_PREFIX,
} from '../attachments/fileName';
import { attachmentUploadConfig } from '../attachments/upload';
import { imageCacheConfig, MEDIUM_IMAGE_WIDTH } from '../images/cache';
import { IMAGE_FILE_NAME_REGEX } from '../images/fileName';
import { config } from '../lib/config';
import { getCachedImageAsBuffer } from '../lib/image';
import { downloadFile, getFileSize, isNotFoundError } from '../lib/storage';
import { MAX_RESULT_LENGTH } from './maxResultLength';

// Photos rarely fit the size limit at full quality. The first version that fits
// is used. 1568 is the limit of Claude's standard-resolution models.
const JPEG_VERSIONS = [
  { maxEdge: 1568, quality: 80 },
  { maxEdge: 1568, quality: 60 },
  { maxEdge: 1024, quality: 70 },
  { maxEdge: 1024, quality: 50 },
  { maxEdge: 768, quality: 50 },
  { maxEdge: 512, quality: 50 },
];

export async function getFile(
  fileName: string,
): Promise<{ jpegBase64: string } | { url: string }> {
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
    width: MEDIUM_IMAGE_WIDTH,
    config: imageCacheConfig,
  });
  return { jpegBase64: await toJpegBase64(photo) };
}

async function getAttachment(fileName: string) {
  const storageFileName = ATTACHMENT_STORAGE_PREFIX + fileName;

  if (getInlineContentType(fileName)?.startsWith('image/')) {
    return {
      jpegBase64: await toJpegBase64(
        await buffer(downloadFile(storageFileName)),
      ),
    };
  }

  await getFileSize(storageFileName); // throws if the file doesn't exist
  return {
    url: config.PUBLIC_ORIGIN + attachmentUploadConfig.getUrl(fileName),
  };
}

async function toJpegBase64(image: Buffer) {
  for (const { maxEdge, quality } of JPEG_VERSIONS) {
    const jpeg = await sharp(image)
      .autoOrient()
      .resize({
        width: maxEdge,
        height: maxEdge,
        fit: 'inside',
        withoutEnlargement: true,
      })
      .flatten({ background: 'white' }) // JPEG has no transparency
      .jpeg({ quality })
      .toBuffer();
    const base64 = jpeg.toString('base64');
    if (base64.length <= MAX_RESULT_LENGTH) {
      return base64;
    }
  }
  throw new Error('The image is too large, even at the lowest quality.');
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
