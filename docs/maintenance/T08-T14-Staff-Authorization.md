# Tabibi Go Community V2 — T08–T14 staff authorization checkpoint

## Scope and decisions
Base: `Tabibi-Go-V2-T01-T07-Full-Source.zip`. No files intentionally deleted. Existing broad grants `providers`, `services`, `community` retain their applicable legacy actions; new narrow permissions do not imply broad permissions. The admin sidebar layout remains unchanged; its links are filtered according to access and the interview workspace is added. No client authentication, provider profile approval or community publishing rules changed.

| Task | Implementation | Evidence |
|---|---|---|
| T08 | Separate community view, reports/dismiss, post delete, comment delete, category create/update/deactivate, lock, SEO and audit grants. Any applicable action implies browse; SEO/audit remain elevated. Category actions audited. | Guard and policy tests |
| T09 | Provider application review scope separate from general provider management and interviews. Document access remains review-only. | Guard tests |
| T10 | Service application review separated from catalog and practical workspace. Assessment overrides/retakes require both review and practical grants. | Guard tests |
| T11 | Practical queue/read/appointment/result scope; reduced response omits application documents and internal notes. | DTO, route and existing service tests |
| T12 | Interview-only workspace; separate read endpoints, existing interview schedule/reschedule/result actions. | Guard tests and existing provider review tests |
| T13 | Bilingual grouped staff permission picker for create/edit. Sidebar layout preserved; access-based navigation. | TS syntax and permission parity checks; visual test pending |
| T14 | Server-authoritative authorization, explicit delegation, rank and existing password reauthentication, compare-and-set staff changes, session revocation, scoped notifications, private/no-store responses and auth-bound RTK cache reset. | Unit/mock route tests; real session/DB integration pending |

## Operating instructions
1. Keep existing `.env`, public assets, media and locally installed dependencies. Apply the cumulative overlay over the original project. It includes Community V2 and maintenance T01–T14.
2. Sign in as Owner (or a super-admin holding the specific grant). In Staff, edit permissions or create a staff account. Select only the required scopes; remove legacy `services`, `providers` or `community` if broad access is not desired. Existing broad grants are deliberately not migrated automatically.
3. For a practical-only employee, select `practical_exams`; they see the practical workspace but not service catalog/document download/manual final approval. For interviews-only, select `interviews`. For general provider review, select `provider_applications`; for service review, select `service_applications`. Each is a workflow-level permission (scheduling and evaluating within the assessment scope are not separate sub-grants). Existing business rules can auto-approve a service upon a passing practical result or reject a provider application after a failed interview. They are not overridden by this patch.
4. For report moderation, select `community_reports` and `community_delete_posts` together if both reviewing and deleting are needed. For category management use `community_categories`; deactivate rather than hard-delete a category. Admins do not acquire community author posting permission.
5. Sensitive staff changes still require the current password. After a permission or role change, sign in again on the affected account. Current permissions are checked by protected requests. RTK query cache is reset on auth-boundary changes; previously downloaded documents cannot be recalled.
6. Super-admins may grant only explicit permissions they hold, not implied legacy grants. Owners can assign all registered permissions. SEO and community audit require an elevated role as well as the grant (owner implicit).

## Test results actually observed
- `staff-permission-isolation.test.js`: 36/36 passing. Real permission helpers, stubbed route pipeline, DTOs, notification policy and mocked staff persistence. The harness verifies denial before protected action/store invocation, not live HTTP or DB execution.
- Targeted combined security / catalog / provider approval / community / notifications suite: 113/113 passing (includes the 36 tests above; not additive).
- All changed JS and TS/TSX files: 41/41 syntax/transpile checks. This is not semantic TypeScript compilation.
- Frontend/backend permission helper parity: 2208/2208 cases (owner/super-admin/admin/guest, empty/single/all grants, known and unknown permission names).
- Full admin API node tests: 64/70. Six blocked by missing `mongoose` or `dotenv`.
- Full client API node tests: 187/201. Fourteen failed during dependency loading (including `mongoose`, `multer` and the seed test dependency).
- Full client web node tests: 135/136. One blocked by `@tanstack/react-query`.
- Static client localization parity passed. Dynamic call sites and admin visual RTL require browser review.
- npm registry connectivity check returned `EAI_AGAIN` (DNS resolution failure). Cannot install dependencies or run real builds, npm audit, browser E2E, live MongoDB/Redis/R2 tests or load/security scans in this environment. No claim of zero vulnerabilities or production readiness.

## Local acceptance gate (test/staging only)
Install dependencies in each of the four applications using `npm ci`; if a pre-existing lockfile is out of sync use the documented V2 lock-sync command and review the diff. Run each app's `npm test` / `npm run build` where available and `npm audit`. Admin API isolated test: `node --test tests/staff-permission-isolation.test.js`. For live checks use staging databases and non-production staff accounts: anonymous requests -> 401; wrong scoped grants -> 403; valid workflow -> success; staff grant removal -> next authenticated request invalidates revoked session; verify same browser switching users never exposes old private records. Check document URL endpoints, mixed community patch requests, direct API calls and role escalation attempts, then validate UI/RTL/mobile. Confirm service and provider review transitions against actual records. Full browser/security/performance validation remains open (T28–T44).

## Next implementation scope
T15–T21 admin login RTL, service application review redesign, duplicated language switcher, provider/patient search spacing, category and provider-documentation UX. T22–T27 client dashboard/sidebar/forms and service application UX. These are not implemented in this checkpoint.
