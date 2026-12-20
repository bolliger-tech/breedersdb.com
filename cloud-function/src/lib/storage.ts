import { Storage, type GetFilesOptions } from '@google-cloud/storage';

let gcs: ReturnType<typeof createGCS> | undefined;

// reuse the client, so its access token is cached across requests
function getGCS() {
  return (gcs ??= createGCS());
}

function createGCS() {
  const GOOGLE_APPLICATION_CREDENTIALS_BASE64 =
    process.env.GOOGLE_APPLICATION_CREDENTIALS_BASE64;
  const GOOGLE_STORAGE_PROJECT_ID = process.env.GOOGLE_STORAGE_PROJECT_ID;
  const GOOGLE_STORAGE_BUCKET_NAME = process.env.GOOGLE_STORAGE_BUCKET_NAME;
  const GOOGLE_STORAGE_API_ENDPOINT = process.env.GOOGLE_STORAGE_API_ENDPOINT;

  const credentials = GOOGLE_APPLICATION_CREDENTIALS_BASE64
    ? JSON.parse(
        Buffer.from(GOOGLE_APPLICATION_CREDENTIALS_BASE64, 'base64').toString(),
      )
    : undefined;

  if (!GOOGLE_STORAGE_PROJECT_ID || !GOOGLE_STORAGE_BUCKET_NAME) {
    throw new Error(
      'GOOGLE_STORAGE_PROJECT_ID and GOOGLE_STORAGE_BUCKET_NAME must be set',
    );
  }

  if (!credentials && !GOOGLE_STORAGE_API_ENDPOINT) {
    throw new Error(
      'Set GOOGLE_APPLICATION_CREDENTIALS_BASE64 to use real GCS, or GOOGLE_STORAGE_API_ENDPOINT to use an emulator (fake-gcs-server)',
    );
  }

  const storage = new Storage({
    projectId: GOOGLE_STORAGE_PROJECT_ID,
    // the fake-gcs-server needs a custom apiEndpoint
    // real GCS needs credentials
    ...(GOOGLE_STORAGE_API_ENDPOINT
      ? { apiEndpoint: GOOGLE_STORAGE_API_ENDPOINT }
      : { credentials }),
    // storage 9 authenticates custom endpoints too, and an API key needs no
    // credentials (googleapis/google-cloud-node#9873)
    ...(GOOGLE_STORAGE_API_ENDPOINT ? { apiKey: 'emulator' } : {}),
  });

  return {
    storage,
    bucketName: GOOGLE_STORAGE_BUCKET_NAME,
  };
}

export async function uploadFile(file: Buffer, fileName: string) {
  const { storage, bucketName } = getGCS();

  return storage.bucket(bucketName).file(fileName).save(file);
}

export function downloadFile(
  fileName: string,
  range?: { start: number; end: number },
) {
  const { storage, bucketName } = getGCS();

  return storage.bucket(bucketName).file(fileName).createReadStream(range);
}

export async function getFileSize(fileName: string) {
  const { storage, bucketName } = getGCS();

  const [metadata] = await storage
    .bucket(bucketName)
    .file(fileName)
    .getMetadata();
  return Number(metadata.size);
}

export function getFiles(options: GetFilesOptions) {
  const { storage, bucketName } = getGCS();

  return storage.bucket(bucketName).getFiles(options);
}

export function deleteFile(fileName: string) {
  const { storage, bucketName } = getGCS();

  return storage.bucket(bucketName).file(fileName).delete();
}

// GCS also answers 404 for a missing bucket. That is a misconfiguration, not a
// missing file, so it must surface as a server error.
export function isNotFoundError(e: any) {
  return e.code === 404 && !e.message.includes('bucket does not exist');
}
