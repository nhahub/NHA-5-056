# Feature 12 — Reviews, ratings, reports and complaints

**Status: IMPLEMENTED — NOT VERIFIED.** Source changes and isolated automated tests are delivered; full acceptance is blocked by unavailable dependencies, an isolated Atlas database, R2 and browser execution. No production records were touched.

## 1. Existing functionality discovered
Baseline: `tabibi-go-feature10-chat.zip` (1,430 files). All four applications are present. `api/src/models/Rating.js`, `POST /api/bookings/:id/rating`, public provider reviews and provider aggregate fields already existed. The public review reader excluded rating-only submissions and lacked moderation filtering/distribution. Admin `/reports` is financial reporting; it is not a complaint workflow. No existing user-complaint collection or Admin review moderation was found. Booking ownership, Client authentication, Admin staff permissions, R2 credentials and the Admin append-only audit log are reused. No separate completed Feature 09 or 11 snapshot was present; the existing booking model and routes in Feature 10 are authoritative for this delivery. Earlier work is preserved, not re-certified.

## 2. Ratings
The existing booking rating endpoint uses server-side integer validation (1–5), a maximum 2,000-character optional comment, exact patient ownership, completed booking, non-self review, and matching provider account/profile. The existing unique booking index plus the transactional rating/booking/provider writes prevent duplicate ratings. No patient-supplied provider ID is accepted as authoritative. Cancelled, pending and active bookings cannot receive ratings. No review edits/deletion or provider-to-patient rating introduced.

## 3. Reviews
`ReviewForm` is rendered on the existing PatientBookingDetail after completion. It uses actual provider/service data and five accessible radio inputs, preserves input on failure, shows pending/error/success state, and refreshes booking/catalog queries after a successful response. Existing published-by-default policy is preserved; staff can hide, reject or republish. New reviews include publication timestamp; legacy publication falls back to creation time. No invented tags or fake patient photos/statistics from the reference image.

## 4. Public profile integration
`catalog.service.js` returns only published and legacy (missing visibility) ratings, including rating-only records, with no patient identity fields. Batched booking lookup checks the actual completed booking and matching patient/provider before labeling a review verified. Only public service names are returned. Existing PublicProfile rating header and ProviderCard consumers receive real batch aggregates; `RatingsSection` renders distribution and paginated reviews. `provider-server.js` avoids cross-request caching of profile data. Review list refetches on focus and every 30 seconds while mounted. Open profile header can remain stale until reload; card searches may use previously cached data. No claim of instantaneous moderation propagation.

## 5. Rating aggregation
`ratingSummary.service.js` / `ratingSummaryService.js` group ratings by stars with publication filter. Average rounded to one decimal, count and all five buckets; empty is null average/zero count. Publication/moderation transactions update existing provider ratingAvg/count snapshots. Public cards independently use batched aggregate results. Legacy snapshot sorting/min-rating filters can remain stale until a snapshot is reconciled; no production backfill or schema migration was executed. Legacy ratings are presumed published per previous behavior; pre-existing inconsistent booking relationships should be audited before rollout.

## 6. Admin review moderation
`adminapi/src/routes/feedbackRoutes.js` exposes review search, visibility and star filters, detail, and moderation. Owner or staff granted `feedback` only. Separate permission avoids granting moderation to financial-report staff. Moderation reason required; original stars/comment preserved. History with actor, previous/new visibility and time, plus existing AuditLog. Moderation and aggregate update are transactional. No explicit review-flag linking workflow or policy was found; a dedicated flag queue remains unimplemented. No original submission is overwritten.

## 7. Patient reporting
`ReportForm` on PatientBookingDetail submits a booking-linked report, server-provided categories, required 10–4,000-character description, optional single evidence file. Backend derives reporter and reported identities from authenticated booking ownership. Report reference is persisted Mongo ObjectId. `My reports` and case details display status/history; only requested participant may reply. No arbitrary-user reporting without a booking relationship.

## 8. Provider reporting
The same component on `VisitDetail` supports Provider → Patient, with provider booking ownership and the inverse participant relationship validated on the server. Provider profile/navigation links to My reports and Received reviews; no change to existing registration/service approval or booking transition policy.

## 9. Admin reports management
Separate `/complaints` and `/reviews` Admin routes, not the pre-existing finance reports. `FeedbackPage.tsx` provides totals/status counts, paginated table, search by names or valid reference, category/status/both-role/date filters, sorting, details, evidence downloads and actions. Date filter bounds are UTC (exclusive end); dates display Cairo time. No invented assignment feature: existing support-case assignment policy was absent. UI preserves current Admin styling; Arabic/English via existing Admin locale hook. Nav labels use existing English conventions; browser RTL/accessibility and full localization not verified.

## 10. Case communication
Private embedded case events, separate from booking chat. Admin can reply, add internal notes, request information from reporter or explicitly invite the reported party. Invited party receives only its own audience events, not reporter narrative or attachments. User can reply only when the current case specifically awaits that user; reply moves case back to under review. Client and Admin share the same case collection; refresh/refetch retrieves real data. No notification expansion. Evidence uploads use existing R2 SDK with MIME/extension/signature and 5 MB checks. Server-generated object keys, scoped attachment lookup, 60-second signed download, no keys in case JSON. **The shared R2 bucket must be private, with public access disabled; this has not been checked against the actual deployment.** One optional evidence file per submission/reply; antivirus/content scanning not implemented. Failed validation/version conflict attempts clean newly uploaded objects; ambiguous write failures may leave orphan files (reconciliation needed).

## 11. Report lifecycle
`submitted` → `under_review` or `rejected`; `under_review` → `waiting_for_user` (via information request), `resolved`, `rejected`; `waiting_for_user` → `under_review`, `resolved`, `rejected`; `resolved`/`rejected` → `closed`; `closed` terminal. Every state transition uses server validation. Administrative status changes/replies/notes are written to the case and audit log within the same transaction. User replies use optimistic concurrency on the case; stale conflicts return 409. User projections exclude internal notes and opposite audience messages. Admin may add internal investigation notes even after resolution/closure. Case history is capped at 300 events to bound the document; archival/long-case policy remains open. No direct user-driven status updates.

## 12. Database models and collections
| Collection | Change |
|---|---|
| `ratings` | Existing unique booking constraint preserved; new visibility, publishedAt, moderation metadata/history; same schema in both APIs |
| `userreports` | New collection, same schema in both APIs: participants, roles, booking, category, description, lifecycle, timestamps, private events/evidence metadata; indexes by reporter/date, invited party/date, status/date, booking; optimistic concurrency |
| `bookings` | Existing ratingId updated transactionally; no schema change |
| `providerprofiles` | Existing ratingAvg/ratingCount updated; no schema change |
| `auditlogs` | Existing collection reused for administrative actions, new action/target enum entries |
No database or server merge, no new Mongo database, no production writes. Client startup creates relevant indexes; verify duplicates/index privileges before running. Both APIs need same database, compatible schema versions and replica-set transaction support (Atlas). Preserve existing staff permissions; grant `feedback` explicitly where needed.

## 13. APIs
Client base `/api`:
| Method | Route | Authorization / behavior |
|---|---|---|
| POST | `/bookings/:id/rating` | Patient, own completed booking; JSON stars/comment; 201 |
| GET | `/providers/:id/reviews` | Existing public eligibility; published data, distribution, page/limit |
| GET | `/feedback/categories` | Patient/provider, shared category enum |
| GET | `/feedback/my-reviews` | Provider only; published reviews of own profile |
| GET | `/feedback/reports` | Reporter or explicitly invited user; page/limit |
| POST | `/feedback/reports` | Authenticated booking participant; multipart bookingId/category/description/file; 201 |
| GET | `/feedback/reports/:id` | Authorized audience projection |
| POST | `/feedback/reports/:id/replies` | Requested participant only; multipart text/file |
| GET | `/feedback/reports/:id/evidence/:attachmentId` | Case and attachment audience authorization |
Admin base `/api/v1`, all below require `feedback`:
| Method | Route | Behavior |
|---|---|---|
| GET | `/feedback/reports` | Filters, counts, pagination |
| GET | `/feedback/reports/:id` | Case and associated booking details |
| PATCH | `/feedback/reports/:id` | action/status/audience/text; validated transitions, case and audit |
| GET | `/feedback/reports/:id/evidence/:attachmentId` | Short-lived authorized download |
| GET | `/feedback/reviews` | Search, stars/visibility filters, pagination |
| GET | `/feedback/reviews/:id` | Review and related booking |
| PATCH | `/feedback/reviews/:id` | visibility/reason; moderation and aggregate update |
Client uses existing success/data envelope, public pagination fields; Admin status/data envelope. Unauthorized case access returns 404; conflicts 409; invalid input 400; authenticated but disallowed Admin area 403. Actual HTTP response behavior has not been exercised with running servers.

## 14. Frontend paths
`web/src/features/feedback/{Feedback.jsx,api.js}` and localized patient/provider report list/detail routes plus provider reviews route. Existing booking and visit details, patient account menu, provider sidebar/profile, public profile reviews and catalog hook/transport touched. `common.feedback` and provider navigation keys added in existing en/ar JSON. Admin `adminweb/src/features/feedback/{FeedbackPage.tsx,labels.ts}`, routes, navigation, staff permission editor and enums updated. See `feature12-evidence/file-inventory.json` for every path. The supplied image was used as inspiration for avatar, star selector and review grouping only; existing design tokens used. Actual screen rendering not verified.

## 15. Backend paths
Client `api/src/routes/feedback.routes.js`, `models/UserReport.js`, `models/Rating.js`, `utils/feedbackPolicy.js`, `services/ratingSummary.service.js`, booking/catalog services, public controller and app mounting/index initialization. Admin `adminapi/src/routes/feedbackRoutes.js`, model registration, shared rating/report schemas and policy, rating aggregate service, permission/audit constants, route index. Existing R2 configuration reused; env example comments clarify private bucket. No auth/session rewrite, booking state-machine changes, finance changes, package upgrades or new notifications. Existing booking.rated event retained. Files in the two codebases have identical case/rating schema and policy contents (tested).

## 16. Security results
Isolated service/route tests exercise strict stars, own completed booking, duplicate/rollback simulations, bidirectional report participant derivation, outsider rejection, audience-scoped evidence, internal-note privacy, requested-user-only reply and closure, Admin permission wiring and moderation audit. Tests use model/middleware/storage doubles; they do not establish real security or concurrency in deployed MongoDB. Client role guards and Admin permission middleware are wired in source. Admin Mongoose sanitizeFilter stays enabled, server-created query operators use trusted(). Report URLs are short-lived bearer credentials: keep them out of logs and ensure the bucket itself is private. Written public reviews may contain user-entered PII; moderation is needed and no automatic redaction policy was invented.

## 17. Executed tests
Evidence: `feature12-evidence/*.log` and `.exit` files. Node 22.16.0. Commands and counts:
- Client API `npm run test:feedback`: 17/17 (two test files, includes Admin handlers executed with test doubles).
- Client API `node --test tests/*.test.cjs tests/r2.config.test.js`: 135/135, includes the above 17 (do not double count).
- Client Web `npm run test:feedback`: 3/3; selected regression `NODE_PATH=/opt/nvm/versions/node/v22.16.0/lib/node_modules node --test $(find tests -name '*.test.mjs' ! -name '*query-runtime*' | sort)`: 109/109, includes 3 feedback tests and 6 localization tests.
- Total selected unique tests: 244 passed, 0 failed within these suites. Additional test commands did fail/skip; not all tests green.
- Localization: 1,340 literal/conditional references checked across 369 files (dynamic inventory in log; latest count in log), no missing static keys; 6/6 unit checks. Does not prove rendered Arabic/English.
- Static parser/import-target checks: 969 files / 3,888 local references, no syntax or missing local-target errors. Parser is not type checking; import existence is not export correctness.
- `node --test api/tests/feedback-live.integration.cjs`: SKIPPED (1 opt-in test, no isolated fixture credentials). See handoff for use. Real storage, persistence, role isolation, concurrency and browser checks remain blocked.
- Admin API `npm run test:r2`: failed to start, missing dotenv. Admin Web `npm test`: vitest not found. Client Web `npm run test:query-runtime`: dependency import failed. Logs preserved.

## 18. Build and lint
All four `npm ci --offline --ignore-scripts --no-audit --no-fund` attempts unsuccessful (ENOTCACHED; Admin Web also engine warnings on Node 22.16). Client build/lint `next`/`eslint` not found. Admin Web `npm run build`: TS2688 for vite/client and node; lint eslint not found. Client `tsc --noEmit -p jsconfig.json` exited zero but is not a meaningful full JS check (config does not enable allowJs/checkJs). Both API startup dependency probes failed missing express. No runtime server was started against an unverified database, no browser screenshot, no actual Atlas/R2 or Admin–Client integration results. Preserve lockfiles; install with compatible Node version and network access. Production build not accepted.

## 19. Remaining issues and decisions
- End-to-end acceptance for all four apps, Atlas transaction/index behavior and actual R2 permission tests, responsive browser tests, full type checks and lint are BLOCKED. Run the provided disposable integration test and complete browser/security acceptance before deployment.
- Publish-by-default preserves existing behavior; explicit prepublication policy, review edit/delete, flagged-review linkage/queue, provider response policy remain unapproved/unimplemented. Booking-only complaints, one evidence file per event, no assignment and no unbounded case history are chosen scope/limits. No automatic rating effects from reports. No general complaint chat or notification system added.
- Case evidence requires a private bucket, verified credentials, retention/orphan cleanup and optional malware scanning policy. Legacy aggregates may need reconciliation. Open header/cache may not update until refresh. Real permissions and case communication must be checked with separate authenticated accounts.
- Existing Feature 09 and 11 dedicated enhancements were not available in baseline, and previous features still require actual runtime regression. Feature 13 not started. No Git commit or push. No production readiness claim.
