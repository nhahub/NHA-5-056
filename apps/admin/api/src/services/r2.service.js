// Cloudflare R2 S3 client for the ADMIN backend (Object READ ONLY).
//
// Only read operations are implemented on purpose: the Admin backend issues temporary presigned GET URLs and
// HEAD checks. There is no upload/put/delete helper here, so the read-only guarantee is enforced in code.
//
// SECURITY: never log a presigned URL or an object key together with its URL.

const { R2_CONFIG } = require('../config/r2');
const { signLegacyUrl, TTL } = require('../utils/legacyAccess');

let client = null;
let presigner = null;

const getSdk = () => {
  if (!client) {
    // eslint-disable-next-line global-require
    const { S3Client } = require('@aws-sdk/client-s3');
    // eslint-disable-next-line global-require
    const { getSignedUrl } = require('@aws-sdk/s3-request-presigner');

    client = new S3Client({
      region: R2_CONFIG.region, // "auto"
      endpoint: R2_CONFIG.endpoint,
      forcePathStyle: true,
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
    const error = new Error('Object storage is not configured.');
    error.statusCode = 503;
    throw error;
  }
};

// Presigned GET for an object. The disposition lets the browser view (inline) the original file name.
const createDownloadUrl = async ({ key, fileName, contentType, expiresIn = R2_CONFIG.downloadExpiresSeconds }) => {
  assertConfigured();
  const { GetObjectCommand } = require('@aws-sdk/client-s3');
  const command = new GetObjectCommand({
    Bucket: R2_CONFIG.bucket,
    Key: key,
    ...(contentType ? { ResponseContentType: contentType } : {}),
    ...((fileName || String(key).startsWith("documents/")) ? { ResponseCacheControl: "private, no-store" } : {}),
    ...(fileName ? { ResponseContentDisposition: `inline; filename="${String(fileName).replace(/["\\\r\n]/g, '_')}"` } : {})
  });
  return getSdk().presigner(s3(), command, { expiresIn });
};

// Read-only existence/metadata check (returns null when the object is missing).
const headObject = async (key) => {
  assertConfigured();
  const { HeadObjectCommand } = require('@aws-sdk/client-s3');
  try {
    return await s3().send(new HeadObjectCommand({ Bucket: R2_CONFIG.bucket, Key: key }));
  } catch (err) {
    if (['NotFound', 'NoSuchKey', '404'].includes(err.name) || err.$metadata?.httpStatusCode === 404) {
      return null;
    }
    throw err;
  }
};

// Turns the OPAQUE value stored in `providerdocuments.fileUrl` into a usable URL:
//   * a trusted legacy /uploads URL is signed; other external references retain legacy behavior;
//   * an R2 object key is turned into a short-lived presigned GET URL.
const resolveDocumentUrl = async (fileUrl, fileName) => {
  if (!fileUrl) {
    const error = new Error('This document has no file reference.');
    error.statusCode = 404;
    throw error;
  }
  if (/^https?:\/\//i.test(fileUrl)) {
    // Only trusted legacy upload references receive a short-lived signed link.
    const parsed = new URL(fileUrl);
    if (parsed.pathname.startsWith('/uploads/')) {
      try {
        if (process.env.NODE_ENV === 'production' && parsed.protocol !== 'https:') throw new Error('HTTPS required');
        const url = signLegacyUrl(fileUrl, {origin:process.env.LEGACY_DOCUMENT_ORIGIN,secret:process.env.LEGACY_DOCUMENT_ACCESS_SECRET});
        return {url, provider:'legacy-private', expiresIn:TTL};
      } catch (_) {
        const error = new Error('Legacy document requires private storage access configuration.');
        error.statusCode = 503; throw error;
      }
    }
    return { url: fileUrl, provider: 'external', expiresIn: null };
  }
  const url = await createDownloadUrl({ key: fileUrl, fileName });
  return { url, provider: 'r2', expiresIn: R2_CONFIG.downloadExpiresSeconds };
};

module.exports = {
  createDownloadUrl,
  headObject,
  resolveDocumentUrl
};
