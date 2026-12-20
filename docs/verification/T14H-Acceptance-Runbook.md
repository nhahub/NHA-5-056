# T14H — verification integration and end-to-end acceptance runbook

Status: **partial integration checkpoint, not production acceptance**. Use exclusively synthetic accounts and isolated infrastructure; never use real identity documents, actual patient information, existing production Redis, R2 or MongoDB credentials. Do not enable pilot flags in production.

## 1. Reproducible offline and loopback testing

Extract a clean cumulative archive in a separate directory. Keep local `.env` files and private data out of this test copy. Install the four application lockfiles with a supported Node 22.x runtime (see each manifest and locked engines), and use a separate Python 3.11 environment with the AI test requirements. Do not bypass version requirements, change lockfiles or hide failed tests.

```powershell
# From root, in a clean test copy only:
foreach ($dir in @('apps/client/api','apps/admin/api','apps/client/web','apps/admin/web')) {
    Push-Location $dir
    try { npm ci; if ($LASTEXITCODE -ne 0) { throw "Install failed: $dir" } }
    finally { Pop-Location }
}
python -m pip install -r apps/ai/verification/requirements-test.txt
node scripts/verification/run-regression.cjs
```

The regression runner executes existing `*.test.cjs`, `*.test.js`, `*.test.mjs`, Admin `*.check.mjs`, Python unittest, and a new real loopback AI HTTP contract suite. It excludes old live integration and seed entry points, refuses per-app environment files and strips common credential variables from subprocesses. The suite exits nonzero if any suite fails. It is not a build, browser or live database test. The optional Linux PDF test is skipped outside Linux (use the Linux container for that path). Set `TABIBI_TEST_PYTHON` to the absolute Python executable in the approved test environment if necessary. The HTTP fixture launches a real local Uvicorn process with an ephemeral port and secret, synthetic images and PDF in a temporary directory, then cleans up. Models remain disabled; only OpenCV/Pillow and the text PDF path execute. R2 fetch is a test double, not a live bucket.

## 2. Isolated Mongo service integration

The new `patient-mongo.integration.cjs` exercises Client submission and Admin decision services with independent installed Mongoose instances and an actual shared transaction-capable database. It refuses production mode and API `.env` files, accepts only a loopback port and simple replica-set name, generates a unique empty database, and drops only that generated database on cleanup. It creates references to synthetic evidence (no real uploads). It does not test HTTP authentication, role middleware, R2, QR capture or UI. Do not run it against a production tunnel or forwarded port.

Provision a **dedicated local test replica set** with a writable primary, e.g. an isolated development container, on a free port. Keep it loopback-only. Initialize and verify the replica set; use a topology that is actually reachable from the test process. Do not reuse live storage. Then, from the clean test copy:

```powershell
$env:TABIBI_LOCAL_VERIFICATION_TEST='1'
$env:TABIBI_TEST_MONGO_PORT='27017' # replace with your isolated local port
$env:TABIBI_TEST_REPLICA_SET='rs0'
node --test scripts/verification/patient-mongo.integration.cjs
Remove-Item Env:TABIBI_LOCAL_VERIFICATION_TEST
```

The opt-in test covers missing back, foreign evidence, non-camera selfie, duplicate submit race, draft mutation refusal, AI consent withdrawal, competing human review decisions, shared persistence, notification and audit. Without opt-in it is explicitly skipped, not passed. The test source has been syntax-checked, **not exercised with real MongoDB at this checkpoint**. Resolve any observed fixture/schema/transaction differences before acceptance.

## 3. Live infrastructure and browser acceptance (not executed at T14H)

In another isolated pilot copy, follow T14B.12-AI-Setup, T14C, T14D.2, T14F.3 and T14G configuration. Set only intended feature flags. Use separate non-evicting Redis for verification; keep Community data/cache/queue separate. Use a private disposable R2 bucket and separate least-privilege credentials. Configure ClamAV with updated signatures and test limits. Confirm both APIs connect to the same intended isolated database. Do not use production credentials or real identity documents. Start the four apps, single verification worker and internal AI service. Use trusted HTTPS for mobile camera; localhost is not the computer's address from a separate phone. Do not expose private AI/Redis/clamd listeners to the internet. Test on real Android/iOS and desktop browsers in Arabic and English.

| Gate | Scenario | Expected result |
| --- | --- | --- |
| Patient entry | Skip verification, leave and return; complete all profile fields | Draft persists; profile completion does not grant identity approval; browsing/Community remain usable |
| Authorization | Try open/direct requests and booking with unverified user, including direct API calls | No protected creation/booking bypass; verified account remains eligible under existing rules; unsupported routes are recorded, not claimed successful |
| Capture | Issue QR, sign in same account on mobile, permit camera, preview/retake/upload | Desktop receives completion; server-owned capture reference; QR secret not logged or exposed after consumption |
| Capture failures | Wrong account, expired/reused/replaced/cancelled QR, camera denial, interrupted upload, double submit | Refusal or recoverable state; no cross-account disclosure or stale capture commit; alternate manual flow tracked if unavailable |
| Patient review | Front/back/selfie, consent on/off, poor quality; staff with/without permission | Advisory only; authorized human decision changes profile and review together; audit and notification present |
| Provider review | Identity capture and professional documents; interview/service approval | Identity does not grant professional approval, service eligibility or Community posting rights prematurely |
| Smart documents | Bulk upload, wrong/duplicate/missing document, new dynamic type, rules changed mid-draft, text and scanned PDF | Known documents matched conservatively; unknown or unreadable documents manually classified; no automatic professional approval |
| Resubmission | Admin requests replacement; provider replaces one document while others remain approved | Versioned evidence; old advisory ignored; untouched approvals preserved; patient selective resubmission separately validated |
| Concurrency | Two staff review same record; submission and review race; change evidence during AI processing | Only valid transition wins, immutable evidence and no stale result publication; assess cross-service mutations too |
| Privacy | Withdraw consent while queued/inference, expire results, unauthorized document URLs, legacy `/uploads`, signed URL expiry | Advisory removed and stale write rejected; no unrelated user access; document erasure and legal-hold workflow remain separate gates |
| Scanner | Clean synthetic file, sanctioned antivirus test fixture, timeout/down scanner, oversized/invalid file | Required scanner fails closed; no unscanned evidence accepted; cleanup and private storage verified |
| Recovery | AI/Redis unavailable and restart; worker shutdown/lease expiry; R2 timeout; duplicate job delivery | Manual review remains usable; bounded retry, stable IDs, no conflicting result or automatic approval |
| Performance | Load with verification jobs and existing booking/Community actions; cold model start | Record real CPU/RAM, latency, queue depth, errors and recovery; set acceptance thresholds from measurements, not pilot defaults |
| Models | Licensed offline weights, representative consented calibration dataset, Arabic OCR/face/anti-spoof | Measure false accept/reject, model failure and demographic/accessibility effects; no issuer or active-liveness claims without evidence |
| Build & UI | Four builds/lint, actual Client/Admin routes, mobile/desktop, RTL/LTR, accessibility, themes | No broken routes or layouts; valid auth/session; actual browser results recorded |
| Regression | Existing request/offer/booking/payment simulator/chat/finance/catalog/interviews/service access/Community | Old features and permissions continue working; unsupported paths explicitly tracked |

For actual browser coverage, the existing `apps/client/web/tests/browser_smoke.py` and dedicated browser scripts can be run with isolated storage states and test resource IDs; their read-only route checks are not substitutes for the state-changing workflow above. Do not commit storage states or screenshots containing sensitive data. Capture sanitized evidence, actual build output and timings; record passed, failed, skipped and blocked separately. A failure in a mandatory gate blocks final acceptance. Roll back flags rather than bypassing security controls or deleting queues/evidence.

## 4. Acceptance boundary

T14H adds tests and documentation only, leaving all runtime, UI, Community and application dependency files byte-for-byte unchanged. T14I must review the complete evidence, fix genuine failures, and record a release decision. Existing unresolved gates include real camera provenance/active liveness, issuer authenticity, scanned PDF OCR, calibrated model accuracy and licensing, alternate camera flow, selective patient resubmission, historical evidence migration, raw-evidence retention/erasure and legal review. A successful test count does not certify a healthcare platform.
