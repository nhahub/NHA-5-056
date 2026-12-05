# Tabibi Go — Feature 05: Provider Registration & Profile

**Release decision: IMPLEMENTED — NOT VERIFIED.** Selected isolated tests passed; live Client/Admin, MongoDB, R2, browser and production build acceptance are blocked. Feature 06 is not started.

## 1. Existing architecture and audit

Baseline: `/mnt/data/tabibi-go-feature04-marketplace.zip` (803 files; no Git history). Work was performed on `/mnt/data/feature05` rather than the original archives. The source identifies Next.js 16.4.6, React 19.3.0, next-intl, TanStack Query, Express 5 and Mongoose 9. Both applications retain their original package-lock files. The separate Admin application was absent; `git ls-remote` failed DNS resolution. The shared collection names and integration routes were inspected in the Client source. The older `api/ADMIN_INTEGRATION.md` describes separate databases, contrary to the current `api/src/config/database.js` and V3 shared model comments; the new integration report describes this conflict and the actual available Client contract.

The original Provider setup already contained five steps (profile, service area, availability, general documents, submit), profile overview, photo upload and application status. Existing routes `/provider/profile`, `/provider/setup`, `/provider/setup/[step]`, `/provider/documents` are retained. The original backend provided profile creation/update, professions, general document uploads/downloads, registration submission, application status, V3 verification, interview confirmation/reschedule and legacy service-to-service Admin review. No duplicate page, API endpoint, model or collection was added.

Confirmed source defects: general onboarding UI included service-specific requirements; document adapter omitted per-type limits, expiry and version metadata; document status could disagree with shared Admin decision; legacy approval required a skills stage; legacy internal download attempted a local disk path for R2 documents; two submission paths validated differently; shared document synchronization could fail before review; interview information was not connected to the setup overview. The Provider dashboard queried retired `/services/my-services` for the approved count, while the actual V3 verification response already contains service counts. Internal Admin authentication also accepted fixed default secrets if config was absent.

## 2. Implementation by operation

| Operation | Active existing API | Implementation |
|---|---|---|
| Load own profile | GET `/api/profiles/me` | Preserve email, phone, bilingual profession and professional fields; no other provider ID supplied |
| Provider types | GET `/api/profiles/professions` | Use actual Admin-defined active and registration-visible types, including bilingual labels |
| Save profile | POST `/api/profiles/provider`; PUT `/api/profiles/me` | Reuse existing service for name, type, bio, education, experience, certifications, service area and availability |
| Photo | POST `/api/profiles/me/photo` | Existing multipart `photo` upload remains in use; existing restrictions preserved |
| General requirements | GET `/api/documents/requirements` | Filter `scope=service` in general UI and general verification; maintain Admin-defined file rules |
| Upload/replace | POST `/api/documents/upload` | Multipart `file`, `documentType`, optional `expiresAt`, `replaceDocumentId`; R2 storage; progress and error feedback |
| Direct/proxy upload compatibility | POST `/api/documents/upload-url`, `/complete-upload`, `/proxy-upload` | General format/size/expiry checks and no unscoped service-only documents |
| Read own upload | GET `/api/documents/:documentId/download` | Existing ownership check, authenticated same-origin download; no direct private key exposed in registration UI |
| Delete upload | DELETE `/api/documents/:documentId` | Respect review status; bridged/approved files cannot be silently deleted; replacement keeps version history |
| Registration | POST `/api/provider-applications/submit` | Validate license and expiry; missing/invalid general documents block; same application reused after rejection; bridge before status submission; compare-and-set status |
| Legacy submit | POST `/api/provider/application/submit` | Calls the same registration service; existing route and envelope retained |
| Status | GET `/api/provider-applications/status` | Application status, rejection reason, pending review; periodic refresh |
| Verification | GET `/api/provider/verification` | General docs, profile, actual interview policy and states; approved service count for dashboard only |
| Confirm interview | POST `/api/provider/interviews/:id/confirm` | Existing authenticated provider ownership check and scheduled state; no outcome write |
| Request reschedule | POST `/api/provider/interviews/:id/reschedule-request` | Existing rule and provider-owned interview; reason 5–500 chars, optional preferred times <=300 |

### Profile and registration UX

Existing `ProfileForm`, `ProfileSummary` and `ProfileView` now retain certificates and contact readout, Arabic/English profession labels and a direct registration overview link. `CertificationFields.jsx` adds editable certificate name/issuer entries using the existing `ProviderProfile.certifications` schema. Existing `EducationFields`, `PhotoPicker`, service-area and schedule steps remain. No new postal address or phone/email change operation was invented: `User.phone` and `email` are account identity fields; source does not expose a verified contact-change workflow in this feature. The profile displays actual contact values and existing governorate/city coverage, not fabricated postal address data. Dedicated contact and home-address management remain a contract gap.

`DocumentsPanel`, `DocumentRow` and `UploadButtons` now show only general requirements; actual per-type formats, size, expiry, versioned uploads, individual review status and rejection reason. The browser file picker validates before upload, but backend content signatures, size and ownership remain authoritative. No success state is shown before upload success. Replacements remain subject to backend policy. `registration-documents.mjs` centralizes preflight and expiry checks; general readiness cannot treat an expired document as valid. Approved file replacement is currently blocked by existing approval rules; renewal of expired approved documents requires Admin policy confirmation.

`SetupOverview`, `ApplicationStatusCard`, `SubmitStep` and `AssessmentsCard` now present registration state, general document approval counts, review stages and Admin-owned general interview data. Interviews display available scheduling details, result, instructions and reschedule response. Practical exams are excluded from registration presentation. `providerApi`, `providerKeys`, hooks and adapters connect these existing endpoints. Queries refetch periodically (60s) and after mutations. The UI's pre-existing profile completion meter still includes local completion of profile/coverage/schedule; it is not an Admin approval percentage. The backend currently requires name, profession, valid license fields and configured mandatory general documents, not every frontend checklist step. This stricter existing UI gate remains documented rather than silently changing business rules.

### Backend submission and shared review

`providerApplication.service.js` validates the existing profile and license, accepts pending-review mandatory documents, blocks missing/rejected/expired requirements and synchronizes only general documents before publishing submitted status. Existing unique application-per-provider index is preserved; conditional status update prevents repeated submission. Bridge errors leave the application in draft/rejected rather than falsely submitted. The legacy controller uses this same service. Post-transition verification/audit writes remain separate DB operations: atomic all-or-nothing review/audit persistence was not proven; needs integration testing.

`document.service.js`, `documentRules.service.js`, `documentUpload.service.js` and `providerDocument.service.js` preserve general document scope and configured expiry/format/size constraints, expose shared Admin review decisions, prevent deletion/replacement of approved shared files, and scope explicit general replacement to owner/type/active version. The bridge uses source document ID as shared ID, writes review status only on insertion, preserves Admin decisions on subsequent sync and marks a superseded shared version inactive. No database schema change. Existing R2 storage implementation retained. Concurrent version replacement and cross-service upload authorization outside general onboarding require separate Feature 06 review; no claim of proven race safety.

`verification.service.js` derives general document approval and interview stages from actual shared records. `internalReview.service.js` and `internalReview.controller.js` align the existing legacy Client-side internal review route with the shared V3 registration model: general document detail/status, shared review write, authorized R2 download redirect, no mandatory skills/practical stage; require actual approved mandatory documents and required passed general interview. Existing non-registration internal review endpoints preserved. `internalAuth.middleware.js` removes fixed fallback secrets, keeps configured HMAC format, nonce and reviewer identity, and requires explicit `true` for production key override. This affects existing internal service consumers: configure secrets on both servers before use.

## 3. Database and Admin integration

See `FEATURE_05_ADMIN_INTEGRATION.md` for exact collection names, ownership, status enums, active routes, HMAC contract, old-document conflict, required deployment configuration and real acceptance checklist. Existing schemas unchanged. The Client writes `providerprofiles`, `providerapplications`, `User_Documents`, `providerdocuments` and existing audit/verification records; the independent Admin is expected to write review/decision/interview data per shared contracts. Provider cannot set Admin-owned status or interview result via new UI. No new service application or practical exam workflow created. No actual Admin application files available or changed. No live data accessed or changed in this environment.

## 4. File changes

See `feature05-evidence/file-inventory.json` for exact relative paths (41 modified, 5 added application/test files relative to Feature 04; no removals; both lockfiles unchanged). New source: `CertificationFields.jsx` and `registration-documents.mjs`. New tests: backend `provider-registration.test.cjs`, `provider-registration-live.integration.cjs`, frontend `provider-registration.test.mjs`. Existing Provider API/hook files, forms, status components, messages and registration services/controllers were updated. Historical reports retained. Archive includes sanitized env template from previous handoff; source patch contains only code/test changes, not environment value differences. No dependency version changed, no GitHub push.

## 5. Executed tests and results

| Check | Exact command / result |
|---|---|
| Backend registration | `cd api && npm run test:registration` — 15 passed, 0 failed (`backend-registration.log`) |
| Frontend registration | `cd web && npm run test:registration` — 6 passed, 0 failed (`frontend-registration.log`) |
| Selected backend regression | `node --test tests/follow.test.cjs tests/marketplace-feature04.test.cjs tests/provider-schedule.test.cjs tests/session-policy.test.cjs tests/provider-registration.test.cjs` — 57 passed (includes 15 new) |
| Selected frontend regression | `node --test tests/discovery.test.mjs tests/feature00-infrastructure.test.mjs tests/localization.test.mjs tests/marketplace-feature04.test.mjs tests/photo-url.test.mjs tests/provider-registration.test.mjs tests/provider-schedule.test.mjs tests/session-coordinator.test.mjs tests/theme-runtime.test.mjs` — 88 passed (includes 6 new) |
| Total selected tests | **145 passed, 0 failed**; not all repository tests; no duplicate counting |
| Localization | `npm run test:localization` — 6 passed, 1,232 static/conditional translation calls checked across 354 files, 116 dynamic call sites inventoried; actual rendered Arabic/English blocked |
| Syntax/imports | Global TypeScript parser — 529 source/test files, 1,979 local references, zero syntax/unresolved local targets; not full type checking |
| Live integration | `cd api && node --test tests/provider-registration-live.integration.cjs` — one skipped, no `TEST_MONGO_URI`; no runtime success claim |
| Query runtime | `npm run test:query-runtime` — failed to load TanStack Query dependency, blocked |
| Installation (both apps) | `npm ci --offline --ignore-scripts` — ENOTCACHED; online install attempts timed out/interrupted, no usable dependencies |
| API prerequisites | `node -e "require('express')"` — Cannot find module 'express'; real API startup blocked |
| Lint | `npm run lint` — `eslint: not found` |
| Typecheck | `tsc --noEmit` — TS2688 missing estree/json-schema/json5 type definitions |
| Production build | `npm run build` — `next: not found` |
| Development server | `npm run dev` — `next: not found` |
| Browser E2E and responsive review | BLOCKED by missing runnable frontend/API and dedicated accounts |
| Admin source | `git ls-remote https://github.com/khaled7helaly/Tabibi-Go HEAD` — DNS failure |

Logs under `feature05-evidence/`. Isolated tests use model doubles and real helper execution; no mock result was used as proof of live persistence. New tests specifically cover readiness, missing/rejected/expired docs, reused rejected application, bridge failures, duplicate transitions, Admin shared document decision, scope isolation, file validation, actual interview prerequisite logic, default credential rejection, HMAC replay, bilingual statuses, exclusion of practical exams. The real local test can exercise mounted Client routes and shared MongoDB contract with explicit local replica set, and optional dedicated R2 bucket. It uses a synthetic interview fixture, **not** actual Admin scheduling UI. No production accounts/data or credentials were used. No fake screenshots.

## 6. Remaining blockers and decisions

- Actual Admin frontend/backend must be supplied or available locally. Confirm V3 collection shapes and which Admin workflow is active (direct shared records vs legacy internal HTTP). Resolve legacy documentation conflict; independent Admin review approval rules not verified.
- Live MongoDB/R2, real Admin document review/rejection/resubmission, interview schedule/outcome, final approval/rejection, cross-account HTTP security, concurrent operations and database index behavior remain unverified.
- Existing approved core credential edits can revoke `providerprofiles.isApproved` without reopening an already approved application; requires Admin business decision and actual source verification. No invented status or separate application system added. General registration approval/resubmission must be tested against actual Admin implementation.
- Existing legacy local uploads static route/security, service-scoped direct-upload ownership, multi-process nonce replay cache, application/audit transactional consistency and credential renewal policy need further review. These are not marked solved.
- Contact identity modification and detailed residential address have no established safe registration contract in available source. Do not change email/phone verification or introduce fields without agreement.
- Feature 06 missing API methods, legacy service management pages, service-specific documents/practical exam workflows are not implemented here. Existing auth, session lifetime, marketplace, schedule, financial, booking and follow business logic preserved; shared provider dashboard count query was corrected as part of registration gating. Existing regression tests passed, but actual runtime regressions unverified.
- No full lint/typecheck/build, no actual Arabic/English responsive browser rendering or screenshots, no independent Admin test. Production readiness pending.

## 7. Acceptance matrix

| Area | State |
|---|---|
| Profile, certificate editing, existing photo, general registration form | IMPLEMENTED — NOT VERIFIED |
| General requirements/validation/version UI | IMPLEMENTED — NOT VERIFIED |
| Shared application and document bridge | IMPLEMENTED — NOT VERIFIED |
| General interview integration, no practical exam in registration UI | IMPLEMENTED — NOT VERIFIED |
| Internal Admin review compatibility | IMPLEMENTED — NOT VERIFIED |
| Selected isolated tests | VERIFIED — PASSED (145) |
| Source syntax, local imports, static locale keys | VERIFIED — PASSED |
| Real Client/Admin, database, R2, production build and browser | BLOCKED |
| Feature 06 | NOT STARTED |

Run with the existing environment files kept locally: `npm ci` in both `api` and `web`; `npm run test:registration` in each; `npm run test:marketplace`, `npm run test:schedule`, `npm run test:session` as applicable; frontend `npm run test:localization`, `npm run test:query-runtime`, `npm run lint`, `npm run build`; run actual API and frontend with `npm run dev`. Do not start API against an unknown/production database because startup has seed logic. See the Admin integration checklist for staging validation. **Stop after Feature 05.**
