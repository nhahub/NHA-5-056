# Verification AI: fixes, photo checks with reasons, setup

Date: 2026-12-16, updated 2026-12-17. Scope: `apps/ai/verification`, the patient ID upload check, the provider pre-upload check.

## Required checks (current behaviour, `VERIFICATION_AI_REQUIRED`, on by default)

Every identity photo and document is checked before it is accepted (`apps/client/api/src/verification-ai/gate.js`):

| What | Refused when (the person sees the reasons and replaces the file) |
|---|---|
| Patient / provider ID front and back | photo problem (`too_small`, `too_dark`, `too_bright`, `blurry`, `glare`, `too_far`, `cut_off`), text unreadable, card expired |
| Patient selfie (upload or camera) | `no_face`, `many_faces`, `face_small`, photo problem, face does not match the ID front (`face_not_matched`), photo of a screen or print (`not_live`) |
| Provider document (license, degree, service documents, image or PDF) | photo problem, text unreadable, it is another required document (`wrong_document`), expired |
| Patient submission | birth date or gender in the profile differs from what was read on the card (`birth_mismatch`, `gender_mismatch`), card expired |

- A clean file is saved with its result. Staff see the result in the review screens (patient: AI checks panel; provider: the
  document advisory panel), so the admin review is a short final look.
- After `VERIFICATION_AI_MANUAL_AFTER` (default 3) face mismatches, the selfie goes to staff flagged instead of being refused
  again, so a genuine person with an old ID photo is never stuck.
- The birth date and gender read from the ID front fill the patient profile when it has none yet; a difference is never
  overwritten, it is shown to the patient and stops the submission until it is fixed.
- When the AI service cannot answer (off, busy for long, misconfigured), uploads are refused with "try again in a few
  minutes": nothing reaches staff unchecked. `VERIFICATION_AI_REQUIRED=false` returns to the older optional mode.
- Requests to the AI service go one at a time from each API process and are retried while the service is busy.
- The API prints one line at start saying whether the checks can run. `npm run verification:doctor` (in `apps/client/api`)
  checks every step with synthetic images and says exactly what to fix. It never prints a secret.

The AI service needs all of these in `apps/ai/verification/.env`: `AI_FACE_ENABLED=true`, `AI_OCR_ENABLED=true`,
`AI_DOCUMENT_ENABLED=true`, `AI_PDF_SCAN_ENABLED=true` (provider PDFs), `AI_PRELOAD_MODELS=true`.

The earlier advisory design (below) still applies to the background advisory and to `VERIFICATION_AI_REQUIRED=false`.

## What was wrong (found by running it)

| # | Problem | Effect | Fix |
|---|---|---|---|
| 1 | `paddlex` was not pinned; pip installed 3.8.0, which crashes `paddleocr` 3.0.3 at start-up (`TypeError` in `PaddlePredictorOption`) | OCR never ran | `paddlex==3.0.3` pinned, plus a full lock (`constraints-models.txt`, 160 packages) |
| 2 | `torch` missing from the model requirements; DeepFace anti-spoofing needs it, and the face check and anti-spoof share one block | Face match never produced a result | CPU `torch==2.5.1+cpu` from the official CPU index (Dockerfile) |
| 3 | Three OpenCV packages (deepface, paddlex, retina-face) on two versions writing into one `cv2` folder | Mixed native files, fragile | All three locked to 4.10.0.84 |
| 4 | Every model error was swallowed (`except: pass`) | Broken models looked like "unavailable" forever | Errors logged by type only (no message: it can hold personal data); `GET /ready` reports each model |
| 5 | Patient ID upload read the `/v1/document-advisory` answer (version `t14d-doc-v2`) as `t14d-doc-v1` | With `VERIFICATION_AI_ENABLED=true`, **every** patient ID upload was rejected | Answer read correctly |
| 6 | The ID upload also rejected anything that was not `pass`, including "AI down / OCR off" | An AI outage stopped all patient verifications | Only a clear finding (`review`) stops the upload; otherwise staff review it (same rule at submission) |
| 7 | The upload error response had no `code` (`/documents/upload`) and no reasons (`/documents/proxy-upload`) | The app showed "upload failed" instead of what to fix | `code` and `issues` returned for 4xx |
| 8 | "No face found" was reported as "AI unavailable" | Sent to manual review instead of flagged | Reported as `review` |
| 9 | One photo score for everything: white paper and slightly soft photos rejected, glare / cut-off / too-far missed, no reason given | 70.9% correct on the test set, about 1 in 6 good photos rejected | New explainable checks, below |

## Photo checks with reasons (`image_checks.py`, OpenCV only, ~80 ms a photo)

Reason codes: `too_small`, `too_dark`, `too_bright`, `blurry` (focus or shake), `glare`, `too_far`, `cut_off`.
They are returned as `issues` by `/v1/identity` (per photo), `/v1/document` and `/v1/document-advisory`, passed on by the
Client API, and shown to the person with a specific message (Arabic and English) before upload.

Measured on 302 synthetic photos (two independent sets, `selftest/make_samples.py`, seeds 7 and 99):

| | Old check | New checks |
|---|---|---|
| Correct overall | 70.9% | **97.4%** |
| Good photos accepted (184) | 83% | **100%** |
| Problems caught with the right reason (118) | ~52% | **93%** |

Known limits: glare on white paper is not detected (it cannot be told from the paper without reading the text);
real-world thresholds still need a check on real phone photos (the self-test below, then a small real sample).

Name matching (`rules.name_in_text`): spelling variants (ة/ه, ى/ي, أ/إ/آ, "عبد الله"/"عبدالله"), names split over two card
lines, one wrong letter in words of six letters or more. Short names must match exactly (محمد ≠ محمود, سلمان ≠ سليمان).

## Using what the AI reads (2026-12-17)

The text the AI reads is no longer thrown away. Only values that pass strict checks are used, and a person always
confirms them; anything unsure is left empty for the person to type, as before.

| Read from | Value | Used for |
|---|---|---|
| Front of the national ID | birth date and gender (from the 14-digit number) | Patient: "Read from your card" under the upload, with a one-tap "use the card's details" when the profile differs. Staff: shown beside what the patient entered, a difference highlighted |
| Front of the national ID | the number itself | Never stored. Kept as last 4 digits (shown to staff) and a keyed hash (`NATIONAL_ID_HASH_SECRET`), so staff see "the same ID number was uploaded on another account" |
| Back of the national ID | card expiry date | Patient warned on upload if expired; staff see it; reminder 30 days before and on expiry |
| Provider documents | document number, expiry date | The expiry fills the date field (the provider checks it before upload); the number is shown to compare with the application; reminders 30 and 7 days before and on expiry |

How the number is read (`digits.py`, `ocr_read.py`, `extract.py`): the Arabic OCR model drops the dot-shaped zero, merges
repeated digits and returns lines backwards, so its own digits are never used. Each digit shape is cut out and matched
against templates from several fonts (`digit_templates.npz`, built by `tools/build_digit_templates.py`); ٢ and ٣ need a
second, independent check (count of teeth), ٥ and ٩ must have their hole. An unsure digit keeps both options: the birth
date counts only when exactly one option gives a valid date, the gender only when every option agrees, the full number
only when every digit is sure. The number must also be a valid Egyptian ID (century, real date, age, governorate code).

Measured (wrong values must be 0; an unread value is just typed by the person):

| Test | Read | Wrong |
|---|---|---|
| 300 synthetic cards, 5 fonts, blur, tilt, low light, JPEG (held out) | birth date 93%, gender 98%, full number 80% | **0** |
| Same, fonts never seen by the templates | Noto Naskh 92%, FreeSerif 47% | **0** |
| 152 new sample photos (seed 99) | birth date 52/52, gender 52/52, full number 47/52; licence number 24/24, expiry 12/18 | **0** |

Real Egyptian cards use their own font: run the self-test with your own card (step 3, `--front`) before relying on it.

Privacy: the AI service never logs or keeps text; it returns `fields` only when the Client API asks (`extract`), and only
for a photo that passed the quality check. The Client API keeps birth date, gender, card expiry, last 4 digits and the
hash (`UserDocument.cardRead`), and copies them, plus the count of other accounts, onto the submission
(`PatientVerification.cardRead`, same field names in the Admin API model).

## Setup on Windows (PowerShell, from the project folder)

1. Docker Desktop running. Internet is needed only for the build.
2. Build the models image (downloads a few GB once; the build fails if a model file is missing or altered). The model
   files are fetched in their own step before the code is copied, so after a code change only the last steps run again:
   ```powershell
   docker build --build-arg INSTALL_MODELS=true -t tabibi-verification-ai:models apps/ai/verification
   ```
3. Self-test, offline (prints a report; send it back for tuning):
   ```powershell
   docker run --rm --network none -e AI_FACE_ENABLED=true -e AI_OCR_ENABLED=true -e AI_DOCUMENT_ENABLED=true `
     -v "${PWD}/apps/ai/verification/selftest:/app/selftest:ro" tabibi-verification-ai:models python selftest/run.py
   ```
4. `apps/ai/verification/.env` (copy of `.env.example`): a new random `VERIFICATION_AI_SECRET` (32+ characters),
   `AI_FACE_ENABLED=true`, `AI_OCR_ENABLED=true`, `AI_DOCUMENT_ENABLED=true`, `AI_PRELOAD_MODELS=true`. Then:
   ```powershell
   docker run -d --name tabibi-verification-ai --env-file apps/ai/verification/.env -p 127.0.0.1:8002:8000 tabibi-verification-ai:models
   ```
5. Ready check (wait a minute after start): `GET http://127.0.0.1:8002/ready` with header `Authorization: Bearer <secret>`
   must answer `"ready": true`. `/health` only says the process is alive.
6. `apps/client/api/.env`: `VERIFICATION_AI_ENABLED=true`, `VERIFICATION_AI_URL=http://127.0.0.1:8002`,
   `VERIFICATION_AI_SECRET=<same secret>`, for providers `PROVIDER_DOCUMENT_AI_ENABLED=true`, and a new random
   `NATIONAL_ID_HASH_SECRET` (32+ characters, never changed afterwards). Restart the API.
   This alone turns on the checks before upload (patient ID photos, provider documents).
7. Background checks for staff (after submission) also need Redis and the worker, see `T14B.12-AI-Setup.md`:
   a Redis container on 6383, `VERIFICATION_REDIS_URL=redis://127.0.0.1:6383`, `PROVIDER_DOCUMENT_BACKGROUND_ENABLED=true`,
   and `npm run verification:worker` in `apps/client/api`. Evidence must be in R2 (private storage).

To switch the required checks off: `VERIFICATION_AI_REQUIRED=false` in the Client API (then `VERIFICATION_AI_ENABLED`
decides the older optional mode). Uploads and manual review keep working.

## Verified here

- 2026-12-17: Python 83 tests; Client API 136 (new: card read, expiry reminders); Admin API 141 (new: card read beside
  the profile); Admin web 7 patient tests (new: card-read panel), type check clean. The real Arabic OCR models ran here
  (copied from the built image), so the numbers above are with the real OCR.
- Python: 59 tests (46 existing, 13 new). Client API: 119 verification tests (6 new). Node to Python over HTTP: 11.
- Clean install of the lock in a new Python 3.11 environment: resolves, `pip check` clean, one OpenCV version.
- Face pipeline with the real models: Facenet + MiniFASNet load, a matching pair gives `face_match=pass`, `anti_spoof=pass`
  (10.6 s first call, 2.1 s after, 2 CPU cores); no face gives `review`.
- Patient verification page (Chrome, Arabic light, English dark, phone): a rejected photo shows the specific reasons.

Not run here: the Docker build itself (the self-test, step 3, covers it on your machine). Face accuracy needs real,
consenting people.

## Files

Reading and using the values (2026-12-17):

- `apps/ai/verification`: `digits.py`, `digit_templates.npz`, `ocr_read.py`, `extract.py`, `download_models.py`,
  `tools/build_digit_templates.py`, `tests/test_extract.py`, `tests/fixtures/` (new); `document_intelligence.py`,
  `engine.py`, `main.py`, `Dockerfile`, `selftest/` (samples regenerated with valid ID numbers and dated documents).
- `apps/client/api`: `src/utils/cardRead.js`, `src/services/documentExpiryReminders.service.js`,
  `tests/card-read.test.cjs`, `tests/document-expiry-reminders.test.cjs` (new); `src/document-ai/preflight.js`,
  `src/services/document.service.js`, `src/services/patientVerificationSubmission.service.js`,
  `src/models/UserDocument.js`, `src/models/PatientVerification.js`, both upload controllers, `src/app.js`, `.env.example`.
- `apps/client/web`: `CardReadNotice.jsx` (new), `IdentityVerificationForm.jsx`, `PatientVerificationPage.jsx`,
  `DocumentUploadField.jsx`, `lib/api/documents.js`, `SmartDocumentPanel.jsx`; messages `patient.json`
  (`verification.cardRead`), `provider.json` (`smartDocuments.expiryRead`, `numberRead`).
- `apps/admin/api`: `src/services/patientCardRead.js`, `tests/patient-card-read.test.js` (new);
  `src/models/patientVerificationModel.js`, `src/services/patientVerificationService.js`.
- `apps/admin/web`: `CardReadPanel.tsx`, `CardReadPanel.test.tsx`, `cardFlags.ts` (new); `PatientVerificationDetail.tsx`,
  `PatientVerificationsTable.tsx`, `types/index.ts`.

Photo checks (2026-12-16):

- `apps/ai/verification`: `image_checks.py`, `readiness.py`, `prefetch_models.py`, `constraints-models.txt`, `selftest/` (new);
  `engine.py`, `document_intelligence.py`, `main.py`, `rules.py`, `requirements-models.txt`, `Dockerfile`, `.env.example`;
  `tests/test_photo_checks.py` (new).
- `apps/client/api`: `src/document-ai/preflight.js`, `src/services/document.service.js`,
  `src/services/patientVerificationSubmission.service.js`, `src/controllers/document.controller.js`,
  `src/controllers/documentUpload.controller.js`; `tests/identity-preflight-gate.test.cjs` (new).
- `apps/client/web`: `DocumentUploadField.jsx`, `IdentityVerificationForm.jsx` (patient-profile),
  `SmartDocumentPanel.jsx` (provider); messages `patient.json` (`verification.photoIssues`), `provider.json` (`smartDocuments.issues`).
