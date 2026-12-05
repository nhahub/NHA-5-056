# Tabibi Go — Provider Schedule Dashboard

**Delivery status: IMPLEMENTED — NOT VERIFIED (full application).**

Baseline: `tabibi-go-discovery-follow.zip`, the last delivered Client API + Client V2 frontend snapshot. Exact SHA-256 and per-file hashes are in `schedule-evidence/file-inventory.json`. The supplied reference images informed layout only; they are not screenshots of this implementation. No Git branch history or remote checkout was supplied. No user repository commit or push was made. No live database connection, migration, record update, or production-account use was attempted. Earlier Patient Profile and Landing Page tasks are not part of this milestone.

The source patch is relative to this baseline, not the original `web.zip` or `api.zip`. Use the updated API and web together. `schedule-evidence/patch-check.log` records forward application, reverse applicability and byte-level verification.

## 1. Existing Provider scheduling architecture

- `web/src/app/[locale]/(provider)/provider/layout.js`: server session/role guard, private workspace layout, `common` and `provider` message bundles, identity-scoped `SessionQueryBoundary`. Preserved.
- Existing home `features/provider/components/home/HomeView.jsx` derives inbox and next visit from `useMyRequests`. That hook reads actual assigned bookings (`GET /api/provider/bookings?limit=50`), not the eligible public-request feed. Its first-page result is insufficient for a 30-day calendar.
- Existing `provider/requests/page.js` renders both `ProviderMarketplace` (open marketplace requests and submitted offers) and legacy `RequestsView` (pending assigned booking records). These entities must not be conflated.
- Existing `VisitsView` and `VisitDetail` implement assigned-booking display and execution. The schedule reuses `VisitDetail`, rather than duplicating its state machine or chat.
- `api/src/app.js` mounts `/api/provider` V3 workspace routes before the legacy provider router, and independently mounts `/api/marketplace`. `providerWorkspace.routes.js` and `marketplace.routes.js` expose the same underlying marketplace service. `provider.routes.js` owns assigned-booking endpoints. `/api/services` and `/api/service-requests` are retired; the new schedule does not call them.
- Versions declared in unchanged dependency manifests: Next 16.4.6, React 19.3.0, TanStack Query 5.x, Express 5.x, Mongoose 9.x. The lockfiles are unchanged. These are declared versions, not verified installed packages.

## 2. Calendar implementation

New protected route: `/provider/schedule` (Arabic default) and `/en/provider/schedule` (English). `web/src/app/[locale]/(provider)/provider/schedule/page.js` uses the existing localized route group and `providerPageMeta`.

`web/src/features/provider/components/schedule/ProviderSchedule.jsx` provides:

- A rolling 30-civil-day grid, with previous/next 30-day navigation, Today reset, current range text, explicit Cairo timezone, refresh action, day numbers, localized weekday/month, today outline and selected state.
- Separate request and assigned-booking totals; distinct semantic tokens and text/count indicators. Days may contain both kinds. No activity is invented on empty days.
- Seven filters (`all`, `requests`, `confirmed`, `pending`, `upcoming`, `completed`, `cancelled`). Filters use backend statuses; upcoming includes confirmed/upcoming bookings on or after the Cairo current date. Cancelled/declined includes `cancelled` and `provider_rejected`. The default all-activity filter includes historical and pending assigned-booking statuses, clearly labeled, not represented as confirmed.
- Desktop sidebar Schedule item plus Home and Visits links for mobile access. The existing five-item mobile dock is not replaced. Previous Requests and Visits routes stay active.

Reference analysis: the first image inspired the uncluttered date tiles and visibly selected date; the appointment-detail image inspired the segmented day drawer and separate detail sections; the two calendar references inspired density, range navigation, and mobile adaptation. Their example appointments, names, payment steps, sample colors, statuses and medical details are not copied. Existing `tokens.js` semantic surfaces, borders, primary/info fills, focus styles, typography, and Lucide icons are reused. No brand color, CSS theme variable, theme provider or auth screen was altered. Visual design has not been verified in a rendered browser.

## 3. Date mapping rules

`web/src/features/provider/lib/schedule.mjs` uses ISO civil-day keys and `Intl.DateTimeFormat` with `Africa/Cairo`. `rangeDays` increments civil days with UTC arithmetic rather than assuming month lengths or adding 24 hours to Cairo instants. The calendar start/end are date keys, not browser-local midnight. `groupSchedule` maps incoming requests by `preferredTime.from` and assigned bookings by `scheduledAt` only. No creation-time, preferred-end-time, or proposed-date fallback. Invalid/missing preferred dates are never put on a random day. `cairoLocalInstant` converts selected wall-clock date/time to an ISO instant, rejecting impossible or ambiguous modern Egyptian times. The original confirmed date stays in the calendar until the backend actually changes `scheduledAt`.

Backend `api/src/utils/scheduleRange.js` validates two civil dates, exclusive upper bound, length 1–30 days and rejects malformed/mixed parameter combinations (HTTP 400 `INVALID_SCHEDULE_RANGE`). Valid civil dates are bounded to 2000-01-01 through 2100-01-01. A binary search over Cairo-local day keys determines the first actual instant of each civil date, including a DST-skipped midnight. No use of server/browser local timezone. This intentionally bounds the accepted query date horizon; if a later product requires historical dates outside it, adjust deliberately.

Node unit evidence: `schedule-evidence/backend-schedule.log` and `frontend-schedule.log` include winter/summer date boundaries, month length, leap years, DST transition, impossible dates, range navigation arithmetic, mixed events and rescheduling placement. Browser locale/timezone rendering is BLOCKED.

## 4. Request calendar integration

`ProviderSchedule` → `bookingApi.scheduleRequests` → shared `apiRequest` → `GET /api/marketplace/requests?dateFrom=...&dateTo=...&page=...&limit=50` → `marketplace.controller.getAvailableRequests` → `marketplace.service.getAvailableRequests` → `PatientRequest.find/countDocuments`.

The existing service's approval, availability, authorized `ServiceAccess`, governorate coverage, open public status, expiry and prior-offer exclusion remain in the query. Only an optional `preferredTime.from` predicate is added. The feed response now explicitly includes stored `status` and catalog `pricing.deliveryType` where available. No identity, address street, or other private fields are added. Direct requests and already-applied requests do not appear as incoming eligible marketplace opportunities; use the existing marketplace offers tab for submitted offers. This reflects the current backend, not an invented queue.

Isolated service tests invoke the real service code with database-model doubles and assert the combined filter and returned DTO. No live Mongo result has been observed.

## 5. Booking calendar integration

`ProviderSchedule` → `bookingApi.scheduleBookings` → `GET /api/provider/bookings` with the same range → `provider.controller.listProviderBookings` → `booking.service.getProviderBookings` → `Booking.find/countDocuments`.

The existing `providerUserId` ownership condition and populated patient/catalog/service projection are retained. `scheduledAt` is the only schedule field. A stable secondary `_id` sort is added to the existing descending timestamp sort to improve pagination. Booking details use raw persisted status, not an invented calendar status. Assignment, cancellation, status changes, proposals, and commission logic remain unmodified.

The booking query is not gated on public-request availability or provider approval once a provider profile exists: an assigned booking is still the owner's responsibility. The backend authenticates and authorizes the calls. This is a deliberate UI decision; marketplace eligibility remains enforced server-side.

## 6. Side drawer implementation

`ProviderSchedule.jsx` uses the existing Radix Dialog dependency, with a portal, modal overlay, title/description, scrolling content, Escape close, close button and focus restored to the triggering day tile. Desktop/tablet use the logical end edge (right LTR, left RTL); small screens use a nearly full-height bottom sheet. Separate Radix tabs show Requests and Bookings, with per-day totals, empty states and details buttons. No second drawer library. Back from a detail restores the selected day/tab, rather than redirecting away. The selected range is pinned while a day is opened, avoiding a midnight range shift under an open drawer. Actual keyboard focus, geometry and RTL edge placement require browser verification.

## 7. Request details integration

`RequestDetail` in `ProviderSchedule.jsx` uses `bookingApi.requestDetail` and the active `GET /api/marketplace/requests/:id`. Backend `getRequestDetailForProvider` rechecks open/public/unexpired request, approval, service access, coverage and availability. Shows reference, catalog name, coarse location, preferred window, received time, budget/currency, description, notes, delivery type and offers count. If backend reports an existing offer, show its status and proposed time instead of another submit button. Patient identity and full address are not available in the pre-selection DTO and are deliberately omitted. No attachment or request-history endpoint exists in the current detail DTO; only received time, description and notes are shown. No fake data or actions.

`OfferForm` is the existing marketplace form, exported and reused. For schedule it prefills Cairo preferred date/time, validates time at least two hours ahead, passes the actual supported `availableAt` instant and retains backend price/duration/window/eligibility validation. Errors are localized for recognized server codes. Server-confirmed offer creation invalidates schedule and booking queries, shows feedback, and returns to the day drawer. It does **not** confirm a booking. Existing offer submission endpoint is `POST /api/marketplace/requests/:id/apply`.

## 8. Booking details integration

`VisitDetail.jsx` is reused in embedded mode; ordinary `/provider/visits/:id` behavior is retained. The embedded mode revalidates the actual detail through `providerApi.requestDetails` (`GET /api/provider/bookings/:id`), shows booking reference, actual appointment, service, permitted patient/location fields, status timeline/history, existing chat, cancellation reason, and supported actions. `adapters.js` preserves `deliveryMode`, `statusHistory` and populated `timeProposalId` for the detail view. Existing status labels from `provider.requestStatus` and `common.booking.status` are used.

Existing execution handlers are used: confirmed/upcoming → on-the-way → arrive → start → complete. Cancellation is offered only for the statuses currently accepted by `cancelBooking` (pending_provider, confirmed, upcoming). Legacy pending assigned-booking accept/reject are separately displayed only for a pending booking record; never applied to a marketplace request. An existing booking time proposal can be sent through `POST /api/provider/bookings/:id/propose-time`, with Cairo wall-time conversion, existing lead-time/overlap checks and no calendar move until the server commits the new schedule. Only pending_provider/confirmed allow the proposal. An active pending proposal is shown and repeat submission disabled until expired or answered. Existing backend chat remains responsible for conversation eligibility/ownership. Server-confirmed mutation mode avoids optimistic booking state changes in the schedule and invalidates affected queries after settlement. No transition or financial behavior was added to the backend.

Existing cancellation sheet and localized feedback are reused. Real mutation flows have not been exercised against development accounts.

## 9. Unscheduled requests handling

A separate queue requests `GET /api/marketplace/requests?unscheduled=true&page=N&limit=20`. `scheduleFilter` permits this mode only for the marketplace request service and rejects mixing it with a date range. Mongo predicate `preferredTime.from: {$not: {$type:'date'}}` selects missing/null/non-Date legacy values; all existing eligibility restrictions remain. The current `PatientRequest` schema normally requires a Date; the queue protects against historical malformed or missing data. It never fabricates a scheduling date. The queue is paginated; if an existing legitimate scheduling operation changes the field, polling moves it to the appropriate range. No new edit-request operation is introduced. Model-double assertion PASSED; actual Mongoose casting and Mongo query behavior BLOCKED.

## 10. Backend API mapping

Browser requests continue through the existing `/api/v1` rewrite to the Client `/api` base. Same-origin credentials and session handling remain unchanged.

| Method and Client route | UI/API function | Existing backend contract | Status |
|---|---|---|---|
| GET `/api/marketplace/requests` | `scheduleRequests` | `getAvailableRequests`; data `{requests,pagination}`; optional new dateFrom/dateTo or unscheduled | IMPLEMENTED — NOT VERIFIED |
| GET `/api/provider/requests` | Existing V3 alias, not used by new calendar | Same service with range support | IMPLEMENTED — NOT VERIFIED |
| GET `/api/marketplace/requests/:id` | `requestDetail` | `{request,service,alreadyApplied,existingOffer}` inside `data` | IMPLEMENTED — NOT VERIFIED |
| POST `/api/marketplace/requests/:id/apply` | existing `bookingApi.apply` / `OfferForm` | price, availableAt or Cairo date/time, durationMinutes, optional message; 201 | IMPLEMENTED — NOT VERIFIED |
| GET `/api/provider/bookings` | `scheduleBookings` | `{success,data: bookings[],pagination}`; optional range | IMPLEMENTED — NOT VERIFIED |
| GET `/api/provider/bookings/:id` | `providerApi.requestDetails` / `VisitDetail` | owned booking inside data | IMPLEMENTED — NOT VERIFIED |
| PATCH `/api/provider/bookings/:id/accept` | `useRequestAction` | legacy pending assigned booking only; existing balance policy | IMPLEMENTED — NOT VERIFIED |
| PATCH `/api/provider/bookings/:id/reject` | `useRequestAction` / `DeclineSheet` | legacy pending assigned booking only; reason | IMPLEMENTED — NOT VERIFIED |
| PATCH `/api/provider/bookings/:id/on-the-way` | existing action | confirmed/upcoming booking | IMPLEMENTED — NOT VERIFIED |
| PATCH `/api/provider/bookings/:id/arrive` | existing action | on-the-way booking | IMPLEMENTED — NOT VERIFIED |
| PATCH `/api/provider/bookings/:id/start` | existing action | arrived booking | IMPLEMENTED — NOT VERIFIED |
| PATCH `/api/provider/bookings/:id/complete` | existing action | in-progress booking | IMPLEMENTED — NOT VERIFIED |
| PATCH `/api/provider/bookings/:id/cancel` | existing action / reason sheet | permitted pending/confirmed/upcoming, reason | IMPLEMENTED — NOT VERIFIED |
| POST `/api/provider/bookings/:id/propose-time` | `bookingApi.proposeTime` | `{scheduledAt: ISO instant}`; pending/confirmed, 201 | IMPLEMENTED — NOT VERIFIED |
| GET `/api/chat/by-booking/:id` and conversation message/read routes | existing `BookingChat` | participant-only; server controls `canSend` | IMPLEMENTED — NOT VERIFIED |

No new endpoints or route registrations. Unsupported V3 direct-request and offer-withdrawal routes remain unsupported; the schedule never calls or simulates them.

## 11. Backend changes

Only two existing service files and one new helper were changed in backend source: `marketplace.service.js` (optional range/unscheduled predicate, stored status and delivery type in DTO), `booking.service.js` (optional range and deterministic tie sort), `utils/scheduleRange.js` (validated Cairo date filter). Existing router/controller/middleware/model source, auth/session code, booking creation, selection and transition services, financial computations, wallet, commission and Admin application are unchanged. `api/package.json` gains a test script only. No database schema change, migration or new collection.

## 12. Database query and index findings

Existing `PatientRequest` indexes include `(status, expiresAt, address.governorate)` and `(catalogId, status, createdAt)`. The new filter is applied in the database before pagination, preserving these selectors, but no existing compound index directly covers `preferredTime.from`. Existing Booking indexes include `(providerId, scheduledAt, status)`, `(providerUserId, createdAt)` and a single `scheduledAt` index; the owner-scoped schedule would benefit from an explain-plan review of a candidate `(providerUserId, scheduledAt, _id)` index. Do not deploy new indexes without real query plans and workload evidence. No query plan was executed. No index declarations changed. The existing feed's prior-offer exclusion still collects request IDs; that pre-existing scalability tradeoff is not changed.

## 13. Files modified and added

Exact file paths and per-file hashes in `schedule-evidence/file-inventory.json`. Source changes only (not including delivery documentation/logs): 16 modified, 9 added, 0 removed, 725 unchanged. The prior `api/package-lock.json` and `web/package-lock.json` match byte-for-byte. No dependency upgrade, no commit or push.

| File | Change |
|---|---|
| `api/src/utils/scheduleRange.js` | New strict shared range parser and Cairo boundaries |
| `api/src/services/marketplace.service.js` | Optional scheduled/unscheduled filtering and existing DTO fields |
| `api/src/services/booking.service.js` | Owner-scoped date predicate, tie sort |
| `api/package.json`, `web/package.json` | `test:schedule` scripts only |
| `web/src/app/[locale]/(provider)/provider/schedule/page.js` | Localized, protected schedule route |
| `web/src/features/provider/components/schedule/ProviderSchedule.jsx` | Calendar, filters, side drawer, cards, request detail, queue |
| `web/src/features/provider/components/schedule/ScheduleLink.jsx` | Existing-design-system link to schedule |
| `web/src/features/provider/lib/schedule.mjs` | Civil-date/group/filter/pagination/time helpers |
| `web/src/features/booking/api/booking-api.js` | Schedule range calls, strict DTO checks, request detail, proposal |
| `web/src/features/booking/components/ProviderMarketplace.jsx` | Reuse offer form, schedule-localized feedback and invalidation |
| `web/src/features/provider/api/adapters.js` | Preserve returned booking history, delivery mode and proposal |
| `web/src/features/provider/api/query-keys.js` | Scope schedule range/queue/detail keys to existing provider family |
| `web/src/features/provider/hooks/useRequests.js` | Embedded authoritative detail, server-confirmed mutation option, invalidation |
| `web/src/features/provider/components/visits/VisitDetail.jsx` | Embedded mode, reference/history, pending actions and real proposal |
| `web/src/features/provider/components/visits/VisitsView.jsx` | Link to schedule |
| `web/src/features/provider/components/home/HomeView.jsx` | Link to schedule |
| `web/src/features/provider/components/shell/nav-items.js` | Desktop navigation entry |
| `web/src/features/provider/constants/routes.js` | New route constant |
| `web/src/messages/{ar,en}/provider.json` | New schedule namespace, nav and metadata in both languages |
| `api/tests/provider-schedule.test.cjs` | Isolated range/service tests |
| `api/tests/provider-schedule-live.integration.cjs` | Opt-in loopback isolated DB test |
| `web/tests/provider-schedule.test.mjs` | Date/group/contract/locale tests |
| `web/tests/provider-schedule-browser.py` | Opt-in local, read-only real browser test |

## 14. Request/response evidence

The following is a **sanitized test-double/source contract example**, not a live HTTP capture. The actual transport calls are asserted in `frontend-schedule.log`; actual service predicates and DTO fields are asserted in `backend-schedule.log`.

```
GET /api/marketplace/requests?dateFrom=2026-12-05&dateTo=2027-01-04&page=1&limit=50
```

The tested Mongo date predicate is `preferredTime.from: {$gte: 2026-12-04T22:00:00.000Z, $lt: 2027-01-03T22:00:00.000Z}`. The existing eligibility and privacy filter remains alongside it. Example DTO shape:

```json
{"success":true,"data":{"requests":[{"id":"request","status":"open","preferredTime":{"from":"2026-12-05T10:00:00.000Z"},"service":{"deliveryType":"home_visit"}}],"pagination":{"total":1,"page":1,"limit":50,"pages":1}}}
```

Booking list uses the same validated range applied to `scheduledAt` with authenticated `providerUserId`, response `{success:true,data:[...],pagination:{...}}`. Request detail returns `{request,service,alreadyApplied,existingOffer}` inside `data`. Proposal test asserts the POST path and body `{scheduledAt:"2026-12-06T08:00:00Z"}`. Real response payloads, timestamps and identities remain unverified; no fabricated production records are included.

## 15. Automated test results

| Check | Executed result | Evidence |
|---|---|---|
| API schedule isolated tests | 8/8 PASSED | `backend-schedule.log` |
| Frontend schedule unit/contract tests | 11/11 PASSED | `frontend-schedule.log` |
| Existing frontend selected regressions | 63/63 PASSED | `frontend-regression.log` |
| Existing backend selected regressions (session, follow, booking helpers) | 28/28 PASSED | `backend-regression.log` |
| Total unique selected tests | 110/110 PASSED | sum above; localization separately rerun not counted twice |
| Static source and local imports | 519 parsed; 1909 imports; 0 errors | `source-audit.log` |
| Localization scanner | 1122 literal/conditional keys, 352 files, 108 dynamic sites; no static missing messages | `localization.log` |
| Actual TanStack Query runtime | BLOCKED, dependency missing | `query-runtime.log` |
| Isolated live database test | SKIPPED (no TEST_MONGO_URI) | `live-db.log` |
| Patch forward/apply/reverse/byte hashes | PASSED | `patch-check.log` |

The new tests use real date helpers, real source services with Mongoose doubles and actual API-function code with a substituted transport. This is not a full HTTP/Mongo or React browser test. The live test script uses only an explicitly supplied loopback replica set and a random dedicated DB name; it does not use the real app environment, and removes only its own test DB. The browser test script is read-only, requires a dedicated development provider storage state, checks both locales and three viewports, and optionally captures screenshots. Neither was run successfully here.

## 16. Real integration test results

**BLOCKED.** No dedicated test accounts or isolated database were available in this runtime. Actual backend dependencies could not be installed. `curl --noproxy '*' http://127.0.0.1:5000/` returned connection refused (exit 7). `api/src/app.js` startup seeds data, so it was not launched against unknown or production connection configuration. No use of supplied secrets. Browser navigation to the actual schedule path was attempted; Chromium reported `net::ERR_BLOCKED_BY_ADMINISTRATOR`. No rendered UI screenshot, browser console evidence, real API response, real mutation result or persistence claim is provided.

## 17. Authorization results

Static source traces verify the new route inherits the provider guard, query keys remain identity-scoped by existing session boundary, `/api/marketplace` uses authenticate + provider role, and `/api/provider` uses authenticate + provider role. Existing auth middleware validates active, verified users and live session. Request filter continues to enforce service access and coverage; detail rechecks eligibility. Booking range uses trusted `req.user.id` and detail ownership; body/query cannot choose another owner. Unit tests exercise owner-scoped service predicate and unrelated-booking rejection with doubles. Backend authorization for mutations and chat is reused; actual HTTP 401/403 and database isolation tests remain BLOCKED. Authentication, idle policy, financial rules and Admin untouched.

## 18. Arabic and English results

The new `provider.schedule` namespace is loaded by the existing provider layout for both locales, alongside `common.booking`. Nav and metadata keys added in both locale files. Static scanner validates literal/conditional keys and full message parity; dynamic schedule filters, delivery aliases and booking status labels checked by a dedicated unit test. Recognized offer API errors localized. User-entered descriptions, names and notes remain real data, not translated fabricated values. Existing shared chat component may surface backend English errors (pre-existing behavior). Actual RTL/LTR text rendering, direction, month names and console behavior are BLOCKED pending browser testing. The 108 global dynamic call sites are not all proven by static scanning.

## 19. Responsive testing

Designed grid: three columns on narrow screens, five on tablet, six on larger screens; mobile bottom sheet vs logical-end panel on larger screens; wrapped content, scrollable day list, independent actions, visible focus and accessible day counts. Desktop/tablet/mobile reference-inspired composition, not external colors. Read-only browser checklist (`web/tests/provider-schedule-browser.py`) covers 1440×900, 800×1024, 390×844 for each locale, 30 tiles, drawer tabs/details/Back, Escape/focus, filter and horizontal overflow. Execution is BLOCKED (missing dedicated development storage state and browser navigation restriction). No fabricated screenshots. Drawer details with nonempty real fixtures still need manual/E2E acceptance.

## 20. Performance findings

Calendar requests are bounded server-side to 30 civil days; no API call per day or per booking. Client collects available pages (50 per page), deduplicates by ID and fails on malformed/failed pages instead of showing false empty results. Unscheduled queue uses 20-row pages. Two parallel list streams and one queue request when relevant; detail fetched only upon opening. Range and queue use existing TanStack Query keys, cancellation signals, 20s visible-tab polling, focus revalidation, refresh controls, and mutation invalidation. The current provider shell still makes its pre-existing first-page booking query for navigation; schedule does not use that truncated result. Calendar grouping memoized by data/range/filter. No new socket/notification infrastructure. Counts are eventually consistent, not a transactional snapshot across paginated requests; rapid concurrent changes can briefly shift page boundaries until refetch. Large 30-day volumes should be evaluated for a summary endpoint/cursor pagination after measurements. No database explain, load, bundle, real rendering or network-performance measurement available; no performance improvement percentage claimed.

## 21. Confirmed defects and scope limitations

1. Baseline lists had no date-range parameters; fixed in source and isolated tests.
2. Baseline provider inbox used first 50 assigned bookings, not the eligible incoming marketplace feed; the new calendar separates them. Existing unrelated dashboard counts are not rewritten.
3. Marketplace DTO omitted status and explicit delivery type; now maps actual fields where present.
4. Existing V3 direct-request and offer withdrawal handlers return 501 `WORKFLOW_NOT_IMPLEMENTED`. Not simulated; no changes. Submitted offers remain in the existing marketplace offers view rather than being represented as confirmed events.
5. Existing provider status/sidebar may request retired `/api/services/my-services`; previous audit documented it. Not repaired as part of schedule scope; its error may still appear in an actual app console. No claim of a globally clean console.
6. No authorized request attachments or full pre-selection patient details in current feed/detail contract. Omitted. No invented search or status for missing capabilities.
7. Existing proposal/cancellation and accept/reject business implementation (including overlap/commission policies and existing concurrency limitations) untouched. Actual state-machine execution and chat integration require real test accounts. The current proposal form does not offer repeated pending proposals; this is a conservative UI decision, not a backend rule change.
8. Existing non-calendar routes and theme/session behavior have only selected regression and static coverage, not browser acceptance.

## 22. Remaining blockers and final acceptance

| Check | Result / exact evidence | Required to unblock |
|---|---|---|
| `npm ci --offline --no-audit --no-fund` web/api | BLOCKED: ENOTCACHED (`zod-validation-error`, `yocto-queue`) | Accessible registry/cache with exact lockfile dependencies |
| `timeout 18s npm ci --no-audit --no-fund --fetch-retries=0 --fetch-timeout=5000` | BLOCKED: outer tool timed out, no npm stdout captured | Working network/package access |
| `npm run build` | BLOCKED: `next: not found` exit 127 | Install dependencies, configured dev API/origin and fonts |
| `npm run lint` | BLOCKED: `eslint: not found` exit 127 | Install exact dependencies |
| `tsc --noEmit --allowJs --checkJs --jsx preserve --project jsconfig.json --pretty false` | BLOCKED: TS2688 missing type definitions | Install dependencies/type packages; run against project configuration |
| `npm run dev` | BLOCKED: `next: not found` exit 127 | Install and configure frontend |
| `node -e "require('express'); require('mongoose')"` | BLOCKED: Cannot find module 'express' | Install backend dependencies |
| `npm run test:query-runtime` | BLOCKED: ERR_MODULE_NOT_FOUND for `@tanstack/react-query` | Install TanStack Query |
| `curl --max-time 4 --noproxy '*' http://127.0.0.1:5000/` | BLOCKED: connection refused | Dedicated local Client API |
| Playwright navigate localhost schedule | BLOCKED: `ERR_BLOCKED_BY_ADMINISTRATOR` | Browser access to actual local development frontend |
| `node --test tests/provider-schedule-live.integration.cjs` | BLOCKED: skipped, no test DB URI | Dedicated loopback Mongo replica set |
| `python tests/provider-schedule-browser.py` | BLOCKED: `TABIBI_PROVIDER_STATE` missing | Dedicated provider storage state, safe local app and browser |

### Acceptance matrix

| Requirement | Result |
|---|---|
| Date-range arithmetic, Cairo mapping, mixed/multiple activity grouping | VERIFIED — PASSED (unit) |
| Correct active API call paths and filters | VERIFIED — PASSED (isolated code/model doubles) |
| Calendar layout, filters, drawer, request/booking details, unscheduled queue | IMPLEMENTED — NOT VERIFIED |
| Offer, pending booking, execution, cancellation, proposal and chat actions | IMPLEMENTED — NOT VERIFIED |
| Locale key parity and static translation calls | VERIFIED — PASSED (static) |
| Real Arabic RTL / English LTR, desktop/tablet/mobile, focus | BLOCKED |
| Real authenticated API responses, actual persistence, authorization, booking lifecycle | BLOCKED |
| Query runtime, production build, performance, browser console, screenshots | BLOCKED |
| Source integrity, no unauthorized changes | VERIFIED — PASSED (archive comparison) |
| Full feature acceptance | BLOCKED — not production approved |

### Reproduction and handoff

1. Use both `api/` and `web/` from the updated ZIP; preserve existing local `.env` configuration. Do not apply the patch on an older baseline. Run the patch check in your own working tree before applying.
2. On a dedicated isolated test environment only: in API run `npm ci`, `npm run test:schedule`, `npm run test:session`, `npm run test:follow`. In web run `npm ci`, `npm run test:schedule`, `npm run test:localization`, `npm run test:query-runtime`, `npm run lint`, `npm run build`.
3. For real DB testing, use a loopback replica set: `TEST_MONGO_URI='mongodb://127.0.0.1:27017/?replicaSet=rs0' node --test tests/provider-schedule-live.integration.cjs` from `api/`. The script creates a unique test database; no production URI.
4. Start actual Client API and web with safe development configuration. Use dedicated provider/patient accounts and synthetic data, not real patient records. From `web/`, run `TABIBI_PROVIDER_STATE=/path/to/test-state.json TABIBI_BASE_URL=http://localhost:3000 python tests/provider-schedule-browser.py`. Add `TABIBI_CAPTURE_SCREENSHOTS=1` only for synthetic-data test accounts. Test a populated day with both event types, an empty day, queue, navigation, locale change, accepted/rejected/cancelled and rescheduled fixture state, unauthorized access, all offer and booking actions, and inspect real browser console and network. Mutation acceptance is a separate manual or future write-enabled test against an isolated environment. No production writes.

Stop at this milestone. No subsequent feature has been started.
