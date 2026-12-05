# Tabibi Go — Feature 13 acceptance and consolidation

**Release decision: NOT READY — BLOCKING ISSUES REMAIN.**

**Delivery decision: consolidated source archive prepared.** This is a working candidate, not a verified production release. The previous cumulative source is preserved. The checks below distinguish source verification from execution of real workflows.

## 1. Baseline and architecture

The latest supplied cumulative archive is `tabibi-go-admin-localization-dashboard.zip` (1,590 files). Its integrity passed and the unpacked working copy matched all supplied archive entries. No repository `.git` metadata was available; branch, commit and uncommitted changes outside the archive cannot be verified. The original archive and original working tree were not edited. The copy is reorganized as:

| Original | Destination | Responsibilities |
|---|---|---|
| `api` | `apps/client/api` | Independent Client Express server, port 5000, `/api` |
| `web` | `apps/client/web` | Next.js public, Patient and Provider web, port 3000 |
| `adminapi` | `apps/admin/api` | Independent Admin Express server, port 5001, `/api/v1` |
| `adminweb` | `apps/admin/web` | Vite/React Admin portal, port 5173 |

The shared MongoDB and separate authentication boundaries are preserved. No extra server, database, shared package, dependency upgrades, data migrations or Git operation was performed. See `BASELINE.json`, `change-inventory.json`, and `../ARCHITECTURE.md`.

## 2. Feature completion matrix

`Source present` does not certify complete coverage. Prior reports and their isolated tests are not E2E evidence.

| Feature | Current source observation | Final live status |
|---|---|---|
| 00 Infrastructure | API clients, query/session infrastructure and locale/theme providers present; dependency-backed checks blocked | BLOCKED |
| 01 Auth | Client sessions and Admin independent MFA/staff auth present; 30-minute Client idle policy isolated tests included | BLOCKED |
| 02 Patient profile and identity | Existing pages and verification APIs present; complete dedicated enhancement and Admin journey not demonstrated | INCOMPLETE / BLOCKED |
| 03 Catalog/provider profiles | Catalog, profiles, following present; public discovery and real rating display not browser-verified | BLOCKED |
| 04 Patient requests | Existing request creation and tracking endpoints present; no full real journey verified | BLOCKED |
| 05 Provider registration/profile | Shared general registration, review and interview integration present | BLOCKED |
| 06 Provider service catalog/applications | Service-specific documents and assessment integration present | BLOCKED |
| 07 Marketplace/offers | Existing eligibility, submission and My Offers; withdrawal/direct workflow handlers return 501 | INCOMPLETE |
| 08 Patient offers/selection | Transactional selection and pending-payment handoff present | BLOCKED |
| 09 Booking management | Existing lifecycle, proposals, cancellation, schedule; Admin state/field compatibility repaired; exceptional Admin actions incomplete | INCOMPLETE |
| 10 Chat | Conversation/message models and authenticated HTTP long polling; actual two-user delivery and lifecycle not verified | BLOCKED |
| 11 Notifications | In-app centers/read counters present; full business event and localization coverage incomplete | INCOMPLETE |
| 12 Reviews/reports | Rating moderation and complaints workflow present; no live storage/Admin case verification; review flagging and assignment incomplete | INCOMPLETE |
| Financial simulation | Deterministic test cards, journal, pending/available settlement, pre-service refunds; Admin exceptional refunds and full financial UI incomplete | INCOMPLETE |
| 13 Acceptance | Consolidation and targeted compatibility repairs delivered; live gates unmet | INCOMPLETE |

## 3. Database and shared contracts

The static inventory (`source-audit.json`) includes 70 files under model directories (including model indexes/exports), declared model names, explicit `.index()` calls and literal `ref` declarations. This is an inventory, not a complete MongoDB schema-equivalence or persisted index audit. Actual index creation, duplicate and orphan detection, transaction availability, schema validation and R2 persistence require a real isolated environment.

Confirmed mismatch: Client API specified `dbName` while Admin API relied on the database in the URI. The old templates had a development URI ending in `tabibi_go_dev` but Client explicitly used `tabibi_go`. Admin now uses the same explicit `MONGO_DB_NAME` contract as Client, and both templates specify `tabibi_go_dev`. Default remains `tabibi_go`. **Existing custom-database deployments must explicitly configure the same intended name before starting either API.** No actual connection was attempted against unknown credentials. The original Owner/staff records and authentication schemas were not touched.

Confirmed mismatch: Client Booking supports `provider_on_the_way` and `arrived`, while Admin filters/enums and UI mappings omitted them. Admin now accepts and displays both, retains historical `rated`, and includes these states (plus `pending_payment`) in the dashboard breakdown; stale queue filtering now includes the two active travel/arrival states. Admin read schema now includes `cancellationReason`/`cancelledAt`; detail serialization prefers the current Client field and falls back to the legacy `cancelReason`. The UI also recognizes direct booking source and Admin cancellation actor. These are read-compatible changes; no migration was run.

## 4. API integration and workflows

The static route inventory contains **352 literal router registrations** (including mount registrations, aliases and historical/unmounted routes; not 352 unique active APIs). Four cross-app tests with relative paths targeting the previous `adminapi` sibling were updated; their original assertions were preserved. Three opt-in integration tests previously expected selection to immediately confirm the booking and/or settle legacy cash commission. They now test pending payment, decline/insufficient funds, confirmation after simulator success, and journal settlement as applicable. The updated integration tests were parsed and their opt-in guards were exercised; no real DB test ran. The old legacy cash rollback test scenario was replaced in that HTTP journey by simulated settlement and journal uniqueness assertions; legacy cash-specific coverage still needs a dedicated real test.

The expected cross-role sequence is Admin registration review → service access → eligible marketplace request → patient selection → pending payment → successful simulation → confirmed booking → chat/schedule → completion/settlement or cancellation/refund → review/report/notifications. **No full scenario across all three authenticated roles was executed.** Existing opt-in tests require loopback replica set or explicitly isolated fixtures. No mock production data was added. The known `providerWorkspace.controller.js` unsupported routes are not reported as working.

## 5. Localization

Current Client checker: 1,405 literal/conditional call references in 377 source files, 143 dynamic call sites; literal/parity check passed and 6/6 locale unit tests passed (also included in Client Web test total). Admin catalog check passed 5/5; four new booking/source/actor label entries were added. Current cross-contract test exercises both languages for newly mapped booking states. The previous Admin source localization inventory is retained under `../history/admin-localization-evidence/` and is historical. Neither full visible UI coverage nor dynamic message coverage, document direction, language preference, or interactive RTL/LTR can be certified. No browser screenshots were generated. No existing language switching was removed.

## 6. UI/UX and branding

Preserved existing layouts, the Admin Home redesign and original brand assets. `OverviewGrid.tsx` places AttentionCard near the top and no recent-bookings listing is mounted there. Operational Analytics now includes missing booking states. New source-contract tests compare Client and Admin logo/favicons byte-for-byte. This is not visual testing; contrast, responsiveness, actual favicon appearance and all dialogs remain unverified. No unrelated UI redesign performed.

## 7. SEO

The existing Client sitemap builds public service and provider paths with locale alternates from real APIs. Client private layouts already have `noindex,nofollow`; `robots.js` previously omitted patient routes, now blocks `/patient` and `/en/patient` (exact roots and children). Added Admin HTML `noindex,nofollow`. Robots rules are not authentication. Production domain, public metadata/structured data, sitemap response and indexability have not been tested because builds/API unavailable.

## 8. Security

Existing role/session/ownership checks and simulated payment validation were retained. Isolated backend tests cover authorization cases with test doubles; no live IDOR or penetration test was run. Actual secrets and real environment files are excluded. A targeted scan is not a full secret audit. No real payment processing was added.

**Open security blocker:** `apps/client/api/src/app.js` exposes the legacy local document directory at unauthenticated `/uploads` and `document.service.js`/`providerDocument.service.js` generate legacy static URLs. Admin R2 resolver accepts legacy URLs. This is a source-level private-file exposure risk if such legacy documents exist. Do not release with legacy private files publicly reachable. Resolve via a verified migration to private R2, or an authenticated/signed legacy file bridge covering both Client and Admin ownership, and test access by unrelated accounts. The legacy route was not blindly deleted because that could break existing document review and public asset compatibility. Client reflected CORS/trust-proxy settings also require review against real deployment origins. Existing `R2_KEEP_LOCAL_UPLOADS` should not be treated as a security assurance. Review logs, actual storage ACLs, token lifetime and permissions in deployment before acceptance.

## 9. Performance and stability

No meaningful runtime measurements were possible. Existing pagination, batching and split chunks are retained. The prior Client DB config forcibly set public DNS servers; removed that override so deployment DNS/network policy remains authoritative. Admin Vite now loads `.env` proxy target with `loadEnv`, and `strictPort: true` prevents silently choosing a different origin. Client dotenv path is resolved from `src/app.js`, rather than current directory. No performance improvement is claimed without measurements.

## 10. Organization and cleanup

Copied 1,331 baseline files (1,198 application files, 133 historical report/evidence files). Excluded 258 historical `.log` files and one inactive `package-lock.json.backup`; retained the active lockfile. The excluded paths are listed in `BASELINE.json`. No copied baseline file was removed. Preserved historical documentation and patches in `docs/history` for traceability; **do not apply them again**. 28 baseline files changed (exact list in `change-inventory.json`). Added root README, documentation, root env guide/ignore, ten PowerShell launch/stop scripts, contract check, and source audit. No dependencies removed or upgraded; no lockfile changes. All application code remains independent. Windows scripts use fixed intended ports or API env overrides, working directories, PID and start-time matching; PowerShell was unavailable here, so runtime verification is still required. No attempt to stop any external process was made.

## 11. Testing results (actual execution)

The recorded run used Node 22.16.0 and npm 10.9.2. Commands and exact errors are in `evidence/commands.json` and associated text transcripts. Current run counts below are not sums of historical tests.

| Check | Actual result |
|---|---|
| Client API all `*.test.*` | **152 passed, 0 failed** |
| Client Web all `*.test.mjs` | **112 passed, 1 failed** (dependency missing) |
| Client localization command | **6 passed, 0 failed** (included above) |
| Admin API R2 test | **0 passed, 1 failed at module load** (dotenv absent) |
| Admin catalog checks | **5 passed, 0 failed** (rerun after changes) |
| New cross-contract tests | **4 passed, 0 failed** |
| Client API real integration files | **0 passed, 7 skipped, 1 configuration guard exit 2**; updated three test files rerun, all 3 skipped |
| Admin Web Vitest | BLOCKED — `vitest: not found` |
| All four offline `npm ci` | BLOCKED — `ENOTCACHED` |
| All four bounded online `npm ci` | BLOCKED — timeout |
| Admin Web dependency engines | FAILED environment precondition — `EBADENGINE`, jsdom 31.0.1 requires newer Node 22 patch, undici also requires newer patch |
| Client/Admin app module load | BLOCKED — `Cannot find module 'express'` |
| Client Web build/dev | BLOCKED — `next: not found` |
| Admin Web build | BLOCKED — missing Vite/Node types (`TS2688`) |
| Admin Web dev | BLOCKED — `vite: not found` |
| Client/Admin type checks | BLOCKED — TS2688 missing dependency definitions |
| Client/Admin lint | BLOCKED — `eslint: not found` |
| Static source audit | **1,004 JS/TS source/test files, 4,095 local import references, zero parse errors or missing targets; four manifest/lock root dependency sets match** |
| Real DB / R2, browser E2E, PowerShell, deployment | NOT TESTED / BLOCKED |

The missing-dependency failures are not green tests. Client Web query-runtime import failed with `ERR_MODULE_NOT_FOUND`; Admin R2 failed loading `dotenv`. No production startup or seed was attempted. The available isolated suites ran before the final source-only adjustment to three opt-in integration tests and the UI icon fallback; the final contract and static checks were rerun thereafter. Test doubles are not evidence of real MongoDB transactions. Current source audit resolves only literal local imports (including Vite query suffixes), not all computed imports or named exports. Complete runtime authorization, error handling, charts, localized texts and performance remain unverified.

## 12. Remaining issues and required next actions

| Priority | Area and evidence | Release block / next action |
|---|---|---|
| P0 | Node 22.16.0 below dependency requirement; incomplete registry/cache installs | Use Node 22.22.2+ within Node 22; `npm ci` in all four apps; repeat all builds/lint/tests |
| P0 | No isolated MongoDB replica set / development credentials | Configure shared isolated cluster; verify indexes, transaction support, all cross-role persistence, duplicate and orphan checks |
| P0 | Legacy static document URLs (`api/src/app.js`, local document utilities) | Protect or migrate legacy private files, verify both Client/Admin retrieval and deny anonymous access |
| P0 | No real authenticated Patient/Provider/Admin role E2E, private R2 or browser tests | Run all acceptance journeys with dedicated accounts, including Owner/Super Admin role checks without modifying actual Owner |
| P1 | `providerWorkspace.controller.js`: withdrawal and four direct request handlers explicitly return 501 | Implement only confirmed business rules and connect correct pages; verify offer history/ownership |
| P1 | `admin/api/src/routes/simulationFinanceRoutes.js` only reads simulator journal; exceptional and partial refunds incomplete | Authorized audited exceptional cancellation/refund workflow; test amount/reversal consistency |
| P1 | Legacy cash/direct paths and new payment policy coexist | Decide/verify migration and remove any payment bypass without changing historic records |
| P1 | Patient dedicated profile/landing work and Feature 09 full workflow not independently accepted | Test and complete actual missing actions |
| P1 | Notification events and dynamic localization incomplete | Cover remaining events with deduplication and safe routes; inspect both language views and interactions |
| P1 | Review flagging, complaint staff assignment and full Admin finance details incomplete | Finish approved requirements and verify permissions |
| P1 | Admin config now selects explicit DB name | Set `MONGO_DB_NAME` deliberately for existing deployments, verify both connect to same intended cluster/name |
| P2 | Theme hydration, responsive visuals, SEO, bundles and load performance not measured | Execute browser and deployment checks after environment setup |
| P2 | Legacy/historical docs may have stale commands; root scripts not executable here | Use current root guide, test Windows launchers, preserve migrations and historical reports |

## 13. Final acceptance gates and release readiness

| Gate | Decision |
|---|---|
| A Architecture | PARTIAL — four-app structure/source preserved; runtime blocked |
| B Database | BLOCKED — no actual persistence/index check |
| C Frontend | BLOCKED — browser/build unavailable |
| D Localization | PARTIAL — literal checks passed; 100% visible UI not verified |
| E Integrations | BLOCKED / known incomplete workflows |
| F SEO | PARTIAL — source directives corrected; live sitemap unverified |
| G Security | NOT PASSED — known legacy access risk and live authorization not tested |
| H Code quality | PARTIAL — consolidation/source checks passed, full cleanup/unused-dependency proof not performed |
| I Testing/stability | NOT PASSED — dependency and integration blockers |

**Final release status: NOT READY — BLOCKING ISSUES REMAIN.** The portable project archive can be used for development and further verification. It cannot be represented as fully integrated, stable, 100% localized, or production ready. The next step is a controlled environment setup and independent acceptance run, not new features.
