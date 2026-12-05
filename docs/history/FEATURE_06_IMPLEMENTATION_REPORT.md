# Tabibi Go — Feature 06 implementation and acceptance report

**Status: IMPLEMENTED — NOT VERIFIED in the actual application.** This is the cumulative Client through Feature 05 plus the actual Admin API and Admin Web supplied separately, with Feature 06 corrections and initial Feature 07 integration. No production data, deployment or Git remote was touched.

## 1. Source and architecture audit

Baseline: `tabibi-go-feature05-registration.zip` (Client), `adminapi.zip`, `adminweb.zip` (Admin). Archives have no usable common Git baseline. The earlier assumption that Admin was unavailable is superseded by inspection of the supplied Admin sources. Preserve the independent Next.js Client (`web`), Express Client (`api`), Vite Admin (`adminweb`) and Express Admin (`adminapi`). Both APIs use shared MongoDB records; neither browser has direct database or storage credentials. Admin uses read-only R2 access; Client handles uploads. Do not merge the APIs or reuse Admin tokens in Client. The existing authentication, inactivity policy, bookings, financial business logic and prior marketplace/schedule UI were not rebuilt.

### Findings and corrections

| Existing capability / defect | Correction |
|---|---|
| Active V3 provider catalog, applications, document uploads and practical endpoints already mounted | Reused them; added missing frontend adapters and query-key factories, response-contract checks and connected routes. No new endpoint. |
| Provider Services depended on retired service publishing flow | Replaced obsolete editor/list with the actual published catalog and approved-service list; removed six retired, unreferenced UI files. |
| Catalog requirements and general documents could overlap | Service applications now use the selected service's `requirementsDetail.documents`, independent of general profile documents. |
| Service documents could be taken from previously uploaded general or other-scope records | Scope staging to authenticated user + catalog + unbound access; bind fresh uploads to the specific application, create separate versioned Admin review records. Generic multipart/direct upload routes cannot assign service scope. |
| Submission and document bridge could disagree | Apply, binding and creation of review rows use the existing MongoDB transaction mechanism. Recheck the current provider/catalog and rules. Existing unique provider/catalog index is retained. |
| Admin general review could pick service records | General-review queries now exclude service-scoped records and use active versions. |
| Missing or expired mandatory documents and optional documents were not consistently counted | Client and Admin document state calculation checks active version, expiry and applicable mandatory requirements. |
| Assessment configuration could assume practical exam even when not explicitly required | Both catalog helpers respect explicit `assessment.required`, otherwise an explicitly true legacy `requiresPracticalExam`; Admin model default for new unspecified entries is false. Existing configured values are not migrated. |
| Provider applications and exam hooks referenced missing API methods | Implemented existing API methods, application status/details, corrections, practical scheduling confirmation and rescheduling requests. |
| Marketplace eligibility could ignore catalog publication | Initial Feature 07 linkage uses live, approved service access and current provider approval; see separate Feature 07 report. |

## 2. Client experience

Available services: real Admin-published, profession-filtered catalog, backend search (`q`), category filter, paging (24 per page), real images with fallback, application/readiness badges, loading/empty/error/retry states. Approved tab uses the actual authorized service list, and links to existing Marketplace. Service details display actual category, localized name/description, pricing minimum where present, experience/qualifications/skills/certificates, rating constraints, configured documents, and practical checklist only when required. The existing locale, theme and design-system tokens are retained. Arabic and English messages use next-intl. Design follows card/tab/status and clear document action patterns; no reference-image content, prices, data or actions were invented. Visual QA of the new interface has not been performed. The latest attached design images could not be independently inspected as files in the working environment; no claim of matching them pixel-for-pixel.

Application workflow: server-calculated blockers, configured mandatory/optional document cards, file selection, expiry if required, effective size limit, upload progress, server-confirmed state, review/submit action, no fake success, application ID from server. Application history/detail, status, replacement for editable unapproved documents, rejection reason, information-response action, document retrieval and assessment views use existing application/assessment routes. General registration remains separate and has no practical exam. A rejected or revoked service can reapply under existing 30-day cooldown rules; failed assessment requires existing Admin retake process. A new attempt reuses the unique provider/catalog access row and preserves document versions; it is not a separate application collection. Different services use different access rows. Approved documents remain locked by existing rules, including expired approved documents until an approved correction workflow is defined. Do not simulate a renewal or approval action.

## 3. Exact active APIs

Client prefix `/api`. Provider Workspace router is mounted before legacy provider routes and uses `authenticate` and `authorizeRoles("provider")`. The existing response envelope is parsed and verified in `provider-api.js`.

| Method | Path (after /api) | Integration |
|---|---|---|
| GET | `/catalog/categories` | Category options |
| GET | `/provider/services/available?q=&categoryId=&page=&limit=` | Catalog list with current application/readiness |
| GET | `/provider/services/available/:catalogId` | Selected service + configured documents + blockers |
| POST | `/provider/services/:catalogId/documents/:requirementKey/upload` | Multipart `file`, optional/required `expiresAt` per rule; staged unbound document |
| POST | `/provider/service-applications` | JSON `catalogId`, optional `note`; atomic submit/bind |
| GET | `/provider/service-applications?status=open\|approved\|closed\|all` | Own application list |
| GET | `/provider/service-applications/:id` | Own application details, document status and assessment |
| POST | `/provider/service-applications/:id/documents/:requirementKey/replace` | Multipart replacement; route also has existing `/upload` alias |
| POST | `/provider/service-applications/:id/info-response` | Existing response to Admin request for information |
| GET | `/provider/practical-exams` | Own practical assessments |
| POST | `/provider/practical-exams/:id/confirm` | Confirm existing assessment schedule |
| POST | `/provider/practical-exams/:id/reschedule-request` | Request reschedule using existing contract |
| GET | `/provider/services/approved` | Generally approved provider's active/published approved services |
| GET | `/documents/:documentId/download` | Authenticated, owner-scoped document retrieval |

Retired `/api/services/*` and online-exam routes are not used. Application list supports lifecycle group filter; no server-side application search/pagination was invented. See `api/src/routes/providerWorkspace.routes.js`, `api/src/controllers/providerWorkspace.controller.js`, `api/src/services/serviceApplication.service.js`, `web/src/features/provider/api/provider-endpoints.js`, `provider-api.js`, `hooks/useServiceCatalog.js`.

## 4. Admin and database integration

Admin source actually inspected: `adminapi/src/routes/index.js`, `serviceApplicationRoutes.js`, `services/serviceApplicationService.js`, `providerApplicationService.js`, `verificationService.js`, `models/serviceCatalogModel.js`, `providerServiceAccessModel.js`, `providerDocumentModel.js`, `practicalExamModel.js`; Admin Web already has service catalog and application review/assessment pages. Admin UI source is included unchanged except sanitized environment template. Review remains in the existing Admin interface, with `protect` + `requirePermission('services')`. Its canonical prefix is `/api/v1/service-applications`, alias `/api/v1/service-accesses`.

Existing Admin operations include GET list/detail, GET `/:id/documents/:docId/download-url`, PATCH `/:id/documents/:docId/approve` or `/reject`, PATCH `/:id/start-review`, `/:id/requirements/approve`, `/:id/request-info`, `/:id/assessment`, POST `/:id/practical-exams`, PATCH existing schedule/result/reschedule routes, PATCH `/:id/approve`, `/reject`, and revoke/retake operations. Client never calls these staff endpoints directly. Client and Admin read the same service-access and document records. Admin sees the actual uploaded file reference and retains its existing signed-download mechanism. Admin status changes become visible via shared records and Client refetch; no new socket/realtime system or fake approval. Practical is part of a configured service application only. Admin controls final service access approval.

| Existing collection | Role |
|---|---|
| `providerprofiles`, `providerapplications`, `professions` | General verification, profession and registration approval |
| `servicecatalogs` | Admin catalog requirements/publication/assessment rules |
| `providerserviceaccesses` | Unique provider + catalog relationship; application and approval lifecycle |
| `User_Documents` | Owner-scoped uploaded document metadata, catalog/application binding and R2 reference |
| `providerdocuments` | Admin-visible, versioned, service-access-scoped review state |
| `practicalexams` | Existing service assessment schedule and results |
| `interviews` | Existing general registration interview; unaffected |

No new collection, index, API route or migration. One existing Admin schema default was changed (legacy practical flag default false); no new fields added. Existing index `{providerId:1,catalogId:1}` unique remains essential. Use a transaction-capable MongoDB deployment (replica set or supported cluster). Existing unbound or historical records were not migrated; test with representative legacy data before deployment. The source uses notification hooks after persisted changes, with existing best-effort delivery; actual notification receipt is not verified.

### Document security and state

A generic document type/key cannot satisfy a service requirement, even if identical to a general registration key. Only own staged service upload can be bound. Client checks authorization by authenticated user, current catalog and provider rules, current access state and ownership; generic scope injection is rejected. Admin reviews application-specific active records; previous versions preserved, optional documents do not block approval unless existing mandatory rule requires it. Upload metadata/content signature handling follows existing memory-upload middleware, configured formats/expiry and max effective size (5 MB global cap or smaller Admin limit). Bytes stored in R2; database transaction cannot itself roll back object storage, so failed writes attempt cleanup except ambiguous commits. Live cross-system storage behavior and concurrency need integration testing.

## 5. Tests executed

See `feature06-evidence/` for actual output. All counts are isolated Node tests (including regression, doubles and local transport tests), NOT authenticated application E2E.

| Command | Outcome |
|---|---|
| root: `node --test api/tests/*.test.cjs` | 80 passed, 0 failed; includes 9 new service tests, 3 Admin contract/helper tests, and marketplace/schedule regression including published-catalog gate |
| root: `node --test $(find web/tests -maxdepth 1 -name '*.test.mjs' ! -name 'feature00-query-runtime.test.mjs' \| sort)` | 95 passed, 0 failed; includes 7 new frontend contract tests |
| `cd api && npm run test:r2` | 14 passed, 0 failed (configuration/logic, not real R2) |
| `cd adminapi && npm run test:r2` | BLOCKED: missing dotenv |
| root: `node web/scripts/check-localization.cjs` | PASSED: 1,179 literal/conditional calls, 349 files; 124 dynamic sites inventoried |
| Static TypeScript parser and local import scan (four application src directories) | 896 files, 3,634 local references, zero parse errors/missing file targets. Not a compiler/build test. |
| Four `npm ci --offline` attempts | BLOCKED: ENOTCACHED; registry check also failed EAI_AGAIN |
| Client `npm run build`, `npm run lint`, `tsc --noEmit ...` | No successful build/lint/type check: missing Next/ESLint/type dependencies; JS check also emits inference diagnostics, needs review after install |
| Client `npm run test:query-runtime` | BLOCKED: missing @tanstack/react-query |
| Admin Web `npm run build`, `npm run lint`, `npm run test` | BLOCKED: missing Vite/Node types, ESLint, Vitest |
| Client/Admin API startup prerequisites | BLOCKED: missing Express; no server or live database started |

**189 selected tests passed** (80 + 95 + 14). Admin R2 suite could not load, and query runtime could not load. Admin Web dependencies also have engine compatibility warnings with the sandbox Node v22.16.0 (e.g. jsdom requires a later supported Node release). Preserve lockfiles and use compatible Node locally; do not blindly update dependencies. No actual browser, real MongoDB persistence, real R2 uploads or Admin approval roundtrip was demonstrated. No screenshots supplied as evidence.

## 6. Source integrity

Detailed exact per-app comparison: `feature06-evidence/file-inventory.json`. Client baseline is Feature05 ZIP, Admin baseline separate supplied ZIPs. All four primary package lockfiles byte-identical. Six retired frontend files removed, no new business collections. Changes to Client/Admin environment templates are packaging-only sanitization. No Git commit/push. Historical feature reports and evidence are retained as historical context, not current runtime acceptance.

## 7. Required local acceptance checks (not yet executed)

Use isolated development MongoDB and R2 bucket, non-production credentials and dedicated provider/patient/staff accounts. Do not run seed/migration scripts on shared production database. Confirm both APIs refer to the same development database and storage namespace, but keep independent auth/secrets/ports. Use original local environment files or recreate from sanitized examples. Install via each app's existing lockfile; Client/API defaults 3000/5000, Admin Web/API 5173/5001. Start `npm run dev` in each app separately. For Admin use existing Vite same-origin `/api/v1` proxy. Check environment/secret compatibility, including storage credentials and actual internal service configuration, locally.

1. Use an approved general provider, an unapproved provider and two different approved services with an overlapping general document key; confirm general docs alone do not unlock service apply. Unapproved account must not submit/upload service-specific docs.
2. Use Admin to configure a mandatory PDF, optional image and expiry requirement; verify Client service displays exact rules, rejects wrong file signature/type/size/expiry, uploads real files to development R2. Verify two services have independent documents.
3. Submit from Client; inspect actual `providerserviceaccesses` / `providerdocuments` / `User_Documents` records; confirm active version and binding. Concurrent duplicate submit should result in one relationship. Attempt access with another provider should fail.
4. Open same application in Admin, download actual file, review mandatory/optional docs, reject one, verify Client sees reason, replace and re-review. Request information and verify response. Verify general registration approval is unchanged. Confirm page refresh preserves state.
5. Configure one service with no practical requirement and one with practical. Approve the first without exam, schedule/confirm/reschedule/result and final approve the second through existing Admin actions. Failed assessment may only retake through Admin. Validate rejected/revoked cooldown and legacy rows.
6. Confirm approved live service appears in Client approved tab and Marketplace/Schedule eligibility; nonapproved, unpublished/revoked service cannot access new requests. Verify existing confirmed bookings remain visible; historical offers remain accessible. Test two Providers and multiple offers, no premature booking.
7. Exercise Arabic RTL/English LTR, mobile/desktop, keyboard and actual console/network; run both frontend builds, lint, Admin unit tests and isolated DB/R2 integration. Review remaining dynamic keys and performance. Do not mark feature accepted until these checks pass.

## 8. Acceptance matrix

| Area | Status |
|---|---|
| Catalog and service detail | IMPLEMENTED — NOT VERIFIED |
| Independent service documents and application | IMPLEMENTED — NOT VERIFIED |
| Admin review/assessment/access integration | IMPLEMENTED — NOT VERIFIED |
| Existing Provider Marketplace linkage | IMPLEMENTED — NOT VERIFIED |
| Selected isolated tests and static localization | VERIFIED — PASSED (scope stated above) |
| Live MongoDB/R2/Admin/UI, real ownership HTTP tests, production build | BLOCKED |
| Feature 07 | Started as authorized; existing marketplace reused and eligibility link strengthened, not a new full acceptance milestone |
| Further features | NOT STARTED |
