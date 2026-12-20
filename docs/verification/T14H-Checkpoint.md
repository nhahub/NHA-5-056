# T14H — Integration & E2E readiness (partial checkpoint)

Baseline: `Tabibi-Go-V2-T01-T14G-Full-Source.zip`. No application runtime code, lockfile, UI or Community file has been modified. This is an integration test checkpoint, not full E2E or production acceptance.

## Delivered

- `scripts/verification/ai-http.integration.cjs` and `ai-http-fixture.py`: seven new real loopback HTTP tests running the actual FastAPI server, Node transport/response validation, OpenCV quality, text PDF extraction (Linux), document advisory/preflight sanitization, Admin projection and patient eligibility policy. The service uses generated geometric images and a synthetic text PDF; it never calls external services or loads DeepFace/PaddleOCR. Evidence retrieval is simulated with actual SHA-256 checking. HTTP authentication/error cases and private response headers are verified. Neither the Node app server nor the database is running for this suite.
- `scripts/verification/patient-mongo.integration.cjs`: guarded live service-level scenario for isolated local replica set, including two independent APIs' Mongoose models, duplicate submit and competing review, consent withdrawal, audit/notification and state/eligibility assertions. Syntax checked; skipped without opt-in. No claim of successful MongoDB execution.
- `scripts/verification/run-regression.cjs`: one-command repeatable regression runner that refuses app `.env` files, excludes seed/live entry points and returns nonzero on any failure. It uses existing tests and actual loopback AI HTTP tests. No dependency or feature-flag change.
- `T14H-Acceptance-Runbook.md`: controlled live setup, scenarios and acceptance gates for patient/provider/admin, security, data, infrastructure, browser/mobile and existing features.

## Actual validation

Ran the regression runner on Node 22.16.0 and Python 3.13.5, with locally available Python packages (not a freshly resolved pinned deployment environment).

| Suite | Passed / reported |
| --- | ---: |
| Client API | 285 / 294 |
| Admin API | 106 / 112 |
| Client Web | 140 / 141 |
| Admin Web | 12 / 12 |
| Python AI unittest | 22 / 22 |
| Real Node-to-Python loopback HTTP | 7 / 7 |
| **Total** | **572 / 588** |
| Guarded live Mongo integration (separate) | 0 passed, 1 skipped |

All 16 failures report missing dependencies: Client API 7 `mongoose`, 1 `multer`, 1 `sift` (file load); Admin API 5 `mongoose`, 1 `dotenv` (file load); Client Web 1 `@tanstack/react-query` (file load). The runner correctly returned exit 1. Node test counts include module-load failures as failed entries; they are not all individual assertion cases. No claim that these tests will pass after installation; rerun with complete compatible lockfiles. All four new script files passed syntax checks. `T14H-regression-tests.log` and `T14H-mongo-guard.log` contain the actual run. The broad run expands coverage relative to T14G; totals are not cumulative and should not be added to historical results.

## Blockers and release boundary

MongoDB, real BullMQ/Redis, R2, ClamAV, actual app servers, real mobile camera and browser workflows, complete dependency installs, production builds, licensed model weights and real load benchmarks were not exercised here. No actual AI face/anti-spoof/OCR accuracy result; no E2E pass claim. The separate guarded Mongo test remains unvalidated on actual infrastructure. The seven loopback HTTP cases are real transport plus quality/PDF processing, not a full marketplace journey. Existing open privacy/retention, alternate capture, scanned PDF, model calibration, patient selective resubmission and historic migration gates remain. T14H cannot be closed until live acceptance evidence is available; T14I is the final acceptance/fix checkpoint after that. No production or real identity data was contacted.
