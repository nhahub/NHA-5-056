// Cloudflare R2 S3 client for the CLIENT backend (Object Read & Write).
//
// The @aws-sdk packages are required lazily so that modules able to run without credentials (pure
// validation, unit tests, the app before the upload route is called) do not need them installed.
//
// SECURITY: credentials are read from the environment file only. Never log a presigned URL, an object
// key together with its URL, or any credential.

const { R2_CONFIG } = require("../config/r2");

let client = null;
let presigner = null;

const getSdk = () => {
  if (!client) {
    // eslint-disable-next-line global-require
    const { S3Client } = require("@aws-sdk/client-s3");
    // eslint-disable-next-line global-require
    const { getSignedUrl } = require("@aws-sdk/s3-request-presigner");

    client = new S3Client({
      region: R2_CONFIG.region, // "auto"
      endpoint: R2_CONFIG.endpoint,
      forcePathStyle: true, // required for the R2 S3 endpoint
      credentials: {
        accessKeyId: R2_CONFIG.accessKeyId,
        secretAccessKey: R2_CONFIG.secretAccessKey
      }
    });
    presigner = getSignedUrl;
  }
  return { client, presigner };
};

const s3 = () => getSdk().client;

const assertConfigured = () => {
  const publicBuckets = [process.env.COMMUNITY_R2_BUCKET, process.env.CATALOG_MEDIA_R2_BUCKET].filter(Boolean);
  const publicKeys = [process.env.COMMUNITY_R2_ACCESS_KEY_ID, process.env.CATALOG_MEDIA_R2_ACCESS_KEY_ID].filter(Boolean);
  if (!R2_CONFIG.endpoint || !R2_CONFIG.bucket || !R2_CONFIG.accessKeyId || !R2_CONFIG.secretAccessKey ||
      publicBuckets.includes(R2_CONFIG.bucket) || publicKeys.includes(R2_CONFIG.accessKeyId)) {
    const error = new Error("Object storage is not configured.");
    error.statusCode = 503;
    throw error;
  }
};

// Presigned PUT so the browser uploads the bytes directly to R2. The Content-Type is a signed header, so
// the browser MUST send it back exactly as returned.
const createUploadUrl = async ({ key, contentType, expiresIn = R2_CONFIG.uploadExpiresSeconds }) => {
  assertConfigured();
  const { PutObjectCommand } = require("@aws-sdk/client-s3");
  const command = new PutObjectCommand({
    Bucket: R2_CONFIG.bucket,
    Key: key,
    ContentType: contentType
  });
  return getSdk().presigner(s3(), command, { expiresIn });
};

// Presigned GET (also used by the Client so a provider can open their own document). The content
// disposition makes the browser download or display the original file name.
const createDownloadUrl = async ({ key, fileName, contentType, expiresIn = R2_CONFIG.downloadExpiresSeconds }) => {
  assertConfigured();
  const { GetObjectCommand } = require("@aws-sdk/client-s3");
  const command = new GetObjectCommand({
    Bucket: R2_CONFIG.bucket,
    Key: key,
    ...(contentType ? { ResponseContentType: contentType } : {}),
    ...((fileName || String(key).startsWith("documents/")) ? { ResponseCacheControl: "private, no-store" } : {}),
    ...(fileName ? { ResponseContentDisposition: `inline; filename="${String(fileName).replace(/["\\\r\n]/g, "_")}"` } : {})
  });
  return getSdk().presigner(s3(), command, { expiresIn });
};

// Verifies an object exists and returns its metadata (used at upload completion). Never throws for a
// missing object: returns null instead.
const headObject = async (key) => {
  assertConfigured();
  const { HeadObjectCommand } = require("@aws-sdk/client-s3");
  try {
    return await s3().send(new HeadObjectCommand({ Bucket: R2_CONFIG.bucket, Key: key }));
  } catch (err) {
    if (["NotFound", "NoSuchKey", "404"].includes(err.name) || err.$metadata?.httpStatusCode === 404) {
      return null;
    }
    throw err;
  }
};

// Reads the first bytes of the object so the real content can be validated (magic numbers), not just the
// declared MIME type. A 16-byte range request downloads almost nothing.
const readFirstBytes = async (key, length = 16) => {
  assertConfigured();
  const { GetObjectCommand } = require("@aws-sdk/client-s3");
  const res = await s3().send(
    new GetObjectCommand({ Bucket: R2_CONFIG.bucket, Key: key, Range: `bytes=0-${length - 1}` })
  );
  const chunks = [];
  for await (const chunk of res.Body) chunks.push(chunk);
  return Buffer.concat(chunks);
};

// Deletes an object (used to clean up a rejected/invalid upload and when a document is removed). Object
// deletion is never exposed through a public API of its own.
const deleteObject = async (key) => {
  assertConfigured();
  const { DeleteObjectCommand } = require("@aws-sdk/client-s3");
  await s3().send(new DeleteObjectCommand({ Bucket: R2_CONFIG.bucket, Key: key }));
};

// Server-side upload used ONLY by the one-off migration tooling. Normal uploads always go straight from
// the browser to R2 via createUploadUrl; this helper never backs a public API route.
const putObject = async ({ key, body, contentType, contentLength }) => {
  assertConfigured();
  const { PutObjectCommand } = require("@aws-sdk/client-s3");
  await s3().send(
    new PutObjectCommand({
      Bucket: R2_CONFIG.bucket,
      Key: key,
      Body: body,
      ...(contentType ? { ContentType: contentType } : {}),
      ...(contentLength != null ? { ContentLength: contentLength } : {})
    })
  );
};

module.exports = {
  createUploadUrl,
  createDownloadUrl,
  headObject,
  readFirstBytes,
  deleteObject,
  putObject
};
