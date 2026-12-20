# Tabibi Go V2 — Task 10.1: Restore missing files, reconcile dependency declarations, and isolate tests

**Status: partial repair delivered; not a release-ready build.** This task modifies a separate copy of `Tabibi-Go-V2-UI-Catalog-Release-Candidate(1).zip`. No deletion of original files, no production connection, no deployment, no changes to real credentials, and no resolution of other task-10 items is claimed.

## Applied repairs

1. Restored the Client Web public tree from `Tabibi-Go-Complete.zip` and synchronized the latest existing V2 Admin brand files and favicon variants into the Client Web public tree, at the exact paths referenced by the UI and OG generator. This uses supplied artwork, not a new logo or stock replacements. The resulting tree contains 21 files, including placeholders; 11 PNG/WebP/ICO files passed image-format validation. The root `.env.example` guide was also restored (comments only, no credentials). This fixes the missing branding and favicon portion of A01-02; landing content is still incomplete.
2. Declared 13 directly imported Admin Web dependencies (12 Radix components and `clsx`) at the exact versions already present in its lockfile. Declared `sift` 17.1.4 as a Client API dev dependency. Matched the corresponding root lockfile declarations without changing existing package records, URLs, or integrity hashes. The repeated direct-import scan found zero undeclared literal package imports across the four apps. This does not constitute an npm install or dependency-vulnerability audit.
3. Corrected Task 02's finding regarding missing M1 tests: all four Jest test files already exist in the V2 archive under `src/__tests__/services/`. Updated the four package scripts to target that directory; no tests were deleted, overwritten, or skipped. Jest execution itself remains blocked by missing dependencies.
4. Added `scripts/isolated-test-env.cjs` and `tests/isolated-test-env.test.cjs` in Client API, and guarded `test_suite.js` before it imports any app modules. The legacy suite now requires explicit opt-in, refuses production mode and actual `.env` files, constructs a fresh loopback replica-set DB name, uses random synthetic secrets and an isolated temporary upload folder, and discards inherited service settings. It checks the connected database name before seeding, binds its HTTP server to loopback only, and now records unexpected exceptions as failures instead of potentially reporting a false successful exit. The guard tests are isolated; the full live suite was not executed. No real SMTP, R2, Redis, or AI credentials are used by this legacy test harness. The synthetic DB and temporary uploads are retained for inspection; run only on a disposable local MongoDB replica set. Existing unrelated test scripts are not certified safe by this change.

## Fresh validation

| Suite | Reported | Passed | Blocked |
|---|---:|---:|---:|
| Client API | 326 | 317 | 9 |
| Admin API | 127 | 121 | 6 |
| Client Web | 149 | 148 | 1 |
| Admin Web static contracts | 14 | 14 | 0 |
| Python AI | 30 | 30 | 0 |
| AI local HTTP | 7 | 7 | 0 |
| Browser safety guards | 5 | 5 | 0 |
| Total | 658 | 642 | 16 |

Eight new isolated guard tests are included in the 326 Client API cases, not double counted. All eight passed. Direct execution without opt-in returned exit 2 before application imports. Static parser checked 1,238 JS/TS files with zero parse errors. Localization check exited 0. The 16 blocked results have missing-module errors (mongoose, multer, sift, dotenv, or @tanstack/react-query). This is not code coverage, a full build, or a live E2E result. Older reproduced defects from Tasks 03–09 are not fixed in this subtask.

## Remaining blockers

- `ioredis` and `bullmq` still lack the Client API lockfile records. A fresh registry ping failed with DNS `EAI_AGAIN`; `npm install --package-lock-only --offline --ignore-scripts --no-audit --no-fund` failed with `ENOTCACHED` for BullMQ. No fabricated lock entries. Once npm registry access is available, run `npm install --package-lock-only --ignore-scripts --no-audit --no-fund` from `apps/client/api`, review the diff, then run `npm ci` in each JS app and all build/test/audit gates.
- 24 literal or explicitly expanded public landing/media references have no matching supplied asset in the project archives. Some are legacy references; this count is not a count of confirmed broken visible images. The list is included in the evidence. No unrelated images were renamed to hide missing assets. Recover the matching files from the original working project's `apps/client/web/public` directory before browser acceptance.
- Release runner exited 2 because installed Node 22.16.0 is below the project's required Node 22.22.2 within the 22.x line. Python pinned-environment validation, dependency installs, production builds, legacy Jest tests and live integration remain pending.
- The new test guard needs an actual disposable MongoDB replica set for live confirmation. Example PowerShell, from a clean extracted Client API copy without `.env` files: `$env:TABIBI_LOCAL_SUITE_TEST='1'; npm test`. Use a dedicated local replica set `rs0` (or set `TABIBI_TEST_REPLICA_SET`) and port 27017 (or `TABIBI_TEST_MONGO_PORT`); do not use an Atlas tunnel or an actual user database. No full live test was run here.

## Next subtask
10.2: fix the financial balance/source-of-truth inconsistencies, provider profile schema drift, transaction boundaries, and index checks. Maintain a cumulative working copy; retain cleanup candidates pending user approval.

## Archive integrity
Original files: 1466; modified original files: 5; deleted: 0; added files including audit docs: 26. Candidate ZIP: 1492 files; CRC validation passed. Detailed paths and SHA-256 checksums are in `change-manifest.json` in the evidence ZIP.
