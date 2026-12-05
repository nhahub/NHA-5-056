# Test Plan and Results

28 scenario acceptance plan and traceable evidence status.

**DEPI 2026 · NHA-5-056 · Submission candidate**

## Test strategy and evidence

Use isolated test users, a transaction-capable database, private R2 test storage, and the simulator enabled only for development. Record the exact commit, environment, locale, role, input, expected/actual, exit code and sanitized screenshot.

| Historical baseline check | Recorded result |
| --- | --- |
| Client API isolated tests | 152 passed, 0 failed |
| Client Web isolated tests | 112 passed, 1 failed (dependency missing) |
| Admin catalog checks | 5 passed, 0 failed |
| Cross-contract tests | 4 passed, 0 failed |
| Live integration files | 7 skipped; one configuration guard exit 2 |
| Current package static check | 1,014 parsed files, 4,131 local import references; 0 syntax/missing import issues |

The previous baseline also reported blocked dependency-backed builds and Admin R2 tests. The user subsequently reported local startup of all four apps, but the current archive was not run against that environment.

> All 28 scenarios below are planned regression checks; no fresh browser pass is asserted. 279/280 on the original infographic is a historical claim, not the current run.

## Test scenarios 01–07

| ID / area | Action | Expected result |
| --- | --- | --- |
| TC01 / Guest / AR | Open / in clean browser | Arabic landing, RTL, no console errors |
| TC02 / Guest / EN | Switch language and open /en | English, LTR, route preserved |
| TC03 / Guest / media | Open landing; play hero video | All 10 assets resolve, video or reduced-motion fallback |
| TC04 / Guest / catalog | Search by known published service | Real API result, correct title and price |
| TC05 / Guest / location | Search by supported district; invalid input | Correct governorate mapping; clear validation |
| TC06 / Guest / navigation | Open provider/service and auth CTAs | Valid route, no 404 |
| TC07 / Patient auth | Register with demo email; verify OTP | Role and profile accessible only after required verification |

> Current live status for every case on this page: NOT RUN. Use Test_Cases.csv to record actual results and evidence.

## Test scenarios 08–14

| ID / area | Action | Expected result |
| --- | --- | --- |
| TC08 / Session | Log in; refresh; sign out / idle | Session policy respected; protected pages deny after sign-out |
| TC09 / Patient identity | Submit fictional identity docs | Review pending; private access |
| TC10 / Provider registration | Submit general credential application | Review state recorded |
| TC11 / Admin auth | Staff login + MFA | MFA enforced; unauthorized role denied |
| TC12 / Admin approval | Review provider and interview | Only authorized action changes application status |
| TC13 / Service access | Apply for catalog service; assess | Access granted only when requirements met |
| TC14 / Patient request | Create valid request | Request persists and is visible to eligible providers |

> Current live status for every case on this page: NOT RUN. Use Test_Cases.csv to record actual results and evidence.

## Test scenarios 15–21

| ID / area | Action | Expected result |
| --- | --- | --- |
| TC15 / Eligibility | Compare eligible and ineligible providers | Only eligible provider can submit offer |
| TC16 / Offer selection | Submit two valid offers; select one | One selection, pending payment; no duplicate booking |
| TC17 / Test payment success | Use simulator approved card | Confirmed booking and unique journal entry |
| TC18 / Test payment decline | Use decline / insufficient funds test card | No confirmation or duplicate settlement |
| TC19 / Concurrency | Retry selection/payment concurrently | Idempotency / transactional integrity |
| TC20 / Provider visit | Advance permitted visit states | Travel, arrival, in-progress, completion consistent |
| TC21 / Cancellation | Cancel permitted pending/confirmed case | Policy applied; refund if supported; audit trail |

> Current live status for every case on this page: NOT RUN. Use Test_Cases.csv to record actual results and evidence.

## Test scenarios 22–28

| ID / area | Action | Expected result |
| --- | --- | --- |
| TC22 / Chat | Both booking participants exchange message | Messages delivered; unrelated user denied |
| TC23 / Notifications | Trigger supported event; mark read | Correct recipient and unread count |
| TC24 / Feedback | Complete booking; submit review/report | Eligible feedback recorded; staff moderation visible |
| TC25 / Admin oversight | Inspect booking and simulator journal | Consistent states and scoped financial visibility |
| TC26 / Storage / IDOR | Attempt other user private document access | Denied; legacy /uploads exposure remediated before release |
| TC27 / Responsive / theme | Check mobile, desktop, light/dark, AR/EN | No clipping, readable controls and navigation |
| TC28 / Build / regression | Run lint, production builds, unit suites | No new errors; record exit codes and evidence |

> Current live status for every case on this page: NOT RUN. Use Test_Cases.csv to record actual results and evidence.
