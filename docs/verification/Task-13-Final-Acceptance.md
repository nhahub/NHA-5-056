# Tabibi Go V2 — Task 13 final AI verification candidate

**Release status: candidate, not production approved.** This is a cumulative project based on Task 13.1 (which includes Task 12 and Task 11.8). No production user records, biometric fixtures, credentials, model weights or external services were used. Existing Patient and Provider flows, private evidence storage, Redis/BullMQ, MongoDB, manual approval, and all original assets' references are preserved. The Client Web `public` folder remains on the owner's machine; merge this project with that folder and the owner's existing local environment configuration, without deleting anything.

## 13.2 — Real model validation

- Re-ran exact dependency preflight: Python 3.13.5 is not the project's required Python 3.11; only 3/13 direct pins matched. DeepFace, TensorFlow, tf-keras, PaddlePaddle and PaddleOCR are absent. Actual enabled-model FastAPI ASGI probe with synthetic images exercised the unmocked import paths; quality passed and face match, passive spoof and OCR returned `unavailable`, recommendation `manual_review`. No real model weights or inference accuracy measured.
- Existing four-fixture acceptance runner retained; added `scripts/verification/identity-cohort-acceptance.py` for a labelled multi-case cohort. It restricts requests to loopback, refuses proxies and redirects, requires explicit opt-in and service secret, validates bounded fixtures outside the repository, and prints aggregate results only. Unavailable checks never count as successful rejections. Reports false passes/reviews among decided cases, unavailable fraction, and request latency p50/p95. These are operational check rates, not calibrated identity accuracy; no thresholds invented. Character-level OCR error rates cannot be computed from the existing sanitized API (which deliberately does not expose raw extracted text). The separate cohort needs representative, independently labelled, consented test material. No fixtures bundled.

Follow `Task-13-Identity-Model-Acceptance.md` for Python 3.11, approved model weights and isolated environment setup. Use its four-case smoke test first. For the larger cohort create an array of objects outside the repository, each with `front`, `selfie`, optionally `back`, `fullName`, `birthDate` and `expected` mapping one or more of `face_match`, `anti_spoof`, `ocr`, `name_match`, `birth_match` to independently established `pass`/`review`. Files must be in the manifest's directory; use a balanced, representative cohort, not production patient records. Before any inference, establish consent, model licensing, network isolation and retention policy. Set `TABIBI_AI_MODEL_ACCEPTANCE=isolated-consented-fixtures` and `VERIFICATION_AI_SECRET` privately (same secret as local isolated AI service). Run:

```powershell
python scripts/verification/check-python-dependencies.py --models
python scripts/verification/identity-model-acceptance.py --manifest "D:\IsolatedAI\fixtures.json" --port 8002
python scripts/verification/identity-cohort-acceptance.py --manifest "D:\IsolatedAI\cohort.json" --port 8002
```

A zero exit code from the cohort runner means measurements were collected with both classes present for every check and no unavailable/invalid results; it is **not** an accuracy pass or release approval. Evaluate measured rates against independently approved targets, by relevant cohorts and devices. Do not use evaluation samples for threshold tuning.

## 13.3 — Linked camera-to-AI-to-Admin test

Added four linked tests to the real local HTTP integration suite. They run production patient capture issue/inspect/upload code (sharp is a test double), submission code, queue delivery logic, worker `processRow`, digest validation, actual Python HTTP service and Admin projection against the same synthetic document IDs. MongoDB, storage and BullMQ are in-memory doubles; face/OCR models deliberately disabled in these tests. The camera image bytes are synthetic fixtures, not a real capture. Results: successful advisory while patient stays pending, no consent/no AI processing, tampered evidence requeued, closed review stops before inference. Owner mismatch and single-use capture are also asserted. The test does not execute an actual Admin approval, browser UI, real R2 uploads, MongoDB transactions or Redis jobs. The existing provider/QR logic is untouched. The existing browser probe was attempted and failed in this environment, while the guarded live same-device and QR tests were blocked by lack of disposable authenticated fixtures. Actual physical camera, browser, cloud and approval acceptance remain open.

## 13.4 — Active liveness experimental design and pilot

Added an offline, standalone OpenCV face-position challenge (`active-liveness-pilot.py`): randomized left/right order, center between steps, three temporally spaced detections per step, single-face requirement, timeout and cancellation; the camera and frames are local and not saved or uploaded. The UI uses English prompts for this development pilot. The thresholds and 30-second timeout are experimental defaults, not calibrated. It is a movement exercise, not a face-identity match, head-pose estimator, replay-resistant PAD, or proof of real presence. A moving photo, replay, virtual camera or generated video may pass. No patient route, capture API, admin decision or existing `active_liveness=not_checked` result was changed. Explicitly not enabled in production. Production active liveness integration requires a consented and validated PAD mechanism, one-time server-bound challenge and evidence integrity, accessibility fallback and review, tested on diverse devices and presentation attacks. Do not convert this pilot output into approval or label it as verified liveness.

Run the prototype on a local test machine with OpenCV and a working display/camera:

```powershell
python scripts/verification/active-liveness-pilot.py --consent
```

Without `--consent` the runner refuses to open the camera. Press Esc to cancel. Five automated tests pass, including a real Haar classifier blank-image negative control and mocked face position sequences. Physical camera test not run.

## Final regression

Run in a clean, isolated extracted copy without production `.env` files:

```powershell
node scripts/verification/run-regression.cjs
```

Final run: **826 passing test results, 16 blocked/failing test results due to missing Node dependencies** (includes file-level runner failures), total 842 reported results. The command exits 1, not green. Python AI 44/44; local HTTP 11/11 including four linked tests; fixture runner 10/10; cohort metrics 4/4; pilot 5/5. Do not sum earlier runs into this total. The tests are not a measure of project readiness or accuracy. Node v22.16.0 and Python 3.13.5 differ from the supported release runtime.

## Outstanding acceptance gates

1. Resolve Client API `ioredis` and `bullmq` lockfile, install pinned dependencies on supported runtime and run all builds, dependency audit and tests. Do not remove libraries or overwrite local `.env` files.
2. Complete actual real-model smoke and accuracy cohort validation, approved weights, privacy review and resource measurements.
3. Run complete actual isolated same-device and QR browser flow, MongoDB, private R2, Redis/BullMQ, verification worker, real AI and Admin review/decision (including no-consent, expired/foreign credentials, retries and rejection/resubmission). Never use production patient data for test runs.
4. Complete validated active liveness integration if required, rather than enabling the offline movement pilot. Manual review remains required.
5. Previous operational, security and load-testing gates from Task 11.8 remain open.

No claim of Production Ready, real model accuracy or live E2E success is made.

## File integrity

Task 13.1 baseline: 1515 files; final: 1521; added 6; modified 2; removed 0. All 1466 original release files retained. Client Web byte-for-byte unchanged versus Task 13.1; no public folder bundled.
