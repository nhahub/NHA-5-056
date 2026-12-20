# Tabibi Go — Final release gate register

This candidate is based on T14I.5. It is **not accepted for production**. Do not use live patient records or actual payment credentials. No device-side testing is required at this checkpoint. The eventual acceptance run must use isolated synthetic fixtures and separate development storage.

## Ordered task register

| Task | Scope | Candidate evidence / remaining gate |
|---|---|---|
| T15 | Admin login | Focus, spacing, reduced motion adjustments; browser RTL and mobile MFA still required. |
| T16 | Service application review | Responsive detail layout; live review transitions required. |
| T17 | Review screens | Responsive header/tabs; verify all filters and review actions in browser. |
| T18 | Language switch | Removed duplicate page controls on Services and Practical Assessments; global switch retained. |
| T19 | Patient/provider search | Input alignment and icon spacing; actual Arabic/English search must be verified. |
| T20 | Categories | Shared image field and thumbnails; actual catalog R2 upload pending. |
| T20A | Service and category media | Authenticated image route, isolated public bucket, bounded re-encoding, API propagation; live cloud and native pinned Sharp gate pending. |
| T21 | Verification documents | Conditional back-ID presentation and resubmission copy; existing approval contract unchanged. |
| T22 | Patient sidebar | Scrollable expanded/collapsed navigation; submenu accessed by expanding sidebar. |
| T23 | Provider sidebar | Scrollable nav and collapsed accessible labels. |
| T24 | Patient dashboard | Responsive search/header and completion panel; render tests pending. |
| T25 | Patient forms | Independent accessible collapsible sections, mounted drafts retained; browser form and focus checks pending. |
| T26 | Provider service applications | Compact grid and shared service image; existing assessment logic preserved. |
| T27 | UI consistency | Targeted avatar, theme and imagery improvements. Whole-platform visual audit remains pending. |
| T27A | Requests/offers | Compact responsive cards and existing animated detail sheets; real booking/selection test required. |
| T27B | Profile images | Additional authorized admin patient/provider and client visit/chat surfaces; privacy rules and fallback initials retained; exhaustive visual audit pending. |
| T27C | Finance | Existing simulation journal retained; validated filters and withdrawal guard; real ledger reconciliation pending. No real-money integration. |
| T28 | Unit tests | Existing regression runner and new targeted tests executed. |
| T29 | API tests | Model-double suites and HTTP AI integration executed; full running APIs pending. |
| T30 | Database integrity | Existing transaction harness; live Mongo replica-set and migration pending. |
| T31 | Staff permissions | Existing targeted regression and image-route source guard; authenticated E2E pending. |
| T32 | Exams/interviews | Existing source regression coverage; complete workflow pending. |
| T33 | Service create/publish | Existing checks + new image field/route tests; real catalog CRUD pending. |
| T34 | Integration | AI loopback passed; complete cross-app data/storage integration pending. |
| T35 | E2E | Existing guarded harness; full physical mobile and browser journeys pending. |
| T36 | Security | Targeted validation and existing regression; live IDOR, upload and penetration checks pending. |
| T37 | Community regression | Existing suite rerun; no Community source changes. Live regression pending. |
| T38 | Existing features regression | Available suites rerun; full workflow acceptance pending. |
| T39 | Arabic/English | Targeted bilingual UI changes; all rendered translations still require checking. |
| T40 | RTL/LTR | Direction-aware sheets and spacing; browser visual matrix pending. |
| T41 | Dark/light | Shared provider transition, reduced motion; real browser test pending. |
| T42 | Responsive | Responsive layout source changes; real viewport matrix pending. |
| T43 | Production builds | Blocked until exact dependencies and compatible Node installed. |
| T44 | Performance | Bounded catalog upload processing, resized images; measured load and profiling pending. |
| T45 | Delivery | Candidate package and central entry point supplied; final release decision remains blocked. |

## Catalog image configuration (isolated public illustrations only)

Use a separate R2 bucket for public catalog illustrations, **not** the existing private verification or Community buckets. Keep the following Admin API variables private: `CATALOG_MEDIA_R2_ENDPOINT`, `CATALOG_MEDIA_R2_BUCKET`, `CATALOG_MEDIA_R2_ACCESS_KEY_ID`, `CATALOG_MEDIA_R2_SECRET_ACCESS_KEY`, `CATALOG_MEDIA_PUBLIC_URL`. `R2_BUCKET` must identify the private evidence bucket, and the catalog access key must differ from the private evidence credential. If `COMMUNITY_R2_BUCKET` is configured in Admin API, it is also checked for separation. Set HTTPS public origin to a bucket-specific host; verify bucket policy and credentials externally. Do not configure public access for any patient or provider evidence bucket.

The upload is optional. Owners/super-admins with services permission can upload static JPEG/PNG/WebP up to 5 MiB. Sharp limits decoded input to 16 megapixels, re-encodes to WebP up to 1200 × 900 and removes metadata by default. An image becomes public immediately on upload, before item save. Unreferenced images from abandoned edits may remain: do not delete automatically. Inventory catalog image URLs against both service and category references, backups and retained historical references before separately approving cleanup. Existing URL input remains available. Category art is a fallback where no service-specific image exists. Image publication does not approve a service or provider.

## Central entry point

From a separate extracted test copy, with no real `.env` files, Node 22.22.2+ within 22.x, and appropriate Python dependencies:

```powershell
node scripts/run-final-acceptance.cjs --plan
node scripts/run-final-acceptance.cjs --run --install
```

The latter uses existing release gates for install, regression, lint/builds and component tests. For explicitly disposable loopback MongoDB replica set and Redis only, follow `docs/verification/` live-validation documentation and add `--local-services` with configured test ports. The runner intentionally returns nonzero until the remaining live acceptance gates are closed. It does not start production, configure cloud buckets, or replace the physical camera test. A plan-only exit 0 is not a release pass.

## Full A–Z test matrix after source implementation

Use synthetic accounts and an isolated DB and buckets. Record actual results, screenshots/logs without secrets, and commit/archive identifiers. Stop on critical failure and retain reproduction details.

1. Admin login, MFA enrollment and sign-in, wrong credentials, inactivity, logout, role permissions and owner/staff rules, audit log correctness.
2. Admin profession, dynamic verification requirements, category image and service image create/edit/replace/remove, optional empty image, draft/publication, invalid file type/size, unauthorized upload, malformed bytes, CDN availability, correct patient/provider rendering and category fallback. Test failed upload, abandoned draft and separate bucket isolation.
3. Provider onboarding, mobile QR and secure photo capture, consent and withdrawal, bulk documents, OCR, Face Matching/anti-spoofing, resubmission, review, interview, professional approval, service application, assessment, approval/revocation. Re-test with stopped AI, Redis, malware scanner and expired QR. No false automatic approval.
4. Patient registration, draft/skip, national ID fronts/backs, phone camera, direct and QR capture, fallback, AI review, selective resubmission, Admin approval/rejection. Unverified account blocked from all booking/request creation routes even when directly calling API.
5. Public discovery, community guest view and authenticated engagement, verified provider publishing, reported post moderation, notification and carousel, cache and queue separation. Check permissions and storage isolation.
6. Patient open/direct request, eligible provider list, compact cards, drawer focus/Escape/scroll and full content, offer creation, patient comparison, selection race, payment simulator success and failures, appointment, visit states, authorized chat/read receipts, notification, complaint and review. Test provider availability, cancellation/refund and concurrent attempts.
7. Finance journal: reconcile amounts in integer minor units against booking/payment IDs and provider balances, including pending/settled/withdrawn/refunded totals, failed payments, duplicates, partial exceptions and legacy credits separated. Invalid filter must return 400, not unfiltered data. Verify authorization.
8. Avatar privacy: legitimate users see available photos, expired/deleted/broken URLs fall back, unauthorized accounts cannot fetch protected patient profile photos. Never expose identity-document or storage keys through public APIs.
9. UI matrix: 360, 390, 768, 1024, 1440 px; Arabic RTL/English LTR, light/dark/system themes, reduced-motion, long strings, keyboard and screen reader, zoom, sidebar scrolling and dropdown interactions. Verify no overflow or lost draft values.
10. Operational and security gates: dependency audit, build/lint/typecheck, real transaction and migration verification, least privilege, CORS/TLS, private R2 authorization, file scan, replay and IDOR, retries and rate limits, full real-model validation, retention policy and consent, load tests with queue saturation and concurrent requests while checking booking and Community latency. No claims of measured performance or legal compliance until evidence exists.

**Release decision:** not yet approved. Passing a synthetic suite or source check is not a replacement for a live end-to-end pass. No final release can be declared until the full evidence register is complete.
