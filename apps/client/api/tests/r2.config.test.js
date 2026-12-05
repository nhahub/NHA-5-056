/**
 * Pure-logic tests for the Client R2 configuration + helpers.
 *
 * These run WITHOUT credentials and WITHOUT the AWS SDK installed: they cover the validation rules,
 * the server-controlled object key and the HMAC upload token (the parts that must be correct for the
 * security guarantees to hold). Runtime R2 behaviour is exercised separately, on purpose, only when real
 * credentials are present (see docs/storage/R2_INTEGRATION.md).
 *
 * Run with: npm run test:r2
 */

const test = require("node:test");
const assert = require("node:assert");

// Dummy values (never real secrets) so the config module loads fully. Real env values are not overwritten.
process.env.R2_ACCOUNT_ID = process.env.R2_ACCOUNT_ID || "test-account";
process.env.R2_ENDPOINT = process.env.R2_ENDPOINT || "https://test-account.r2.cloudflarestorage.com";
process.env.R2_BUCKET = process.env.R2_BUCKET || "test-bucket";
process.env.R2_ACCESS_KEY_ID = process.env.R2_ACCESS_KEY_ID || "test-access-key-id";
process.env.R2_SECRET_ACCESS_KEY = process.env.R2_SECRET_ACCESS_KEY || "test-secret-access-key";
process.env.R2_UPLOAD_TOKEN_SECRET = process.env.R2_UPLOAD_TOKEN_SECRET || "test-upload-token-secret";

const CONFIG_PATH = require.resolve("../src/config/r2");
const config = require(CONFIG_PATH);
const loadFresh = () => {
  delete require.cache[CONFIG_PATH];
  return require(CONFIG_PATH);
};

const futurePayload = (overrides = {}) => ({
  v: 1,
  k: "documents/providers/u1/license/123-abcdef.jpg",
  u: "user-1",
  t: "license",
  m: "image/jpeg",
  s: 1234,
  n: "license.jpg",
  r: null,
  e: Math.floor(Date.now() / 1000) + 600,
  ...overrides
});

test("isR2Configured is true when every required variable is present", () => {
  assert.strictEqual(config.isR2Configured(), true);
  assert.deepStrictEqual(config.r2EnvProblems(), []);
});

test("r2EnvProblems reports the missing variable NAMES only", () => {
  const saved = { ...process.env };
  ["R2_ENDPOINT", "R2_BUCKET", "R2_ACCESS_KEY_ID", "R2_SECRET_ACCESS_KEY", "R2_UPLOAD_TOKEN_SECRET"].forEach(
    (name) => delete process.env[name]
  );
  const fresh = loadFresh();

  const problems = fresh.r2EnvProblems();
  assert.strictEqual(fresh.isR2Configured(), false);
  ["R2_ENDPOINT", "R2_BUCKET", "R2_ACCESS_KEY_ID", "R2_SECRET_ACCESS_KEY", "R2_UPLOAD_TOKEN_SECRET"].forEach(
    (name) => assert.ok(problems.includes(`${name} (missing)`), `${name} should be reported`),
  );
  // Only names, never values.
  assert.ok(problems.every((p) => p.endsWith("(missing)")));

  Object.assign(process.env, saved);
  loadFresh();
});

test("isAllowedMime accepts only the four permitted types", () => {
  ["image/jpeg", "image/png", "image/webp", "application/pdf", "IMAGE/PNG"].forEach((mime) =>
    assert.ok(config.isAllowedMime(mime), `${mime} should be allowed`),
  );
  ["image/gif", "text/html", "application/zip", "application/octet-stream", "image/svg+xml", ""].forEach((mime) =>
    assert.ok(!config.isAllowedMime(mime), `${mime} should be rejected`),
  );
});

test("extensionMatchesMime enforces the extension <-> MIME pairing", () => {
  assert.ok(config.extensionMatchesMime("photo.JPG", "image/jpeg"));
  assert.ok(config.extensionMatchesMime("photo.jpeg", "image/jpeg"));
  assert.ok(config.extensionMatchesMime("scan.pdf", "application/pdf"));
  assert.ok(!config.extensionMatchesMime("evil.exe", "image/png"));
  assert.ok(!config.extensionMatchesMime("noextension", "image/png"));
  assert.ok(!config.extensionMatchesMime("a.png", "application/pdf"));
});

test("extensionForMime maps each allowed MIME to its default extension", () => {
  assert.strictEqual(config.extensionForMime("image/jpeg"), ".jpg");
  assert.strictEqual(config.extensionForMime("image/png"), ".png");
  assert.strictEqual(config.extensionForMime("image/webp"), ".webp");
  assert.strictEqual(config.extensionForMime("application/pdf"), ".pdf");
  assert.strictEqual(config.extensionForMime("text/html"), null);
});

test("MAX_FILE_SIZE is 5 MB", () => {
  assert.strictEqual(config.MAX_FILE_SIZE, 5 * 1024 * 1024);
});

test("buildObjectKey is server-controlled, well-formed and unpredictable", () => {
  const key = config.buildObjectKey({
    scope: "providers",
    ownerId: "abc123",
    documentType: "License",
    mimeType: "image/jpeg"
  });
  assert.match(key, /^documents\/providers\/abc123\/License\/\d+-[0-9a-f]{32}\.jpg$/);

  const again = config.buildObjectKey({
    scope: "providers",
    ownerId: "abc123",
    documentType: "License",
    mimeType: "image/jpeg"
  });
  assert.notStrictEqual(key, again, "two calls must never produce the same key");
});

test("buildObjectKey strips path-traversal characters from the document type", () => {
  const key = config.buildObjectKey({
    scope: "patients",
    ownerId: "u1",
    documentType: "../../etc/passwd",
    mimeType: "application/pdf"
  });
  assert.ok(!key.includes(".."), "no directory traversal allowed");
  assert.ok(key.startsWith("documents/patients/u1/"));
  assert.ok(key.endsWith(".pdf"));
  // An unknown scope falls back to the safe "patients" bucket.
  const fallback = config.buildObjectKey({ scope: "weird", ownerId: "u1", documentType: "x", mimeType: "image/png" });
  assert.ok(fallback.startsWith("documents/patients/u1/"));
});

test("upload token round-trips and preserves the owner binding", () => {
  const payload = futurePayload();
  const token = config.signUploadToken(payload);
  const decoded = config.verifyUploadToken(token);

  assert.strictEqual(decoded.k, payload.k);
  assert.strictEqual(decoded.u, "user-1");
  assert.strictEqual(decoded.t, "license");
  assert.strictEqual(decoded.m, "image/jpeg");
  assert.strictEqual(decoded.s, 1234);
});

test("upload token rejects a tampered signature", () => {
  const token = config.signUploadToken(futurePayload());
  const [body, sig] = token.split(".");
  const flipped = (sig[0] === "A" ? "B" : "A") + sig.slice(1);

  assert.throws(
    () => config.verifyUploadToken(`${body}.${flipped}`),
    (err) => err.statusCode === 400
  );
});

test("upload token rejects a tampered payload", () => {
  const token = config.signUploadToken(futurePayload());
  const [, sig] = token.split(".");
  const forgedBody = Buffer.from(JSON.stringify(futurePayload({ u: "someone-else" }))).toString("base64url");

  assert.throws(
    () => config.verifyUploadToken(`${forgedBody}.${sig}`),
    (err) => err.statusCode === 400
  );
});

test("upload token rejects an expired token", () => {
  const token = config.signUploadToken(futurePayload({ e: Math.floor(Date.now() / 1000) - 10 }));
  assert.throws(
    () => config.verifyUploadToken(token),
    (err) => err.statusCode === 400
  );
});

test("upload token rejects missing or malformed input", () => {
  assert.throws(() => config.verifyUploadToken(undefined), (err) => err.statusCode === 400);
  assert.throws(() => config.verifyUploadToken("not-a-token"), (err) => err.statusCode === 400);
  assert.throws(() => config.verifyUploadToken("only-one-part."), (err) => err.statusCode === 400);
});

test("the R2 service module loads without the AWS SDK (lazy loading contract)", () => {
  assert.doesNotThrow(() => require("../src/services/r2.service"));
});
