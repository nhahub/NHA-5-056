/**
 * Pure-logic tests for the Admin R2 configuration + read-only guarantee.
 *
 * These run WITHOUT credentials and WITHOUT the AWS SDK installed. They assert the Admin backend is
 * physically unable to upload/delete (no such helpers exist) and that config problems are reported by
 * variable NAME only.
 *
 * Run with: npm run test:r2
 */

const test = require("node:test");
const assert = require("node:assert");

// Dummy values (never real secrets) so the config module loads fully. They win over .env because
// the variables are already set when config.loadEnv() runs (dotenv never overwrites existing values).
process.env.R2_ACCOUNT_ID = process.env.R2_ACCOUNT_ID || "test-account";
process.env.R2_ENDPOINT = process.env.R2_ENDPOINT || "https://test-account.r2.cloudflarestorage.com";
process.env.R2_BUCKET = process.env.R2_BUCKET || "test-bucket";
process.env.R2_ACCESS_KEY_ID = process.env.R2_ACCESS_KEY_ID || "test-readonly-access-key-id";
process.env.R2_SECRET_ACCESS_KEY = process.env.R2_SECRET_ACCESS_KEY || "test-readonly-secret-access-key";

const CONFIG_PATH = require.resolve("../src/config/r2");
const config = require(CONFIG_PATH);
const r2Service = require("../src/services/r2.service");

const loadFreshConfig = () => {
  delete require.cache[CONFIG_PATH];
  return require(CONFIG_PATH);
};

test("isR2Configured is true when every required variable is present", () => {
  assert.strictEqual(config.isR2Configured(), true);
  assert.deepStrictEqual(config.r2EnvProblems(), []);
});

test("r2EnvProblems reports the missing variable NAMES only", () => {
  const saved = { ...process.env };
  ["R2_ENDPOINT", "R2_BUCKET", "R2_ACCESS_KEY_ID", "R2_SECRET_ACCESS_KEY"].forEach((name) => delete process.env[name]);
  const fresh = loadFreshConfig();

  const problems = fresh.r2EnvProblems();
  assert.strictEqual(fresh.isR2Configured(), false);
  ["R2_ENDPOINT", "R2_BUCKET", "R2_ACCESS_KEY_ID", "R2_SECRET_ACCESS_KEY"].forEach((name) =>
    assert.ok(problems.includes(`${name} (missing)`), `${name} should be reported`),
  );
  assert.ok(problems.every((p) => p.endsWith("(missing)")));

  Object.assign(process.env, saved);
  loadFreshConfig();
});

test("default presigned download lifetime is 600 seconds", () => {
  assert.strictEqual(config.R2_CONFIG.downloadExpiresSeconds, 600);
});

test("the Admin service exposes NO upload, put or delete helper (read-only enforced in code)", () => {
  const exported = Object.keys(r2Service);
  assert.deepStrictEqual(exported.sort(), ["createDownloadUrl", "headObject", "resolveDocumentUrl"]);
  ["putObject", "deleteObject", "createUploadUrl", "upload"].forEach((forbidden) =>
    assert.strictEqual(typeof r2Service[forbidden], "undefined", `${forbidden} must not exist on the Admin service`),
  );
});

test("resolveDocumentUrl returns an absolute legacy URL untouched, without touching R2", async () => {
  const result = await r2Service.resolveDocumentUrl("https://cdn.example.com/legacy/file.pdf", "file.pdf");
  assert.deepStrictEqual(result, { url: "https://cdn.example.com/legacy/file.pdf", provider: "external", expiresIn: null });
});

test("resolveDocumentUrl rejects a document with no file reference", async () => {
  await assert.rejects(() => r2Service.resolveDocumentUrl(null, "file.pdf"), (err) => err.statusCode === 404);
});

test("the R2 service module loads without the AWS SDK (lazy loading contract)", () => {
  assert.doesNotThrow(() => require("../src/services/r2.service"));
});
