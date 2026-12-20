# Tabibi Go — Feature 04: Provider Marketplace & Request Response

**Source implementation delivered; production and live workflow acceptance BLOCKED.**

## 1. Executive Summary

This delivery continues `tabibi-go-provider-schedule.zip`, the previous supplied snapshot, not the initial web/API archives. It enhances the existing Provider Marketplace with eligible request discovery, real request details, offer review/submission, historical own-application detail, and schedule synchronization. The reference images informed card hierarchy, status labels, compact appointment selection, and review layout; their colors, patient examples, and assignment actions were not copied. Existing theme tokens and components remain the design source. No mock API is used by the application. Tests with doubles are explicitly distinguished from live tests. The next Patient Offers & Selection, Booking Management and Direct Booking features have not been started.

## 2. Existing Marketplace Architecture

`web/` is Next 16.4.6 / React 19.3.0, next-intl and TanStack Query. `api/` is CommonJS Express 5 and Mongoose 9.11.4 (package declarations; installed runtime unavailable). Browser requests go through the existing `/api/v1` rewrite to Client API `/api`. Shared transport, cookie-based session, role layout, query client and 30-minute session architecture remain unchanged. The protected route `web/src/app/[locale]/(provider)/provider/requests/page.js` already exists; `/provider/requests` (Arabic default) and `/en/provider/requests` (English). The existing service-approval `/provider/applications` is not repurposed. No Git metadata supplied; no commit/push. Original source is identified by archive SHA256 in `feature04-evidence/file-inventory.json`.

## 3. Actual Backend Route Inventory

Inspected `api/src/app.js`, `routes/marketplace.routes.js`, `routes/provider.routes.js`, `routes/request.routes.js`, `controllers/marketplace.controller.js`, `controllers/providerWorkspace.controller.js`, the mounted handlers and `services/marketplace.service.js`.

| Method/path (Client API) | Handler/usage | Contract |
|---|---|---|
| GET `/api/marketplace/requests` | getAvailableRequests | Provider, 200, data.requests + pagination |
| GET `/api/marketplace/requests/:id` | getRequestDetail / getRequestDetailForProvider | Provider, eligible open public request, 200, data.request/service/alreadyApplied/existingOffer |
| POST `/api/marketplace/requests/:id/apply` | applyToRequest | Provider, JSON price/availableAt/durationMinutes/message, 201, data.offer + data.request |
| GET `/api/marketplace/applications` | getMyApplications | Provider own offers, 200, data.applications + pagination |
| GET `/api/marketplace/applications/:id` | getMyApplication (new) | Provider own public-request offer, 200, data application; invalid/not-owned ID 404 |
| GET `/api/provider/services/approved` | existing approved service access | Filter options; no retired catalog endpoint |
| GET `/api/provider/requests`, `/:id`; POST `/api/provider/requests/:id/offers`; GET `/api/provider/offers` | existing workspace aliases | Retained; no duplicate business implementation |
| PATCH `/api/provider/offers/:id/withdraw` | unsupported controller | 501 WORKFLOW_NOT_IMPLEMENTED; no active UI action |
| GET `/api/requests/:id/offers` | getRequestOffers | Patient owner only, existing comparison contract; not new UI |
| POST `/api/requests/:id/select` | selectOffer | Existing Patient selection/booking operation; untouched/not invoked |

Marketplace router uses authenticate + authorizeRoles('provider') at router boundary. Patient request router is role protected. Retired `/api/services` and `/api/service-requests` are not used by this feature. This is source-level route verification, not live HTTP evidence.

## 4. Provider Eligibility Logic

`getAvailableRequests` uses approved ProviderProfile, enabled availability, `ServiceAccess` eligible filter, coverage governorates and open public unexpired requests. `getRequestDetailForProvider` checks authenticated provider, active account, approved profile and authorized service, coverage and availability. `applyToRequest` checks all relevant eligibility plus actual proposed time via existing `providerEligibility.service.js`. Eligibility rules are reused, not redesigned; list inclusion is not a guarantee of a particular appointment slot. Browser never supplies provider ID or approval flag. Exact required documents/assessment rules remain mediated by existing approved ServiceAccess. Existing auth middleware enforces active account and session. No private patient identity or exact street in the Marketplace payload.

## 5. Request Discovery Implementation

Enhanced `ProviderMarketplace.jsx`: Available Requests and My Offers tabs, responsive cards, service image with existing fallback, date/location/budget/estimated service duration, status, own application indicator, detail action, apply only after detail checks. Pagination 20, 350 ms debounced search, service/governorate/preferred-date/application state/sort filters, explicit reset/refresh/retry, loading skeletons and empty states. Feed queries retain server-side authorization and pagination. New search matches literal escaped text in description, city or authorized service name/code; max 100 chars. `applicationState=new|all|applied`, `sort=newest|appointment`; existing catalogId/governorate/date range/unscheduled kept. Category and delivery-type filters are not implemented; the active contract does not support them. No fake total or urgency indicator. Filtering is retained in mounted page state, not encoded in URL.

## 6. Request Details Implementation

Existing Sheet used for details; explicit responsive placement and focus restoration options added without changing default consumers. Detail shows backend request reference, service, status, preferred appointment, coarse governorate/city, description/notes, budget/minimum where returned, estimated catalog duration, existing offer where applicable. Patient contact, exact address, identity and attachments are not exposed by this pre-selection contract. Request detail is restricted to currently open nonexpired public requests; historical offer details use the separate new owned endpoint. Backend errors remain errors, not empty success states.

## 7. Offer Creation Implementation

Existing OfferForm enhanced and reused by Schedule. Price and currency, original/alternative time, numeric minutes, message and character count, explicit review/edit and confirm. `prepareOffer` produces exact payload; mutation checks actual returned offer ID before success feedback. Double-click ref guard plus disabled pending actions, no automatic mutation retries. On success invalidate request/application/calendar queries and display real application reference. Failure retains fields, refreshes stale request state, and permits correction where appropriate. No selection or booking invoked.

## 8. Original vs Proposed Date/Time Handling

Patient preference is `preferredTime.from` and optional `.to`; Provider offer is `availableAt`; confirmed Booking is `scheduledAt`. Using original preference preserves exact instant, not a re-entered wall time. Alternative selection converts Africa/Cairo wall date/time to UTC using the existing schedule utility, rejects impossible or ambiguous times. If patient specified end of preferred window, backend allows only an alternative within that window. Without end, existing backend allows a later proposal subject to eligibility and 2-hour lead. Request appointment is never overwritten. No availability slot claims or invented schedule.

## 9. Offer Validation

`web/src/features/booking/marketplace.mjs` mirrors active backend contract: finite positive numeric price >= minPriceSnapshot; integer duration >=15 minutes; message <=2000 chars; valid time >= now+2 hours; open and nonexpired request; preferred window where specified. Backend authoritative and independently repeats validations, also coverage/weekly availability and duplicates. Invalid payload 400 (INVALID_PRICE, PRICE_TOO_LOW, INVALID_TIME_FORMAT, TIME_TOO_SOON, TIME_OUTSIDE_RANGE, INVALID_DURATION, VALIDATION_ERROR, REQUEST_NOT_OPEN, REQUEST_EXPIRED), unauthorized/ineligible 401/403, missing 404, duplicate or closed-race 409. No invented maximum price/duration or commission. Existing backend model may impose additional validation; actual DB response unverified. No patient-request duration field is assumed; estimated duration is catalog data.

## 10. My Applications Implementation

My Offers tab calls existing list endpoint with `marketplaceOnly=true` (public-request offers only) plus real status and proposed appointment date filtering and pagination. Added owned detail endpoint for historical offers even after request closure. Shows reference, service, original preferred appointment, proposed price/date/time/minutes/message, status and available timestamps. Legacy unscoped list remains available to previous consumers. Orphan offers or offers for non-public requests are deliberately excluded from new scoped list. Search/service filters for applications are not implemented; no such filter is in the current list contract. No modification, cancellation or withdrawal action displayed without a supported state transition.

## 11. Application Status Mapping

Exact `Offer.OFFER_STATUSES`: `sent`, `accepted`, `rejected`, `withdrawn`, `locked`, `closed`. Labels use existing `common.booking.status` namespace; new marketplace-specific labels and localized errors under provider. Request status is separately displayed. No new enum. UI does not infer booking from an accepted label or automatically perform another transition. Enum key checks passed; rendering unverified.

## 12. Multiple Provider Application Handling

Existing transaction retains conditional open/public/unexpired PatientRequest update, increment and Offer creation in one transaction. `findOneAndUpdate` returns actual post-increment count. Existing unique compound index on requestId/providerId ensures separate providers may each apply but duplicates fail; 11000 normalized to 409 and transaction rolls back. No competing provider price/message exposed; feed only own id/status. Test doubles demonstrate three distinct offers, no booking, independent ownership and rollback. Actual Mongo concurrency and index enforcement BLOCKED; not claimed proven.

## 13. Patient-Side Offer Retrieval Compatibility

`GET /api/requests/:id/offers` uses request owner check and existing Offer records, returns permitted provider name/photo/professional info and price/availableAt/duration/message/status/timestamps. Existing contract reused unchanged; tested through service doubles for three offers. No frontend patient comparison/selection work. No patient booking created during offer submission. Real Patient HTTP read blocked.

## 14. Provider Schedule Integration

`ProviderSchedule.jsx` retains 30-day date range and existing booking integration. Uses `applicationState=all` for incoming open requests, including already-applied ones; own application badge and details, no duplicate offer form. Shared OfferForm used in schedule and Marketplace. Invalidate `booking`, schedule range prefix and request/application queries after successful submission. Preferred date remains original; no event added to confirmed bookings. Existing assigned booking inbox retained in separately labeled collapsible section on Requests route, not deleted. Dashboard HomeView gets MarketplaceLink with actual eligible total and navigation.

## 15. Notification Integration

Existing `sendNotification` called after transaction commit: patient `offer_received`, provider `application_submitted`, `referenceType:request`, referenceId actual request ID. Provider Arabic confirmation title corrected. Existing notification schema has one reference field; no separate offerId added. No new infrastructure. Notification dispatch remains best-effort; errors may be swallowed by existing pattern, so offer persistence is not proof of notification delivery. Unit doubles check correct recipient/event, no duplicate dispatch on rejected duplicate; actual storage/delivery BLOCKED. No guaranteed exactly-once dispatch under process failure.

## 16. Backend Modifications

`api/src/services/marketplace.service.js`: feed filters + batch own status + service duration; accurate committed offersCount; existing transaction validation tightened; historical own-offer detail and public scope aggregation. `api/src/controllers/marketplace.controller.js`: new detail handler reads authenticated identity and returns normal envelope. `api/src/routes/marketplace.routes.js`: mounted GET applications/:id under existing role middleware. Existing patient selection, booking state machine, auth and financial methods unchanged. `marketplaceOnly` accepted as literal query string true, invalid scope/status returns 400 (empty status no longer accepted; UI omits empty status). No new endpoint other than read-only detail.

## 17. Database Modifications

None: no new model, collection, index, migration or database schema change. Existing Offer unique index and provider/date indexes used. Public-scope list uses provider-scoped `$match`, `$sort`, `$lookup` by PatientRequest collection with public filter and `$facet` page/total; concise lookup syntax requires MongoDB >=5. Actual deployment version and query plans unverified. Existing model validation and transaction remain authoritative. No live DB accessed or mutated; replica set required for transactions. No credentials included.

## 18. Frontend Modifications

Existing Marketplace and OfferForm rewritten in place, not duplicated. Shared Sheet accepts placement/direction/focus options; default callers keep prior behavior. Existing semantic design tokens and localization used. Schedule and dashboard integrated. Two screenshots informed cards and appointment controls, not business rules. UI actions correspond to supported contracts; no unrelated hospital workflow, dummy calendar slots or payment UI. Actual visual acceptance remains blocked.

## 19. API Client, Hooks and Query Keys

`web/src/features/booking/api/booking-api.js` reuses existing API client and `scheduleRequests` for feed; adds scoped applications, detail and approved-service methods; validates response envelopes and actual submit reference, forwards query and AbortSignal for reads. Marketplace uses existing TanStack useQuery/useMutation and established booking prefix. Provider query-keys adds scheduleRangePrefix. Visible polling 20 seconds and focus refetch, no per-card application request; query invalidation on success and stale errors. Existing identity cache boundary preserved. Real Query runtime blocked by missing dependency.

## 20. Files Added

- `api/tests/marketplace-feature04.test.cjs` — backend service/route/controller test doubles.
- `api/tests/marketplace-feature04-live.integration.cjs` — opt-in local replica-set HTTP/DB test.
- `web/src/features/booking/components/MarketplaceLink.jsx` — existing dashboard integration and eligible count.
- `web/src/features/booking/marketplace.mjs` — shared offer validation and status/delivery constants.
- `web/tests/marketplace-feature04.test.mjs` — pure and adapter tests.
- `web/tests/provider-marketplace-browser.py` — real local authenticated read-only smoke.

This report and `feature04-evidence/` are new delivery documentation, excluded from source patch.

## 21. Files Modified

| Path | Reason |
|---|---|
| api/package.json | test:marketplace script |
| api/src/controllers/marketplace.controller.js | owned detail handler |
| api/src/routes/marketplace.routes.js | mount owned detail |
| api/src/services/marketplace.service.js | filtering, privacy-scoped list/detail and transaction response |
| web/package.json | test:marketplace script |
| web/src/app/[locale]/(provider)/provider/requests/page.js | Marketplace and preserved legacy inbox |
| web/src/features/booking/api/booking-api.js | real contracts and envelope guards |
| web/src/features/booking/components/ProviderMarketplace.jsx | cards, filters, details, review, own offers |
| web/src/features/provider/api/query-keys.js | schedule range prefix |
| web/src/features/provider/components/common/Sheet.jsx | optional responsive placement and focus restore |
| web/src/features/provider/components/home/HomeView.jsx | Marketplace navigation/count |
| web/src/features/provider/components/schedule/ProviderSchedule.jsx | shared offer form and applied request visibility |
| web/src/messages/ar/provider.json | Arabic labels and errors |
| web/src/messages/en/provider.json | English parity |
| web/tests/provider-schedule.test.mjs | fixture corrected to actual 201 response contract and malformed response test |

15 modified, 6 new source/test files, 0 removed, 758 baseline files byte-identical. Lockfiles and all model files unchanged. Patch applied and reversed successfully; actual applied files matched delivery bytes. Reverse emitted one trailing-whitespace warning (CRLF baseline context); no suppressions. See `patch-check.log` and inventory.

## 22. Files Removed

None. No deletion of existing working feature or route. Dependencies, Admin, auth, financial logic, Follow and session policy preserved in baseline.

## 23. Sanitized Request/Response Examples

**No real HTTP request/response capture is available.** The following is a contract illustration from mounted controller and unit test fixtures, not actual production or development traffic. IDs shown symbolically; response abbreviated.

```http
GET /api/marketplace/requests?applicationState=all&search=care&page=1&limit=20
```
`200 {success:true,data:{requests:[{id:"<request>",status:"open",alreadyApplied:false,application:null,preferredTime:{from:"<ISO instant>"},service:{id:"<catalog>",nameEn:"<catalog name>"}}],pagination:{total:1,page:1,limit:20,pages:1}}`

```http
POST /api/marketplace/requests/<request>/apply
Content-Type: application/json

{"price":150,"availableAt":"2027-01-05T09:00:00.000Z","durationMinutes":30,"message":"Synthetic test proposal"}
```
`201 {success:true,message:"Application submitted successfully.",data:{offer:{_id:"<actual persisted offer ID>",status:"sent",price:150,...},request:{id:"<request>",offersCount:1}}}`. Duplicate: HTTP 409 APPLICATION_ALREADY_EXISTS. New detail: GET /api/marketplace/applications/<offer>; 200 `data` is mapped own application with request/service and proposal; non-owner 404. Actual errors and real response capture require live test execution. No actual patient names or secrets in examples.

## 24. Database Persistence Evidence

BLOCKED. The 10 backend feature tests use test doubles, including rollback and concurrency model simulations. They do not write to MongoDB. Included live test provisions only a random test database on explicit loopback replica-set URI; checks actual three offers, increment, no booking, authorization, notifications and drops only that generated DB. Command executed without test URI: `node --test tests/marketplace-feature04-live.integration.cjs`; TAP 1 skipped, 0 passed, 0 failed. See `runtime/live-integration.log`. No database records modified during this delivery. Test harness itself remains unverified against a running database.

## 25. Security and Ownership Results

Source/double checks: provider-only mounted router, authenticated req.user.id, active approved profile/access/coverage, open/public filter, historical detail owner filter, privacy-projected list, duplicate handling, patient owner retrieval. Tests passed within isolated scope. Live HTTP role/ownership checks, session enforcement and race behavior BLOCKED. Own applications do not reveal competitors; request details intentionally exclude private addresses and identity. No new tokens/logging/credentials. New detail does not require current service approval to read own historical offer, consistent with owned list contract. No full security certification.

## 26. Automated Test Results

Executed selected regression suites (Node test runner, global TypeScript available for source adapters/static scanner), not entire repository's Jest/HTTP suites.

| Suite | Pass | Fail | Evidence |
|---|---:|---:|---|
| Backend Feature 04 | 10 | 0 | backend-marketplace.log |
| Frontend Feature 04 | 8 | 0 | frontend-marketplace.log |
| Backend selected combined | 46 | 0 | backend-regression.log |
| Frontend selected combined | 82 | 0 | frontend-regression.log |
| Total selected combined (includes feature tests) | 128 | 0 | above two combined logs |

New backend cases: three independent offers and patient visibility; history/ownership; duplicate/rollback; closed-race; input validation; ineligible/inactive/uncovered/unavailable/expired; escaped search and filter; own metadata; enum/date filters; route registration/trusted identity. Frontend: preferred/alternative Cairo conversion; invalid price/minimum/duration/message; too-soon/invalid/outside-window; no end and missing preference; stale state; bilingual enum/validation parity; API adapter response/cancellation. Existing schedule test initially failed due mock submit returning array rather than real `{success:true,data:{offer:{_id},request}}`; fixture corrected to contract, malformed success now explicitly rejected. Latest combined runs passed. No other failed test hidden: actual TanStack Query dependency test failed to load (`ERR_MODULE_NOT_FOUND`) and is classified BLOCKED, not counted in 128. Legacy Jest and other live integration suites not executed.

Reproduce with installed dependencies: `npm run test:marketplace` in each app; run selected regression suites (`api`: session-policy, follow, provider-schedule, marketplace-feature04 .test.cjs plus existing selected backend helper tests; `web`: localization, theme-runtime, feature00-infrastructure, session-coordinator, discovery, photo-url, provider-schedule, marketplace-feature04 .test.mjs). Use `node --test` on these files; test adapter can use installed TypeScript or `NODE_PATH=$(npm root -g)` in this environment. Exact TAP output included. Static check: `NODE_PATH=$(npm root -g) node feature04-evidence/static-check.cjs` from project root (524 files, 1937 local imports, no syntax/missing-target errors). Static scan does not prove named export validity or framework compilation.

## 27. Actual Backend Integration Results

BLOCKED. Commands and output under `feature04-evidence/runtime/`:

- `npm ci --offline` API: ENOTCACHED yocto-queue; web: ENOTCACHED zod-validation-error. Online API attempt bounded by timeout exited 124; online web attempt interrupted by tool deadline before output; no success claim.
- `node -e "require.resolve('express');require.resolve('mongoose')"` API: MODULE_NOT_FOUND express. No backend startup with uncertain DB credentials; startup can seed data.
- `curl http://127.0.0.1:5000` (connectivity probe): exit 7 connection refused.
- `node --test tests/marketplace-feature04-live.integration.cjs`: skipped without local test URI. No actual integration pass.
- `npm run test:query-runtime`: failed dependency import @tanstack/react-query (environment blocker).
- `npm run lint`: eslint not found; exit 127. `npm run build`, `npm run dev`: next not found; exit 127.
- `tsc --noEmit --incremental false`: no tsconfig, printed help; not a type-check pass. `tsc -p jsconfig.json --noEmit --incremental false`: exit 0, but jsconfig lacks checkJs and dedicated type-check configuration; not full application type-check. AST validation passed only.

## 28. Browser E2E Results

BLOCKED. Ran `python tests/provider-marketplace-browser.py` in web; exact output `BLOCKED: TABIBI_PROVIDER_STATE for a dedicated approved provider is required`, exit 1. No running frontend or dedicated test session supplied. No actual browser console, requests, rendered screenshot or mobile E2E observed for this milestone. Earlier environment failures are not represented as new browser observations. The provided script is read-only smoke; it does not test live offer creation via browser. No fabricated screenshots.

## 29. Arabic and English Results

`npm run test:localization`: 1198 literal/conditional keys in 353 source files; 111 dynamic call sites inventoried, 6 tests passed. New finite marketplace statuses/delivery/error mappings tested in both locales. Existing provider/common bundle architecture preserved. Cairo date formatting and logical direction used. Actual RTL/LTR rendering and full dynamic-message coverage BLOCKED. Backend description/message are user content, not translated fabricated text.

## 30. Responsive Results

Responsive grid and compact review fields, logical-end desktop Sheet, mobile bottom placement, labels, tab roles, focus restore and status labels implemented. Desktop/tablet/mobile visual acceptance, keyboard interactions and WCAG 2.2 AA conformance not verified. Browser smoke covers 1440x900, 800x1024 and 390x844, both locales when environment is available. No formal accessibility certification.

## 31. Performance Findings

Server pagination, debounce, batch own-status on current page for all-state feed, cancellation, visible polling, shared cache/invalidation. No per-card status calls. New/applied feed still reads own historical offer IDs; may require optimization at scale. Scoped app aggregation uses lookup/facet, possible costly total on large histories. Existing indexes unchanged. Actual query explain, large-volume load, bundle, network and rendering timings unmeasured. No quantified performance improvement claim.

## 32. Confirmed Bugs

Original feed excludes previously applied requests even when Schedule must show them; explicit all-state option added. No historical single application endpoint; owner-scoped detail added. Pre-transaction count returned by prior apply could be stale; actual committed count returned. Existing apply adapter did not require successful persisted offer reference; guard added. Existing schedule regression fixture did not reflect real 201 contract; updated. Existing UI lacked a review step and application history detail; enhanced. Unsupported withdrawal/direct operations remain unchanged. Source-level corrections not actual runtime resolution.

## 33. Blocked Operations

Dependency installation, actual framework lint/build/runtime, Query runtime, real MongoDB integration, authenticated UI and browser accessibility/responsive checks remain BLOCKED. Need installed lockfile dependencies, isolated local replica set (Mongo >=5), synthetic development accounts, frontend/backend running and Provider storage state. No production account or live records used. No admin repository/source modification.

## 34. Remaining Backend Gaps

Withdrawal and direct request operations return 501; no clear approved withdrawal/update/resubmit rules, so leave unavailable. No safe pre-selection attachment/private patient details contract. No category/delivery filter on feed or application service/search filter; left incomplete. No proof of notification delivery, no second reference ID, best-effort design retained. Mongo version/query plans and actual unique-index deployment not established. Existing Provider service-approval integration debt is out of scope. Existing patient request creation/selection, booking execution, direct booking, authentication are not redesigned. Production readiness depends on real runtime tests.

## 35. Feature Acceptance Matrix

| Requirement | Status |
|---|---|
| Source inspection and patch integrity | VERIFIED — PASSED |
| 18 new isolated tests | VERIFIED — PASSED |
| 128 selected combined tests | VERIFIED — PASSED |
| Syntax/local import target validation | VERIFIED — PASSED |
| Literal translation and selected finite dynamic key checks | VERIFIED — PASSED |
| Marketplace discovery, eligibility, Request Details UI | IMPLEMENTED — NOT VERIFIED |
| Offer review, submission and applications UI | IMPLEMENTED — NOT VERIFIED |
| Original vs proposed date/time and Schedule UI integration | IMPLEMENTED — NOT VERIFIED |
| Own application HTTP access and patient retrieval | BLOCKED |
| Actual three-provider persistence and concurrency | BLOCKED |
| Notification persistence/delivery | BLOCKED |
| No premature booking (actual database) | BLOCKED |
| Actual Arabic RTL/English LTR and responsive UI | BLOCKED |
| Production build, lint, browser runtime | BLOCKED |
| Category/delivery and application search/service filters | NOT STARTED |
| Withdrawal, modification and direct requests | NOT STARTED |
| Patient Offers & Selection, Booking Management, Direct Booking features | NOT STARTED |

**Final acceptance: BLOCKED, not approved for production.**

### Deployment and verification procedure

Patch targets `tabibi-go-provider-schedule.zip`. Deploy web + API together, keep existing environment config; no real .env included. Run `npm ci` per app, `npm run test:marketplace` per app, web `npm run test:localization`, `npm run test:schedule`, `npm run test:query-runtime`, `npm run lint`, `npm run build`. Use an isolated local test database only. In api: `TEST_MONGO_URI='mongodb://127.0.0.1:27017/?replicaSet=rs0' node --test tests/marketplace-feature04-live.integration.cjs`. The test deliberately generates/drops only its own random database; use a dedicated test server, not production. For actual UI smoke start both apps safely, create approved synthetic Provider and eligible synthetic requests, export development Playwright storage state locally (do not distribute it), in web run `TABIBI_PROVIDER_STATE=/path/to/test-state.json python tests/provider-marketplace-browser.py`. Actual offer submission, live navigation, invalid form interactions and full mobile/keyboard E2E still require acceptance testing.

**Stop condition:** Feature 04 source delivery only. No subsequent features started. No GitHub commits/pushes or live database changes.
