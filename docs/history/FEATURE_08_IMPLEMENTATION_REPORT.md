# Tabibi Go — Feature 08: Patient Offers & Provider Selection

**Acceptance: IMPLEMENTED — NOT VERIFIED in the running application.**

Baseline: `tabibi-go-feature06-07-integrated.zip`, extracted into `/mnt/data/feature08`. All four applications are preserved. No remote commit identity is available. This report describes source changes and actually executed tests, not a production certification.

## 1. Existing functionality discovered
The existing `api/src/app.js` mounts `/api/requests`, `/api/marketplace`, `/api/provider`, `/api/bookings` and `/api/notifications` independently. The existing marketplace service already creates an initial booking when a patient selects an offer, using a MongoDB transaction. PatientRequest, Offer, Booking, ProviderProfile, ServiceCatalog, ServiceAccess and Notification are existing models. The old PatientOffers UI was incomplete and selection/notification replay and current eligibility needed stronger handling. Feature 07's existing offer and schedule integrations are reused. The Admin backend and frontend are included in the supplied baseline; the actual Admin request reader uses the shared records, not another selection database.

## 2. Implemented functionality
Owner-scoped request list and detail, offer overview and individual detail, responsive comparison, original preference versus proposed appointment, confirmation before selection, persistent selected summary, actual booking link, rejection/expiry errors, current eligibility, competing-offer closure, own-offer status tracking, targeted notifications and cache refresh. The existing request creation entry point now links to the returned request ID. No mock production response is used.

## 3. Modified and created files
See `feature08-evidence/file-inventory.json` for the byte-comparison inventory. Core backend changes are in `api/src/services/{marketplace,request,notification}.service.js`, `api/src/controllers/marketplace.controller.js`, and `api/src/routes/request.routes.js`. Frontend changes are confined to the relevant patient request, booking, catalog and provider marketplace integrations; translations and selected test files are also changed. All four dependency lockfiles and both Admin applications are unchanged. No source file is deleted.

## 4. Frontend pages and components
- `web/src/app/[locale]/(patient)/patient/requests/[requestId]/page.js` — new protected detail route.
- `web/src/features/service-requests/components/PatientRequestDetail.jsx` and `PatientRequestsView.jsx` — request detail, actual counts, status, selected provider, list pagination and navigation.
- `web/src/features/booking/components/PatientOffers.jsx` — existing component enhanced for cards, comparison subset, detail drawer, explicit confirmation, double-click protection and server-confirmed result. Uses the existing ProviderAvatar and direction-aware design system.
- `web/src/features/service-requests/services/requests-api.js`, `hooks/usePatientRequests.js`, `lib/offer-display.mjs` — identity/envelope checks, AbortSignal, formatting, error mapping, polling and invalidation.
- `web/src/features/service-catalog/components/ServiceProvidersView.jsx` — uses returned request ID after public request creation.
- `web/src/features/patient/{api/adapters.js,hooks/usePatientData.js,lib/dashboard.js}` — current selectable offer counts and data refresh.
- `web/src/features/booking/components/{ProviderMarketplace,BookingNotifications}.jsx` and `web/src/app/[locale]/(provider)/provider/requests/page.js` — private offer status and precise notification destination.
- `web/src/messages/{ar,en}/patient.json` — new patient.offers keys in existing next-intl architecture. No new theme provider.

## 5. Actual API contracts
All paths below are mounted Client API paths, not Next.js rewrite paths. Protected patient routes have authenticate + authorizeRoles("patient"); marketplace routes have authenticate + authorizeRoles("provider").

| Method / endpoint | Purpose | Implementation |
|---|---|---|
| POST /api/requests | Existing public service request creation | Reuse; link returned ID |
| GET /api/requests | Own requests, status and pagination | Enhanced current offer counts and selection summary |
| GET /api/requests/:id | Own request details | Enhanced assignment and closure fields |
| GET /api/requests/:id/offers | Own offers and selection state | Enhanced privacy projection and current eligibility |
| GET /api/requests/:id/offers/:offerId | Exact offer for owned request | New read endpoint, same service projection |
| POST /api/requests/:id/select | Select one offer | Existing transactional workflow strengthened |
| POST /api/requests/:id/cancel | Existing request cancellation | Conditional transaction and closure of sent offers |
| GET /api/marketplace/requests | Provider eligible requests | Excludes assigned requests and unavailable services |
| GET /api/marketplace/requests/:id | Eligible detail | Rechecks eligibility and assignment |
| POST /api/marketplace/requests/:id/apply | Provider offer submission | Existing transaction, reinforced availability and notifications |
| GET /api/marketplace/applications | Own historical offers | Request status projection and refresh |
| GET /api/marketplace/applications/:id | Own exact offer | Reused by notification route |
| GET /api/bookings/:id | Existing patient booking detail | Link only, no new booking lifecycle |
| GET /api/provider/bookings/:id | Existing provider booking detail | Link only |
| GET /api/notifications | Existing recipient-scoped notifications | Reused |

Selection request body: `{ "offerId": "<existing offer ObjectId>" }`. Success envelope: `{success:true,data:{booking,request:{id,status:"assigned",assignedOfferId,selectedProviderId,bookingId,assignedAt,preferredTime,proposedAt,acceptingOffers:false},replayed}}`. New selection HTTP 201; same-winner retry HTTP 200. Invalid ID/missing offer 400, unauthorized access subject to auth middleware, wrong owner/offer 404, stale/invalid/conflicting state 409, non-transaction-capable MongoDB 503. These are code-derived contracts, not captured live responses. GET offers returns `{success:true,data:{request,offers}}`; individual detail returns `{success:true,data:{offer}}`.

## 6. Database models and collections
No schema, index definition, collection, dependency version or financial rule changes. Existing PatientRequest references `assignedOfferId`, `assignedBookingId`, `assignedAt`; Offer retains `acceptedAt` and `closedAt`; Booking references request, offer, provider, patient, catalog and actual proposed schedule. Existing one-accepted-offer and one-booking-per-request partial unique indexes, and provider/request unique relationship, are preserved. Actual index deployment is not verified. Shared Admin request reader uses `Patient_Requests`, `offers`, `bookings`. No live database record has been modified.

## 7. Provider comparison
`offerSelectionSnapshots()` batches ProviderProfile, Profession, User, ServiceCatalog and ServiceAccess reads. Eligibility is checked by exact provider/catalog pair, not by unrelated approval. Public profile projection includes name, photo, title, experience, education degree/institution/year, certification name/issuer, rating summary where supported and current approved service. Private documents, phone, email and internal review notes are not projected. Historical offers retain their actual quote, message, schedule, duration and status. Cards show explicit availability, responsive comparison and links to existing public profiles for full reviews. All offers are currently retrieved per request; large-list pagination/performance needs measurement.

## 8. Provider selection workflow
`selectOffer()` verifies authenticated ownership, public/open/unexpired/unassigned request, same-request offer, `sent` non-counter offer, future appointment, exact provider identity, active approved provider, live service, approved service access, geographic coverage and availability. The request's original preferredTime is never overwritten. Existing supported offer quote and currency are used; no payment or commission changes. UI confirms selection explicitly and only shows success after a validated API response.

## 9. Atomic selection and concurrency
The existing transaction now uses `session.withTransaction()` with conditional request and offer writes. Apply and cancel also contend on the same request write, preventing a late offer or cancellation from silently invalidating selection. A repeated same-winner request returns the persisted booking without duplicate notifications; a different winner conflicts. Booking creation, references, offer transitions and notification writes participate in the same transaction. A transaction failure rolls back these changes; standalone MongoDB is rejected instead of using an unsafe fallback. Isolated transaction doubles test serialization and rollback; true replica-set concurrency and installed indexes remain BLOCKED. Eligibility is a transaction snapshot, not a guarantee against all simultaneous Admin revocations or cross-request appointment overlap.

## 10. Other-offer closure
Uses existing `sent -> accepted` winner and `sent -> closed` competing states. Request goes `open -> assigned`; no offer is physically deleted and no new state enum is introduced. Already terminal offers remain unchanged. Marketplace feed excludes assigned requests; own historical applications retain original schedule and outcome. The expired parent request is projected as expired without inventing a persisted offer status.

## 11. Notifications and cross-feature synchronization
`notification.service.js` supports an optional session. Transactional notification errors propagate; legacy unrelated calls keep their existing best-effort behavior. Offer submission notifies the patient and submitting provider with correct references. Selection writes patient/winner booking notifications and loser offer-specific notifications within the transaction. Patient received-offer links go to `/patient/requests/:id`; provider own-offer links go to `/provider/requests?offer=:id`; confirmed booking links go to `/patient/bookings/:id` and `/provider/visits/:id`. The provider page opens only the authenticated provider's offer using the existing owner-scoped endpoint. Query invalidation and active polling synchronize request, offer, dashboard, booking and schedule views; this is eventual refresh, not instantaneous push. Existing post-commit conversation setup remains idempotent and is retried on selection replay. Existing domain event remains best effort, not a new durable outbox.

## 12. Security and ownership
Authenticated role guards and server-side owner filters are authoritative. Exact request/offer relationships and provider/service approval are enforced. No private Admin document or provider contact field is added to the offer API. Browser payload cannot assign provider identity or mutate status directly. Tests cover other-patient access, wrong offer, invalid eligibility, same-winner retries and competing-provider privacy using service/model doubles. Live IDOR and Admin authorization checks remain unverified.

## 13. Feature 09 handoff
The existing architecture creates an initial `confirmed` booking during selection; retaining that contract is an explicit compatibility decision allowed by the Feature 08 brief. The booking records the winning provider, selected offer and proposed `availableAt` as `scheduledAt`. Both parties can follow their existing booking routes. Provider Schedule uses `preferredTime.from` for open requests and `scheduledAt` for existing bookings. Selection does not automatically open chat; no new booking lifecycle, rescheduling, cancellation management, financial or direct-booking feature is implemented. Existing conversation/domain-event integration is retained. Feature 09 is NOT STARTED.

## 14. Executed tests and evidence
| Command (working directory) | Result | Evidence |
|---|---|---|
| `node --test tests/*.test.cjs tests/*.test.js` (api) | 104 passed, 0 failed | backend-all.log |
| `node --test $(find tests -name '*.test.mjs' ! -name '*query-runtime*' | sort)` (web) | 99 passed, 0 failed | frontend-all.log |
| `npm run test:selection` (api) | 10 passed | backend-selection.log |
| `npm run test:selection` (web) | 4 passed | frontend-selection.log |
| `npm run test:localization` (web) | 6 passed, included in 99 | localization.log |
| `node feature08-evidence/check-source.cjs` (root) | 939 files parsed; 3,782 local imports; no errors | static-check.log |
| `npm run test:query-runtime` (web) | Failed to load missing TanStack dependency; BLOCKED | query-runtime.log |
| `npm run test:r2` (adminapi) | Failed to load dotenv; BLOCKED | admin-r2.log |
| `env -u TEST_MONGO_URI -u TEST_R2_ENABLED node --test tests/marketplace-feature04-live.integration.cjs tests/booking-local.integration.cjs tests/client-http.integration.cjs` (api) | 3 skipped, no isolated replica set | live-integration.log |
| `env -u TABIBI_PATIENT_STATE -u TABIBI_TEST_REQUEST_ID python web/tests/patient-selection-browser.py` (root) | BLOCKED, missing test state and request ID | browser.log |

Total 203 unique selected isolated tests passed (104 + 99), including 14 new tests; separate reruns are not counted twice. Existing tests' doubles were updated for new legitimate eligibility dependencies. Unit/service tests use mocks/model doubles; no real API or MongoDB persistence is claimed. Scanner: 1,234 literal/conditional key occurrences, 351 frontend source files, 128 dynamic call sites; no static missing-key failure. This is not an exhaustive runtime localization check or true typecheck. Integration scripts were extended for actual local HTTP selection, three providers, concurrency, replay and notifications, but skipped here. Browser script checks both locales and three viewport sizes with real authenticated state; not executed against a page.

## 15. Build, lint, type checks and runtime
`npm ci --offline --ignore-scripts --no-audit --no-fund` in all four packages failed ENOTCACHED; web online retry timed out (exit 124). Client `npm run build` and `npm run lint` failed missing next/eslint (127). Global tsc on jsconfig failed missing estree/json-schema/json5 (TS2688). Adminweb build/typecheck failed missing vite/client and node definitions; eslint missing. Client API prerequisites failed missing express. Admin R2 test failed missing dotenv. Actual TanStack runtime failed missing @tanstack/react-query. Local Node 22.16.0 is below some Admin dependency engine requirements (including ^22.22.2 || ^24.15.0 || >=26.0.0); use a compatible Node release, preserving lockfiles. No server was started with production credentials, no screenshots captured. Logs in `feature08-evidence/` show exact outcomes. All runtime checks remain BLOCKED, not passed.

## 16. Remaining issues / acceptance
- Real Client/Admin/MongoDB/R2 and browser end-to-end acceptance, production build, lint, typecheck, accessibility and performance remain BLOCKED. No evidence that every API works live.
- Prior Feature 01 dedicated patient profile enhancement and landing-page branch integration were not separately completed. Existing partial functionality is preserved. Direct booking and unsupported offer withdrawal/modification are not silently simulated. Feature 07 previously documented some missing filters and unsupported operations.
- Full financial, booking lifecycle, chat and notification enhancements belong to later tasks. Current in-app notification navigation and persisted selection notifications are implemented only within this scope.
- Live appointment overlap, post-commit event durability and dynamic i18n coverage remain unverified; do not treat the test count as full application acceptance.
- All four apps included. Admin source unchanged; integration relies on shared records and existing approval contract. No Git commit/push or database migration performed.

| Acceptance | Status |
|---|---|
| Selected isolated tests / syntax and local import scan | VERIFIED — PASSED |
| Feature 08 source implementation | IMPLEMENTED — NOT VERIFIED |
| Cross-feature source wiring | IMPLEMENTED — NOT VERIFIED |
| Real MongoDB concurrency/persistence, Admin, role/browser acceptance | BLOCKED |
| Production readiness | BLOCKED |
| Feature 09 | NOT STARTED |
