# Tabibi Go

Healthcare marketplace linking patients, providers and authorized Admin staff. This is the consolidated **Feature 13 working candidate**, not a release-certified build. Read [Acceptance report](docs/acceptance/FINAL_ACCEPTANCE_REPORT.md) before deploying or migrating an existing checkout. The four applications retain their independent lockfiles, authentication and servers.

## Structure and local endpoints

| Application | Directory | Local URL | Responsibilities |
|---|---|---|---|
| Client API | `apps/client/api` | `http://localhost:5000/api` | Patient/provider auth, profiles, requests, bookings, payments, chat |
| Client Web | `apps/client/web` | `http://localhost:3000` | Public website, patient and provider portals (Next.js) |
| Admin API | `apps/admin/api` | `http://localhost:5001/api/v1` | Staff authentication, review and approvals, finance, platform management |
| Admin Web | `apps/admin/web` | `http://localhost:5173` | Staff console (Vite/React) |

`docs/history/` is previous implementation documentation only: do not apply historical patches to this already cumulative source. `docs/acceptance/` contains the current baseline, source inventory, command evidence and blockers. `scripts/` contains launchers and source checks. No extra shared package or server has been invented.

## Development setup (Windows PowerShell)

Use **Node.js 22.22.2 or later in the 22.x line** (Admin API declares 22.x and the Admin Web lockfile includes jsdom requiring at least 22.22.2 on that line), npm supplied with Node, and a transaction-capable MongoDB development replica set or isolated Atlas environment. This archive was checked on Node 22.16.0, which is insufficient for some locked Admin Web dependencies. Do not upgrade packages to conceal this mismatch. Install PowerShell on Windows; browser tests may need Python and Playwright as described in the individual test scripts.

From the extracted project root, install each application separately:

```powershell
foreach ($dir in @('apps/client/api','apps/admin/api','apps/client/web','apps/admin/web')) {
  Push-Location $dir
  try { npm ci; if ($LASTEXITCODE -ne 0) { throw "npm ci failed: $dir" } } finally { Pop-Location }
}
```

Create per-app environment files, without overwriting existing values:

| Template | Destination |
|---|---|
| `apps/client/api/.env.example` | `apps/client/api/.env` |
| `apps/admin/api/.env.example` | `apps/admin/api/.env` |
| `apps/client/web/.env.example` | `apps/client/web/.env.local` |
| `apps/admin/web/.env.example` | `apps/admin/web/.env` |

Both APIs now use the explicit `MONGO_DB_NAME` setting (default `tabibi_go`). **Set the same intended database name and same cluster in both API env files.** The templates use `tabibi_go_dev` as a safe example; the loopback URI is only an example and requires a configured replica set. Do not inadvertently connect development to the production database. On existing Admin installations which previously derived the database name from the URI, set `MONGO_DB_NAME` explicitly before running. Do not use the seed/reset scripts against existing accounts. The root `.env.example` is explanatory and is not loaded by the apps.

Fill the existing JWT, MFA, internal service HMAC, storage, and OTP settings privately. Admin JWT and Client JWT are independent. Keep the same HMAC shared secret on both backends where required by existing integrations. Use a private R2 bucket with separate Client read/write and Admin read-only credentials. Existing OTP email delivery is not the in-app Notifications feature; no new external notifications were introduced. See [database guide](docs/DATABASE_ARCHITECTURE.md) and [development guide](docs/DEVELOPMENT_SETUP.md).

## Run / stop

After configuration and installation:

```powershell
.\scripts\start-both.ps1
# or .\scripts\start-client.ps1 / .\scripts\start-admin.ps1
# or .\scripts\start-backends.ps1
.\scripts\stop-all.ps1
```

The launchers refuse occupied ports and record only processes they create. They are Windows-specific and were not runtime-tested in this Linux environment. Start any one application manually by opening a terminal in its directory and running `npm run dev`. Four terminals are independent. For custom API ports, update the corresponding Web proxy URL and Client public origin / Admin allowed origins. Do not use the same global `PORT` for both backends. The launcher sets the Client Web port explicitly to 3000; Admin Vite uses 5173 with strict port binding. Inspect the terminal and check API health after startup; a launched process does not imply a successful DB connection. Client API startup creates required indexes and can seed an empty professions collection: use the approved database only.

## Tests and builds

From `apps/client/api`: `node --test tests/*.test.cjs tests/r2.config.test.js` or existing `npm run test:payment`, `npm run test:session`, `npm run test:chat`, etc. From `apps/client/web`: `node --test tests/*.test.mjs`, `npm run test:localization`, `npm run lint`, `npm run build`. From `apps/admin/api`: `npm run test:r2`. From `apps/admin/web`: `npm test`, `npm run lint`, `npm run build`, and `node --experimental-strip-types --test tests/admin-localization-catalog.check.mjs`. PowerShell users can use the listed individual npm scripts if glob expansion is not supported by their Node version.

From the root:

```powershell
node --experimental-strip-types --test scripts/verify-contracts.mjs
node scripts/source-audit.cjs
```

Integration tests under Client API `tests/*.integration.cjs` require explicitly isolated fixtures; read each file first. Some create/drop their own random **loopback-only** test database; others use dedicated test tokens and require an explicit isolated-environment flag. Do not use live Patient, Provider or Owner accounts. Example for the guarded local test (only after configuring a local replica set):

```powershell
$env:TEST_MONGO_URI='mongodb://127.0.0.1:27017/?replicaSet=rs0'
node --test tests/booking-local.integration.cjs
```

Run that from Client API. Payment simulation is off by default; set `PAYMENT_SIMULATION_ENABLED=true` only in isolated development. Test cards are in `docs/history/PAYMENT_SIMULATOR_TEST_CARDS.md`. No real money or payment processor.

Production candidates: build both frontend apps independently (`npm run build` in each), run the APIs using `npm start` after environment configuration, use same-origin reverse proxies for both Web applications and preserve TLS/cookie controls. The Client Web `npm start` runs Next production; Admin Web build output is served by the deployment's static host (Vite preview is a local preview only). Do not publish this candidate until all release blockers in the acceptance report are cleared.
