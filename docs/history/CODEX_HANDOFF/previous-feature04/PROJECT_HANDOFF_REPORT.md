# Tabibi Go — Codex project handoff

**Decision: latest available Client source packaged; complete repository acceptance BLOCKED (Admin and Git history unavailable).** This is packaging only, not new implementation. Collection date: 2026-12-05 (Africa/Cairo).

## A. Identity and authoritative source

- Project: Tabibi Go. Repository supplied: https://github.com/khaled7helaly/Tabibi-Go
- Source directory: `/mnt/data/feature04/`.
- Latest archive: `tabibi-go-feature04-marketplace.zip`; SHA-256 `71916a1d63a88a3241b9a9084a279801f41e822268807ec4bcb23191a32637d6`.
- Independently compared all 803 files against that archive; zero missing, additional or byte-different files. Earlier snapshots contained 680 (session), 692 (discovery/follow), 701 (schedule), and 707 (Feature 04) application files, respectively. The latest copy is cumulative; older copies were not merged into it.
- Branch/commit/working-tree status: unknown; no Git metadata; remote DNS failed. See GIT_HANDOFF_REPORT.md.
- Structure preserved: `Tabibi-Go/api/`, `Tabibi-Go/web/`, prior root reports and evidence directories, plus new `CODEX_HANDOFF/` documentation. No root workspace or separate Admin source was supplied. Original repository folder hierarchy beyond these snapshots cannot be established.

## B. Architecture

| Application | Source | Stack / evidence |
|---|---|---|
| Client web | `web/` (540 files) | Next 16.4.6, React/React DOM 19.3.0, next-intl 4.16.2, TanStack Query 5.108.4 (lockfile versions); localized Patient/Provider/public/auth routes. |
| Client API | `api/` (167 files) | Express 5.3.0, Mongoose 9.11.4 (lockfile); `src/app.js` mounts V3 routes and retired V2 routes returning 410. |
| Admin web/API | unavailable | Referenced by Client docs only; no verified source or commands; remote retrieval blocked. |
| Shared packages/root scripts | unavailable as separate packages | Shared code is inside each supplied app. Original workspace and PowerShell scripts cannot be verified. |

Browser `/api/v1/*` is rewritten to Client `/api/*`; server uses absolute configured upstream (`web/next.config.mjs`, `src/lib/api/config.mjs`). MongoDB, R2, SMTP and Google OAuth are integrated in source. Client and Admin must remain separate servers with the intended shared database. Both package.json and package-lock.json files preserved; lockfile version 3. Node 22.16.0/npm 10.9.2 observed in this environment, not a verified minimum version.

## C. Feature implementation status

All feature statuses below distinguish source presence and historical tests from real runtime acceptance. No new application tests were executed in this packaging phase.

| Feature | Frontend | Backend | Database | Tests | Overall Status |
|---|---|---|---|---|---|
| Localization | Bundles, provider boundaries and scanner present | Existing enums | N/A | Historical static/regression pass | IMPLEMENTED — NOT VERIFIED |
| Theme | Custom bootstrap/provider/runtime present | N/A | N/A | Historical 9 initialization tests pass; browser blocked | IMPLEMENTED — NOT VERIFIED |
| Feature 00 infrastructure | Shared API/query/upload layer present | Existing Client contracts | No change | Historical 21 infrastructure tests pass; query runtime blocked | IMPLEMENTED — NOT VERIFIED |
| Authentication/account management | Existing login/register/OTP/reset routes | Existing auth routes | Existing user models | Live regression unavailable | IMPLEMENTED — NOT VERIFIED |
| 30-minute idle session | Coordinator + lifecycle present | Session enforcement/refresh present | RefreshToken idle field; actual DB unverified | Historical 30 isolated session tests pass | IMPLEMENTED — NOT VERIFIED |
| Feature 01 Patient Profile/KYC | Existing profile/verification files, dedicated enhancement not delivered | Existing endpoints | Existing profile/document models | No dedicated real test | NOT STARTED (dedicated enhancement) |
| Landing page integration | Existing LandingView; requested branch integration not delivered | Existing public API | N/A | Branch access not established | NOT STARTED (branch replacement) |
| Services/catalog/public providers | Enhanced listing/details/cards/profile | Catalog/public routes | Existing models | Historical discovery tests pass; live blocked | IMPLEMENTED — NOT VERIFIED |
| Follow/following | Following page, card controls and hooks | Follow routes/service | ProviderFollow unique index source; actual persistence unverified | Historical 17 new isolated tests pass | IMPLEMENTED — NOT VERIFIED |
| Feature 03 Provider Schedule | 30-day calendar/drawer and actions | Range filtering in marketplace/booking | Existing models | Historical 19 new tests pass | IMPLEMENTED — NOT VERIFIED |
| Feature 04 Marketplace | Marketplace/OfferForm/My Offers | Marketplace filtering and own application detail | Existing Request/Offer models | Historical 18 new tests pass; selected total 128 | IMPLEMENTED — NOT VERIFIED |
| Patient service request workflow | Existing requests route | Existing request routes | Existing models | Full workflow not verified | IN PROGRESS (existing partial functionality) |
| Patient offers/selection | Existing partial request/offer UI | Existing request offer endpoints | Existing models | End-to-end blocked | NOT STARTED (dedicated next enhancement) |
| Booking management | Existing booking/visit screens and schedule links | Existing booking state machine | Existing models | Real state transitions unverified | IN PROGRESS (existing integration) |
| Direct booking, offer withdrawal | Unsupported operations not simulated | 501 gaps/absent workflow | No new data | Not implemented | BLOCKED |
| Chat/notifications/reviews | Existing components/integrations | Existing APIs | Existing models | Live behavior not tested | IN PROGRESS |
| Provider onboarding/service approval | Existing setup/profile/docs/services routes | Existing approval/service access | Existing models | Prior missing functions/retired endpoint defects remain | IN PROGRESS |
| Admin | Source unavailable | Source unavailable | Shared DB referenced only | Not tested | BLOCKED |

## D. Known issues

- Actual dependency installation, lint/type checks, production build and browser E2E were blocked in previous phases; no successful runtime acceptance. Historical logs include ENOTCACHED, missing next/express/eslint, and browser access restrictions.
- Phase 1 audit identified 19 missing Provider methods and 9 query factories, retired service endpoint integration, and incomplete Patient actions. That audit is historical and its 171-row coverage matrix is not current coverage. Re-audit after Feature 04.
- Feature 04 report: withdrawal HTTP 501; modification/resubmission unsupported or unresolved; direct booking separate; request attachments not exposed; category/delivery filters and application search/service filters incomplete; notifications best-effort and not live-tested.
- Exact Pinterest cover failed download; branded CSS fallback retained. No actual screenshot or production readiness evidence.
- Session enhancement invalidates old records without idle deadline; deploy paired API/web and validate role sessions, refresh concurrency and cookies with test users.
- Follow index creation and concurrent database behavior not verified. Schedule date filters, Cairo boundaries and offer separation verified only in isolated tests. Real query performance unmeasured.

## E. Environment requirements

See ENVIRONMENT_HANDOFF.md and each `.env.example`. Preserve your existing environment files and use an explicitly isolated development database. No credentials or session storage states supplied.

## F. Run instructions (actual package scripts)

From extracted `Tabibi-Go` root, in separate terminals after safe configuration:

```bash
cd api
npm ci
npm run dev
# production API entry: npm start
```

API defaults to port 5000. Startup connects MongoDB and seeds professions; **do not start against production**.

```bash
cd web
npm ci
npm run dev
# Next defaults to port 3000
npm run build
npm start
```

Safe isolated tests as appropriate from `api/`: `npm run test:session`, `npm run test:follow`, `npm run test:schedule`, `npm run test:marketplace`. From `web/`: `npm run test:infrastructure`, `npm run test:localization`, `npm run test:theme`, `npm run test:session`, `npm run test:discovery`, `npm run test:schedule`, `npm run test:marketplace`, `npm run test:query-runtime`, `npm run lint`. Also `node --test tests/photo-url.test.mjs` from web. Read each integration test before executing; do not run generic backend `npm test` against an unverified DB. Live test scripts and browser Python scripts retained. No declared typecheck script or verified Admin commands. Admin instructions require actual Admin sources. No new dependencies or lockfile regeneration.

## G. Database

`api/src/config/database.js` connects via MONGO_URI, database name MONGO_DB_NAME or `tabibi_go`; comments identify Client :5000 and Admin :5001 sharing that database. 37 model files include User, PatientProfile, ProviderProfile, PatientVerification, ProviderDocument, UserDocument, RefreshToken, ServiceCatalog, ServiceAccess, PatientRequest, Offer, Booking, TimeProposal, Conversation, ChatMessage, Notification, Rating and ProviderFollow. Source includes `api/migrate_documents.js`, `api/src/updateApplicationIndexes.js`, `api/src/dev-data/seedProviderPhotos.js`, and `seedInitialProfessions()` at API startup. Inspect before any migration/seed; none executed for packaging. No DB dumps included.

## H. Current development state and Codex instructions

Latest Feature 04 supersedes Feature 03 source while retaining its schedule functionality. Continue from this cumulative snapshot, not by reapplying historical patches. First back up local work/environment and compare local Git history; restore missing Admin and root repository sources from the user's local checkout. Review the existing reports, actual routes and current source; do not treat historic test counts as real application acceptance. Install dependencies using lockfiles, run isolated tests and production build, and test actual authenticated Patient/Provider flows using dedicated development data. Next feature requires user approval; packaging does not authorize new changes.

Historical evidence: root milestone reports, web localization/Feature 00 reports, `feature04-evidence/`, `schedule-evidence/`, `evidence/`, and `CODEX_HANDOFF/previous-audit/`. Requirements text and historical patches are reference-only. All application source files are byte-identical to the selected snapshot except four sanitized values in the packaged API environment template. Large historical runtime log omitted; original retained. The original source tree was not modified.

## Archive validation

The external checksum file contains the actual final ZIP SHA-256. Internal SHA256SUMS.txt records payload hashes, not the self-referential final ZIP hash. The archive is verified by separate extraction and byte comparison. No application runtime, database, build, or installation was executed in this packaging phase. External verification report records final counts and SHA-256.
