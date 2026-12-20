# Task 11.7 — Isolated build and live integration gate

**Partial: production build and full live integration are blocked.** Use a new clean acceptance copy, never the original working directory. Retain all existing files, lockfiles, actual `.env` files and the user-managed `apps/client/web/public` directory in the original. Copy the original Client Web public assets into the isolated copy for visual checks; do not overwrite, rename or replace asset paths. No actual patient records, credentials or production services may be used for acceptance tests.

1. Complete `DEPENDENCIES-11.6.md`: Node 22.22.2 or newer within 22.x, isolated Python 3.11, genuine npm lock resolution for `ioredis` and `bullmq`, dependency installs and audit. Keep all existing libraries. The release runner refuses real `.env` files and production mode.
2. In the clean test copy, run `node scripts/run-final-acceptance.cjs --plan` then `node scripts/run-final-acceptance.cjs --run`. The runner now supplies explicit loopback-only production build URLs. They are test values, **not deployable configuration**. The Next.js build also uses Google fonts; allow required build-time font access or review a separate approved local-font strategy without changing the website's design. Admin deployment requires a same-origin reverse proxy for `/api/v1`, and Client deployment requires the real public site and API upstream URLs. Do not deploy the synthetic builds.
3. If disposable MongoDB replica-set and Redis instances have been separately provisioned on loopback, enable the service gates in PowerShell:

```powershell
# Example isolated ports only. Do not point these at an existing project database or queue.
$env:TABIBI_TEST_MONGO_PORT = '27027'
$env:TABIBI_TEST_REDIS_PORT = '6389'
$env:TABIBI_TEST_REPLICA_SET = 'rs0'
node scripts/run-final-acceptance.cjs --run --local-services
```

   The existing tests own unique synthetic databases/queue namespaces and clean up their own temporary data. These tests must not target real infrastructure. The release runner now also invokes the previously omitted password reset/authentication concurrency test, with a synthetic JWT secret. A nonzero exit remains expected even if the automated subset passes: separate acceptance gates remain mandatory. No automatic cloud probing, seeding, migration or application startup is performed by this runner.
4. Separately configure an isolated full-stack environment, using the existing `.env.example` files and synthetic accounts. Start the two APIs, both frontends, AI HTTP service and both workers. Start only with isolated MongoDB and Redis, dedicated test R2 buckets and test mail delivery. Worker health ports are opt-in (`5102` and `5103`); default AI health URL is host port `8002` (container service uses `8000`). Enable Community and Verification AI intentionally using their documented flags. Verify that queue Redis uses `noeviction` and that Community staging is accessible to the relevant workers. Run `node scripts/verification/check-operational-health.cjs --web --community --verification-ai` from the project root. Use the documented URL overrides if ports differ. A reachable web page is not a browser workflow pass, and AI liveness is not face/OCR model readiness.
5. Follow `T15-T45-RELEASE-GATES.md` for actual cross-application, storage, camera/browser, privacy, concurrency and load checks. Do not exercise R2, MongoDB Atlas, SMTP, Google login, ClamAV or live jobs using production credentials. Test real AI model weights in the dedicated experimental model environment. Preserve the prior workflow acceptance matrix and record pass/fail/blocked for every unexecuted step. Do not declare production readiness based on static analysis or mocks.

## Current execution results

- npm ping: DNS error `EAI_AGAIN`; offline install in an empty isolated cache: 0/4, `ENOTCACHED`; Client API also retains its unresolved lockfile.
- Admin Web build: missing `vite/client` and Node types; Client Web build: `next` executable missing. Neither build passed. No API or worker started because required packages/services were not available. Default seven-service health probe returned all unavailable.
- Node 22.16.0 and Python 3.13.5 fail the required runtime gates; 3/8 Python direct pins match. Docker, mongod, redis-server and clamd executables were not found on PATH. No external service was contacted except npm registry ping attempt.
- Actual local AI HTTP synthetic integration passed 7/7 with face and OCR disabled; AI unit 30/30; browser safety guard 5/5 (not browser E2E); selected Node regression 184/184, including 3 new build environment tests and 14 operational health tests (which include an actual HTTP loopback with a fake dependency). All 4 changed/added JS files passed syntax checks. Repeated 17-test subset not additional to 184.
