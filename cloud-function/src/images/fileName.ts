export const IMAGE_STORAGE_PREFIX = 'images/';

// must accept every photo file name that the database accepts; the database is stricter: only lower case hex
// the legacy photos have a 32 character filename, the new ones have 64
export const IMAGE_FILE_NAME_REGEX = /^(\w{32}|\w{64})\.(jpe?g|avif)$/;
