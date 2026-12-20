# Development and verification

The short version is in the [root README](../README.md#11-getting-started). This page adds the details and the pitfalls.

## 1. Requirements

- Node.js **22.22.2 or newer in the 22.x line** (the package set needs it; `EBADENGINE` means upgrade the Node 22 patch, not the dependencies).
- Docker Desktop for the AI service; Python 3.11 only to run it outside Docker.
- A transaction-capable MongoDB (Atlas or a replica set).
- Optional: Redis (Community, verification queue, replay protection), Cloudflare R2, SMTP, Google OAuth, an AI provider key for Jo.

## 2. Install

Each app keeps its own lockfile. Use `npm ci` in `apps/client/api`, `apps/admin/api`, `apps/client/web` and `apps/admin/web`. Don't delete lockfiles or swap versions to silence errors; `ENOTCACHED` means the registry wasn't reachable.

## 3. Configure

Copy each app's `.env.example` (`.env.local` for Client Web) and fill it privately. Both APIs need the **same** `MONGO_URI` and `MONGO_DB_NAME`. The Client API and the AI container must share `VERIFICATION_AI_SECRET`; Jo needs `ASSISTANT_ENABLED=true`, `AI_PROVIDER` and the matching key. Keep `PAYMENT_SIMULATION_ENABLED` off except in isolated development.

## 4. AI service

Build the image with the models once, then create the container, following [AI setup and photo checks](verification/AI-Setup-and-Photo-Checks.md). Check it with `npm run verification:doctor` in `apps/client/api`. The container needs no internet at runtime.

## 5. Run

`powershell -ExecutionPolicy Bypass -File scripts\start-dev.ps1` starts the AI container and the four apps. Or run `npm run dev` in each app (ports 5000, 5001, 3000, 5173). Optional workers in `apps/client/api`: `npm run community:worker`, `npm run verification:worker`.

The launcher does not reset users or seed data, but Client API startup can create indexes and seed professions. Admin seed and owner scripts (`npm run seed`, `seed:*`, `reset-owner-mfa`, `reset-owner-password`) are for isolated databases only.

## 6. Verify

1. `Invoke-RestMethod http://localhost:5000/` and `http://localhost:5001/api/v1/health`.
2. Open Admin from an origin listed in `CORS_ORIGINS` (`localhost`, not `127.0.0.1`).
3. Run unit tests per app, then builds and lint, then role-based end-to-end runs with dedicated synthetic accounts and private R2 development storage.
4. `node scripts/run-final-acceptance.cjs` and `node scripts/validate-community.cjs` from the root.

`next: not found`, `vitest: not found`, a missing Express module or TS2688 are **not** successful builds. See the [acceptance runbook](verification/T14H-Acceptance-Runbook.md) and [release gates](acceptance/T15-T45-RELEASE-GATES.md).

## Rules

- No real money, no real patient data, no production secrets in the repository.
- Never remove a test guard to make a suite pass.
- Don't start against a database whose identity you haven't checked.
