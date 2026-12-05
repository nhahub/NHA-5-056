// Cloudflare R2 (S3-compatible) configuration for the CLIENT backend.
//
// SECURITY: the Client backend uses its own Object READ & WRITE S3 credentials. The values live only in
// this backend's environment file (.env, never committed) and are never sent to, or embedded in, any
// frontend. This module also holds the pure, dependency-free helpers (type rules, object-key generation,
// upload-token signing) so they can be unit-tested without the AWS SDK or real credentials.
//
// The actual S3 client is created lazily in services/r2.service.js (it needs @aws-sdk/*).

const crypto = require("crypto");

// Allowed types: the same list the existing multipart upload accepts (jpg/jpeg/png/webp/pdf).
const ALLOWED_MIME_EXT_MAP = {
  "image/jpeg": [".jpg", ".jpeg"],
  "image/png": [".png"],
  "image/webp": [".webp"],
  "application/pdf": [".pdf"]
};
const ALLOWED_MIME_TYPES = Object.keys(ALLOWED_MIME_EXT_MAP);
const ALLOWED_EXTENSIONS = [].concat(...Object.values(ALLOWED_MIME_EXT_MAP));
const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5 MB, same limit as the multipart upload

const bool = (value, fallback) => {
  if (value === undefined || value === null || value === "") return fallback;
  return String(value).toLowerCase() === "true" || value === "1";
};

const R2_CONFIG = {
  accountId: process.env.R2_ACCOUNT_ID || "",
  endpoint: process.env.R2_ENDPOINT || "",
  bucket: process.env.R2_BUCKET || "",
  region: process.env.R2_REGION || "auto",
  // Object Read & Write credentials for the Client backend
  accessKeyId: process.env.R2_ACCESS_KEY_ID || "",
  secretAccessKey: process.env.R2_SECRET_ACCESS_KEY || "",
  // Configurable presigned-URL lifetimes (seconds). Changing the env file is enough, no code change.
  uploadExpiresSeconds: Number(process.env.R2_UPLOAD_URL_EXPIRES_SECONDS) || 1800,
  downloadExpiresSeconds: Number(process.env.R2_DOWNLOAD_URL_EXPIRES_SECONDS) || 600,
  // Signs the short-lived upload token returned with the presigned PUT URL
  uploadTokenSecret: process.env.R2_UPLOAD_TOKEN_SECRET || "",
  // Keep the legacy local disk upload path available during the transition
  keepLocalUploads: bool(process.env.R2_KEEP_LOCAL_UPLOADS, true)
};

// Returns the NAMES of the variables that are missing/incorrect (never the values).
const r2EnvProblems = () => {
  const required = ["R2_ENDPOINT", "R2_BUCKET", "R2_ACCESS_KEY_ID", "R2_SECRET_ACCESS_KEY", "R2_UPLOAD_TOKEN_SECRET"];
  return required.filter((name) => !R2_CONFIG[{
    R2_ENDPOINT: "endpoint",
    R2_BUCKET: "bucket",
    R2_ACCESS_KEY_ID: "accessKeyId",
    R2_SECRET_ACCESS_KEY: "secretAccessKey",
    R2_UPLOAD_TOKEN_SECRET: "uploadTokenSecret"
  }[name]]).map((name) => `${name} (missing)`);
};

const isR2Configured = () => r2EnvProblems().length === 0;

const isAllowedMime = (mimeType) => ALLOWED_MIME_TYPES.includes(String(mimeType || "").toLowerCase());

const extensionForMime = (mimeType) => (ALLOWED_MIME_EXT_MAP[String(mimeType || "").toLowerCase()] || [])[0] || null;

// The extension the browser reports must match the MIME type we accept (defence in depth; the real check
// happens on the bytes themselves during upload completion).
const extensionMatchesMime = (fileName, mimeType) => {
  const allowed = ALLOWED_MIME_EXT_MAP[String(mimeType || "").toLowerCase()];
  if (!allowed) return false;
  const ext = `.${String(fileName || "").split(".").pop().toLowerCase()}`;
  return allowed.includes(ext);
};

// Server-controlled, unpredictable object key: never derived from user input alone.
// documents/{scope}/{ownerId}/{documentType}/{random}.{ext}
const buildObjectKey = ({ scope, ownerId, documentType, mimeType }) => {
  const ext = extensionForMime(mimeType) || ".bin";
  const safeType = String(documentType || "other").replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 40) || "other";
  const safeScope = scope === "providers" ? "providers" : "patients";
  const random = crypto.randomBytes(16).toString("hex");
  return `documents/${safeScope}/${String(ownerId)}/${safeType}/${Date.now()}-${random}${ext}`;
};

// ---- upload token (HMAC) ---------------------------------------------------------------------------
// The presigned PUT URL is a temporary bearer credential. The token binds the server-generated object key
// to the authenticated user so the completion endpoint NEVER has to trust an object key sent by the client.

const b64url = (buffer) => Buffer.from(buffer).toString("base64url");

const signUploadToken = (payload) => {
  const body = b64url(JSON.stringify(payload));
  const sig = b64url(crypto.createHmac("sha256", R2_CONFIG.uploadTokenSecret).update(body).digest());
  return `${body}.${sig}`;
};

// Returns the decoded payload, or throws a 400-level error when the token is invalid, tampered with or expired.
const verifyUploadToken = (token) => {
  const invalid = (message) => {
    const error = new Error(message);
    error.statusCode = 400;
    return error;
  };
  if (!token || typeof token !== "string") throw invalid("Upload token is missing.");

  const [body, sig] = token.split(".");
  if (!body || !sig) throw invalid("Upload token is malformed.");

  const expected = crypto.createHmac("sha256", R2_CONFIG.uploadTokenSecret).update(body).digest();
  const provided = Buffer.from(sig, "base64url");
  if (provided.length !== expected.length || !crypto.timingSafeEqual(provided, expected)) {
    throw invalid("Upload token signature is invalid.");
  }

  let payload;
  try {
    payload = JSON.parse(Buffer.from(body, "base64url").toString("utf8"));
  } catch (err) {
    throw invalid("Upload token is malformed.");
  }

  if (!payload || typeof payload.e !== "number" || payload.e < Math.floor(Date.now() / 1000)) {
    throw invalid("Upload token has expired.");
  }
  return payload;
};

module.exports = {
  R2_CONFIG,
  MAX_FILE_SIZE,
  ALLOWED_MIME_TYPES,
  ALLOWED_EXTENSIONS,
  ALLOWED_MIME_EXT_MAP,
  r2EnvProblems,
  isR2Configured,
  isAllowedMime,
  extensionForMime,
  extensionMatchesMime,
  buildObjectKey,
  signUploadToken,
  verifyUploadToken
};
