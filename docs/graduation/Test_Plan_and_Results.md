# Test Plan & Results

Recorded regression, 56 live acceptance scenarios & release gates

**DEPI 2026 · Task 13 source baseline · release candidate**



## 01. Test strategy, scope and environment

Use evidence levels to prevent false claims of feature or production readiness.

### Scope and levels
Unit/static: validate isolated service rules, frontend contracts and source policies. Integration: test connected service interfaces; label database/storage/queue doubles explicitly. Live acceptance: actual isolated application processes, browser/device and external resources. Model evaluation: independent consented labelled fixtures, approved weights and performance targets. Security/privacy/load acceptance: separate operational approval. No production credentials or patient evidence in this test package.
### Entry criteria
Source hash manifest reviewed; supported Node/Python; corrected and reproducible dependency locks; disposable replica set/Redis/buckets and synthetic accounts; agreed test cases and consent; no actual .env in guarded test checkout. The release runner rejects production mode and secrets-bearing environment files. For live browser/model tests use explicit opt-ins and fixtures specified in source runbooks.
### Exit criteria
All critical workflow and negative security scenarios accepted with actual evidence, dependencies/audit/build complete, model evaluation approved if enabled, reconciliation and performance/security review completed, blockers closed or feature disabled with explicit sign-off. Test pass count alone is not release approval. Record actual date, environment, command, fixture, result and issue for every run. No new live tests executed during this documentation revision.



**Source anchors:**

- `scripts/verification/run-release-gates.cjs`

- `docs/verification/Task-13-Final-Acceptance.md`



## 02. Recorded Task 13 results

These are prior recorded results from the exact source baseline, not new tests in this documentation revision.

| Suite | Passing reported results |
| Client API | 336 |
| Admin API | 122 |
| Client Web | 162 |
| Admin Web static | 14 |
| Python AI | 44 |
| Local AI HTTP | 11 |
| AI model/cohort tools | 14 |
| Active liveness pilot | 5 |
| Additional regression | 118 |
| Total | 826 |
### Interpretation
16 reported results blocked/failing due to missing Node dependencies; total 842, exit 1. Four linked camera-to-AI-to-Admin contract tests ran actual local Python HTTP and synthetic evidence with database/storage/BullMQ doubles and disabled models; no real approval or physical camera. Real enabled-model probe returned unavailable for model-dependent checks because dependencies were absent. The supplied model-accuracy tools are tested as tools, not as accuracy evidence. All production builds/live integrations remain open. The prior 52/52 Community checks printed on original infographic are historical, not added to final regression.



**Source anchors:**

- `docs/verification/Task-13-Final-Acceptance.md`

- `Task13_Evidence.zip`



## 03. Release gates and defect management

Keep status granular: pass, fail, blocked, not run; never convert unrun scenarios to pass.

| Severity | Criteria / response |
| Critical | unauthorized data/financial/identity approval or loss; stop release |
| High | blocked core workflow, model/worker/security gate, nonreproducible build; fix/retest |
| Medium | partial functionality, performance or UX issue; prioritize and agree mitigation |
| Low | minor visual/document issue; track and resolve |
### Defect record
Include ID, requirement, source/build, environment, synthetic fixture, steps, expected, actual, evidence path, severity, owner and retest result. Do not include secrets or private images. Separate a failure from an environment blocker. Keep original logs and version history. Validate change against direct tests and cross-app regression; do not delete tests or files to obtain passing counts.
### Gate ordering
Dependency repair → install/lint/build → isolated regression → real replica-set and Redis tests → private storage/scanner/OAuth/mail acceptance → browser/role workflows → real AI model and privacy acceptance → load/security/operations → final sign-off. Active liveness remains offline unless separately validated and integrated. Use the detailed acceptance matrix in this package. All listed live scenarios start as NOT RUN in this documentation revision, even if analogous mock tests passed earlier.



**Source anchors:**

- `docs/acceptance/BUILD-LIVE-11.7.md`

- `docs/acceptance/DEPENDENCIES-11.6.md`

- `docs/verification/Task-13-Final-Acceptance.md`



## 04. Acceptance scenarios AT-001 to AT-008

Expected outcomes and source-linked live checks.

| ID / Domain | Scenario | Expected outcome |
| AT-001 / Foundation | Install supported Node/Python, verify all manifests and locks | All pins resolve, 4 npm ci succeed, no mismatched root declarations |
| AT-002 / Foundation | Lint/build Client and Admin with isolated config | Both production builds and typechecks exit 0 |
| AT-003 / Foundation | Start core services and check health | Expected ready/alive and correct configured ports |
| AT-004 / Auth | Register patient and provider; verify OTP; login | Correct role/account, no OTP disclosure |
| AT-005 / Auth | Wrong credentials and repeated attempts across replicas | Rate bound/429; no unauthorized session |
| AT-006 / Auth | Reset password while old sessions active | Atomic update; old tokens rejected; retry safe |
| AT-007 / Auth | Google valid and wrong audience; missing config | Only valid configured identity accepted; no auto-link password account |
| AT-008 / Auth | Idle timeout/refresh/logout across tabs | 30-min configured server deadline and revocation honored |
### Evidence to capture
For each case save environment, command or browser action, synthetic record identifiers, observed outcome, timestamp, sanitized logs and reviewer. Initial status: NOT RUN for actual live acceptance. See Acceptance_Matrix.csv for individual source/test anchors.



**Source anchors:**

- `reference/Acceptance_Matrix.csv`



## 05. Acceptance scenarios AT-009 to AT-016

Expected outcomes and source-linked live checks.

| ID / Domain | Scenario | Expected outcome |
| AT-009 / Staff | MFA and denied scope; privileged reauth | Authorized actions only, audit and session state correct |
| AT-010 / Staff | Admin rate limit across two replicas | Shared counter and fail-closed behavior |
| AT-011 / Patient | Incomplete profile or unverified identity attempts request | Booking eligibility false, unauthorized request denied |
| AT-012 / Patient | Upload front/back and valid selfie, submit verification | One pending record, profile/revision updated, owned private evidence |
| AT-013 / Patient | Foreign, duplicate, reused or wrong MIME evidence | Rejected without approval/record corruption |
| AT-014 / Camera | Current-device laptop permission/capture/preview/retake | Same wizard receives owned documentId; tracks stop |
| AT-015 / Camera | Permission denied, no camera, cancel/reissue | Clear recovery, no stale completion or camera leak |
| AT-016 / Camera | Trusted HTTPS QR on physical phone, same account | Owned receipt reflected on laptop; no forced upload bypass |
### Evidence to capture
For each case save environment, command or browser action, synthetic record identifiers, observed outcome, timestamp, sanitized logs and reviewer. Initial status: NOT RUN for actual live acceptance. See Acceptance_Matrix.csv for individual source/test anchors.



**Source anchors:**

- `reference/Acceptance_Matrix.csv`



## 06. Acceptance scenarios AT-017 to AT-024

Expected outcomes and source-linked live checks.

| ID / Domain | Scenario | Expected outcome |
| AT-017 / Camera | Foreign account, expired/replayed capture credentials | Rejected; one-use credential, no unauthorized evidence |
| AT-018 / Patient | Admin pending decision approve/reject, concurrent draft edit | Current revision only; patient status sync; audit |
| AT-019 / Patient | Selective evidence resubmission/assistance if enabled | Only reviewed eligible slots reused; scoped staff help |
| AT-020 / AI | Consent off/withdrawn; model unavailable | No unauthorized processing; manual review, no auto-approval |
| AT-021 / AI | Camera -> R2 -> queue -> real AI -> Admin decision | Same current evidence, sanitized advice, human decision only |
| AT-022 / AI | Real model smoke with labelled fixtures | Expected checks measured; unavailable not counted pass |
| AT-023 / AI | Representative labelled cohort, device and Arabic OCR | Rates/unknowns/latency measured against approved targets |
| AT-024 / AI | Tampered or stale evidence, worker retry/recovery | Digest/revision rejected; no stale advisory approval |
### Evidence to capture
For each case save environment, command or browser action, synthetic record identifiers, observed outcome, timestamp, sanitized logs and reviewer. Initial status: NOT RUN for actual live acceptance. See Acceptance_Matrix.csv for individual source/test anchors.



**Source anchors:**

- `reference/Acceptance_Matrix.csv`



## 07. Acceptance scenarios AT-025 to AT-032

Expected outcomes and source-linked live checks.

| ID / Domain | Scenario | Expected outcome |
| AT-025 / AI | Provider identity and document advisory opt-in | Scope/current revision enforced; no professional/service approval by AI |
| AT-026 / AI | Professional/service document classification and malformed PDF | Bounded processing/manual fallback; no raw OCR or issuer assertion |
| AT-027 / Provider | Professional registration and staff interview/decision | General approval synchronized; no automatic service access |
| AT-028 / Provider | Apply service, document review, practical schedule/result | Specific approved ServiceAccess only after required gates |
| AT-029 / Provider | Practical failure, retake, revoke or wrong service | Unapproved/revoked service not eligible |
| AT-030 / Catalog | Publish/unpublish service and upload catalog image | Public catalog updates; bucket separated; private evidence inaccessible |
| AT-031 / Matching | Rank >500 providers with eligibility, filters and pagination | No fixed truncation; inactive/unapproved excluded; latency measured |
| AT-032 / Marketplace | Public request and multiple eligible offers | Only authorized eligible providers see/offer; valid pricing |
### Evidence to capture
For each case save environment, command or browser action, synthetic record identifiers, observed outcome, timestamp, sanitized logs and reviewer. Initial status: NOT RUN for actual live acceptance. See Acceptance_Matrix.csv for individual source/test anchors.



**Source anchors:**

- `reference/Acceptance_Matrix.csv`



## 08. Acceptance scenarios AT-033 to AT-040

Expected outcomes and source-linked live checks.

| ID / Domain | Scenario | Expected outcome |
| AT-033 / Marketplace | Withdraw and re-offer before selection | Single provider/request row and correct notification/cache |
| AT-034 / Marketplace | Concurrent select two offers | One accepted offer and one booking, other offers closed |
| AT-035 / Marketplace | Direct accept/decline/counter and stale counter | Target only; consistent request/offer snapshot |
| AT-036 / Booking | Time proposal, overlap, visit state progression | Legal server transitions; unauthorized skip denied |
| AT-037 / Payment | Simulation success/decline/insufficient/expiry | Correct status and journal; no real payment |
| AT-038 / Payment | Duplicate payment/settlement/withdraw/refund | Idempotent success, correct pending/available minor-unit balances |
| AT-039 / Finance | Admin top-up, Client commission, repeat key | Canonical balance and ledger agree, no duplicate effect |
| AT-040 / Booking | Concurrent cancellation/payment and expiry | Conditional state and journal consistent, request reopened only if eligible |
### Evidence to capture
For each case save environment, command or browser action, synthetic record identifiers, observed outcome, timestamp, sanitized logs and reviewer. Initial status: NOT RUN for actual live acceptance. See Acceptance_Matrix.csv for individual source/test anchors.



**Source anchors:**

- `reference/Acceptance_Matrix.csv`



## 09. Acceptance scenarios AT-041 to AT-048

Expected outcomes and source-linked live checks.

| ID / Domain | Scenario | Expected outcome |
| AT-041 / Chat | Before/after payment, participant/foreign, retry/read | Access gated; message and unread/delivered receipts consistent |
| AT-042 / Notification | Offer withdraw, review and booking notifications | Correct role/destination, read/unread and no duplicate |
| AT-043 / Feedback | Completed booking review/report, wrong user | Scoped feedback, staff moderation and scanner controls |
| AT-044 / Community | Guest/read, patient interaction, denied publish | Public read; authorized interactions; no patient post |
| AT-045 / Community | Approved provider publication, suspended/unapproved denied | Professional approval checked; service stage not required |
| AT-046 / Community | Post/comments/likes/saves/report and staff moderation | Owned interactions unique; authorized removal/cache refresh |
| AT-047 / Community | Media queue, WebP derivatives, R2 separation | Scoped stage/worker; no private bucket reuse; recovery |
| AT-048 / Community | Redis cache/rate/queue outages and outbox retry | Read fallback as designed; writes fail closed; no duplicate notifications |
### Evidence to capture
For each case save environment, command or browser action, synthetic record identifiers, observed outcome, timestamp, sanitized logs and reviewer. Initial status: NOT RUN for actual live acceptance. See Acceptance_Matrix.csv for individual source/test anchors.



**Source anchors:**

- `reference/Acceptance_Matrix.csv`



## 10. Acceptance scenarios AT-049 to AT-056

Expected outcomes and source-linked live checks.

| ID / Domain | Scenario | Expected outcome |
| AT-049 / Storage | Private evidence signed URL, foreign access, expiry | Authorized read only; no public private files |
| AT-050 / Storage | Oversized/malformed uploads, quota, low disk, ClamAV | Rejected safely; allowed formats remain functional |
| AT-051 / Operations | Worker/DB/Redis interruption and recovery | Readiness 503/recover; no sensitive output; job correctness separately |
| AT-052 / Operations | Two API replicas / worker concurrency | Correct atomic writes, leases, retries, no lost or duplicated effects |
| AT-053 / UX | Arabic/English, RTL/LTR, theme, responsive and a11y | All key role flows visually/keyboard/screen-reader checked |
| AT-054 / Performance | Representative traffic and media/AI job load | Measured p50/p95, memory, DB/Redis pressure, backlog vs approved targets |
| AT-055 / Privacy | Read-only evidence reconciliation, consent/retention review | Authorized inventory, no unintended deletion, approved policy |
| AT-056 / Release | Complete live scenario and sign-off | All critical gates pass or features disabled under approved scope |
### Evidence to capture
For each case save environment, command or browser action, synthetic record identifiers, observed outcome, timestamp, sanitized logs and reviewer. Initial status: NOT RUN for actual live acceptance. See Acceptance_Matrix.csv for individual source/test anchors.



**Source anchors:**

- `reference/Acceptance_Matrix.csv`



## 11. Final sign-off checklist

The documentation package is complete as a candidate; software acceptance remains open.

### Approvals required
- Product owner: approved role and workflow scope, practical assessment, exception policy and demo script.
- Engineering: reproducible dependencies/builds, deployed indexes and transaction behavior, all service integrations.
- QA: positive/negative browser tests, actual role journey, retries and regressions, accessibility/localization.
- AI/privacy: consent, reviewed model weights/licences, model accuracy targets and measured results, retention and manual fallback.
- Operations/security: ingress, IAM/R2, Redis isolation, health/alerts, load, recovery and authorized security review.
### Evidence decision
Recorded Task 13 exit 1 means release is blocked. Do not mark PASS for a live scenario merely because source or mock test exists. Capture independent reviewer and signed decision on actual target deployment. No real payment/biometric certification is claimed. Active liveness pilot must remain offline until separately validated/integrated. Preserve existing files and local public assets; do not use deletion to conceal a failing test.



**Source anchors:**

- `docs/verification/Task-13-Final-Acceptance.md`

