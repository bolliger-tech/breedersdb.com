import sharp from 'sharp';
import { downloadFile, isNotFoundError, uploadFile } from './storage';
import { buffer } from 'node:stream/consumers';

export type CacheConfig = {
  allowedDimensions: {
    width: number | undefined | null;
    height: number | undefined | null;
  }[];
  // where the full size images are stored
  storagePrefix: string;
  // where the resized images are stored
  cachePrefix: string;
};

export async function getCachedImageAsBuffer({
  fileName,
  width,
  height,
  config,
}: {
  fileName: string;
  width?: number;
  height?: number;
  config: CacheConfig;
}) {
  return width || height
    ? await getResized({ fullSizeFileName: fileName, width, height, config })
    : await getFullSize(fileName, config);
}

async function getFullSize(fileName: string, config: CacheConfig) {
  const file = downloadFile(config.storagePrefix + fileName);
  return await buffer(file);
}

async function getResized({
  fullSizeFileName,
  width,
  height,
  config,
}: {
  fullSizeFileName: string;
  width?: number;
  height?: number;
  config: CacheConfig;
}) {
  if (typeof width !== 'undefined' && width <= 0)
    throw new Error(`Width must be > 0.`);
  if (typeof height !== 'undefined' && height <= 0)
    throw new Error(`Height must be > 0.`);
  if (!width && !height) throw new Error('Either width or height must be set.');

  const [hash, ext] = fullSizeFileName.split('.');
  const resizedFileName = `${config.cachePrefix}${hash}-${width ?? 0}x${height ?? 0}.${ext}`;

  const resizedFile = downloadFile(resizedFileName);
  const fullSizeFile = downloadFile(config.storagePrefix + fullSizeFileName);

  try {
    return await buffer(resizedFile);
  } catch (e: any) {
    if (isNotFoundError(e)) {
      // cache miss - carry on and render the resized image below
    } else {
      throw e;
    }
  }

  // let it throw on error (e.g. file not found)
  const fullSize = await buffer(fullSizeFile);
  const resized = await sharp(fullSize)
    .autoOrient() // the output has no EXIF tag that viewers could apply
    .resize({ width, height, fit: 'inside' })
    .toBuffer();

  if (!isCachableDimension({ width, height, config })) {
    console.warn('Skipped caching. Non-cachable image dimension:', {
      width,
      height,
    });
    return resized;
  }

  try {
    // store the resized image for future requests
    await uploadFile(resized, resizedFileName);
  } catch (e) {
    console.warn('Failed to store resized image:', e);
  }

  return resized;
}

function isCachableDimension({
  width,
  height,
  config,
}: {
  width?: number;
  height?: number;
  config: CacheConfig;
}) {
  return config.allowedDimensions.some(
    (dim) => dim.width == width && dim.height == height, // coerce undefined to null
  );
}
