# Task 13.1 — Identity model integration and acceptance preparation

Baseline: `Tabibi-Go-V2-Task-12-Camera-Verification.zip`. This change keeps the same-device camera and QR flow, patient consent, private evidence storage, AI worker, and manual staff approval. No client UI, assets, environment files or dependency versions changed. This is not certification of biometric accuracy or live deployment.

## What was found and fixed

The existing submission service validates the selfie capture session when required, verifies owner-scoped private R2 document references and evidence digests, and creates the queued AI state only when the AI feature is enabled and the patient explicitly opts in. The worker downloads digest-checked evidence and calls `/v1/identity`; the Admin projection sanitizes the advisory checks. Existing worker/reviewer leases and manual approval rules remain unchanged. This is source inspection plus targeted tests, not a real storage/queue/browser journey.

Changes to `engine.py` and `rules.py`:

- Enabled face/OCR checks report `unavailable` for invalid required input, not the misleading disabled state `not_checked`.
- Face and passive anti-spoof result values must be booleans (including NumPy booleans). A nonempty string such as `"false"` no longer becomes a pass.
- OCR result text must be a list/tuple of strings; blank lines do not count as successful OCR. Malformed output fails safely without exposing raw output.
- An unreadable supplied ID back image now forces `manual_review`, aligning the Python recommendation with the existing Node and Admin sanitizers.

Existing DeepFace Facenet, PaddleOCR Arabic adapter, OpenCV quality heuristics and thresholds were not changed. No new model packages or weights are bundled. Neither active liveness nor ID issuer authenticity is implemented. Passive anti-spoofing and camera capture do not prove live presence. AI is advisory only; even `prechecks_passed` does not approve a patient.

## Run isolated checks

Use an isolated test copy, preserve your original `apps/client/web/public` and `.env` files, and never point tests at live patient records. From the project root:

```powershell
python scripts/verification/check-python-dependencies.py --models
python scripts/verification/identity-model-acceptance.test.py
node --test scripts/verification/ai-http.integration.cjs apps/client/api/tests/verification-ai.test.cjs apps/client/api/tests/patient-capture-t14b05.test.cjs apps/client/api/tests/patient-verification-t14b.test.cjs apps/client/web/tests/patient-same-device-task12.test.mjs apps/admin/api/tests/patient-ai-review.test.js
Push-Location apps/ai/verification
python -m unittest discover -s tests -v
Pop-Location
```

The Python unit suite uses synthetic image patterns for quality and mocked model responses in new model contract tests. The Node HTTP integration uses a real local Python HTTP service with face/OCR models deliberately disabled; only evidence storage retrieval is simulated. Passing these tests is not evidence of model accuracy.

## Real models — outstanding acceptance

Follow `T14B.12-AI-Setup.md` for the existing isolated deployment procedure. Use Python 3.11 and review the exact model package pins, transitive dependencies, approved weight sources and licences. Build the existing model image on a machine with internet access:

```powershell
docker build --build-arg INSTALL_MODELS=true -t tabibi-verification-ai:models apps/ai/verification
```

Use a separate test container, bound to loopback on an unused port, with `AI_FACE_ENABLED=true`, `AI_OCR_ENABLED=true`, and a private `VERIFICATION_AI_SECRET` of at least 32 characters. Before processing any consented identity test material, verify approved weights are present, prevent external network egress, inspect library telemetry/logging/caches, and review privacy requirements. Do not expose the AI service publicly. Do not use real patients for this test. Use an isolated set of lawfully obtained, independently labelled, consented test fixtures; no such fixtures are included.

The new `identity-model-acceptance.py` sends requests only to the loopback AI service, refuses redirects and proxies, reads fixture images only from a folder outside the repository, and prints only fixed case labels and outcomes. It requires explicit opt-in and the service secret. The service may have its own library logging; the runner cannot guarantee that external libraries are private. Do not commit the fixture manifest or images.

Create `fixtures.json` **outside the repository**, with four labelled cases, each containing `front`, `selfie`, `fullName`, `birthDate` and optionally `back`. Image paths must refer to files within the same external fixture directory. Use the correct independently established ground truth for each case; values below are fictional placeholders to replace locally. For example:

```json
{
  "genuine_match": {"front":"id-front.png","back":"id-back.png","selfie":"genuine.png","fullName":"Test Person","birthDate":"1999-01-01"},
  "different_person": {"front":"id-front.png","selfie":"different.png","fullName":"Test Person","birthDate":"1999-01-01"},
  "presentation_attack": {"front":"id-front.png","selfie":"presentation.png","fullName":"Test Person","birthDate":"1999-01-01"},
  "arabic_identity_mismatch": {"front":"arabic-test-front.png","selfie":"genuine.png","fullName":"Different Test Name","birthDate":"2000-01-01"}
}
```

The genuine fixture should have readable Arabic ID text and portrait of the same consenting adult as the selfie. The negative fixtures need separately established ground truth. For the Arabic mismatch fixture use incorrect asserted name and date. Do not interpret an unavailable model as a successful negative result. When the AI service is running with both flags enabled, set the local test environment variables `TABIBI_AI_MODEL_ACCEPTANCE=isolated-consented-fixtures` and `VERIFICATION_AI_SECRET` (same secret as the test service; set privately). Then run:

```powershell
python scripts/verification/identity-model-acceptance.py --manifest "D:\IsolatedAI\fixtures.json" --port 8002
```

`/health` indicates process liveness and configuration, not proof of model readiness. This runner checks four labelled HTTP fixture cases, not a representative validation cohort; it does not test MongoDB, R2, Redis, BullMQ, browser capture, or the Admin UI. For a production accuracy assessment, use a representative consented test cohort, independently labelled ground truth, report false-match/false-nonmatch, passive presentation-attack error rates, Arabic OCR character/field error rates, and latency/peak memory. Do not tune thresholds on the same evaluation set. Review demographic performance and accessibility. No new accuracy threshold or automatic approval is introduced.

## Next gates

1. Model dependencies, approved weights, real fixture inference and validation of library egress/privacy.
2. Isolated same-device camera → R2 → MongoDB submission → BullMQ → AI HTTP → Admin advisory → manual decision, with both consent and no-consent paths, QR and provider regression, missing model and retry handling.
3. Evaluate active liveness as a separate feature; do not call single-frame passive spoofing active liveness. Keep issuer authenticity unchecked until there is a legitimate issuer verification integration.
4. Task 11.8 production readiness blockers remain: npm lockfile, dependencies, builds, real services and browser E2E.
