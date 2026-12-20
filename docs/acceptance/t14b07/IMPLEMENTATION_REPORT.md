# T14B.06–07 — Patient identity evidence: front/back ID and Admin review

**Baseline:** cumulative T14B.05 archive, no credentials or live records accessed. This is a staged development checkpoint, not release acceptance. The existing four applications and Community remain in place.

## Implemented

- Optional staged rollout of the three-evidence patient workflow: front ID, back ID, selfie, then final review. `PATIENT_ID_BACK_REQUIRED=true` makes back ID mandatory at the API, not merely in the frontend. The existing secure selfie flag is independent. Back ID is an image (JPEG/PNG/WebP); front retains the existing image/PDF compatibility. ID images use the existing authenticated private R2 multipart upload, not the selfie QR protocol.
- Patient stepper, Arabic/English strings, independent front/back upload fields, draft restoration, final review and localized error messages. Back images use their own document type and existing versioned upload path. A distinct React key isolates each upload component state.
- Both API schemas recognize evidence version 2 with a back document ID, server-owned private R2 key and SHA-256 digest. The existing transaction enforces document ownership, active version, scope, document type, private storage, digests, and distinct document IDs/keys/hashes for all evidence. All three evidence references are checked for prior submission and protected against deletion; storage cleanup also checks all three keys. No public storage links added.
- The Admin detail endpoint returns a time-limited back image URL for v2 records and an explicit missing/error state if unavailable. List/decision responses omit storage keys and hashes. The reviewer sees front/back/selfie together in the existing review UI; the approval button requires all required signed URLs to be available. The server rejects incomplete, duplicated or unsupported evidence manifests and retains the identity snapshot check and atomic staff decision. Availability of a URL is not proof that an image was opened or inspected.
- Existing legacy and v1 submissions remain reviewable; v2 is identified from the stored evidence version, not the current rollout flag. Previously verified patients are not downgraded. The read-only database audit recognizes both v1 and v2. No new dependencies, migrations or production configuration changes. Existing booking, professional approval and Community contracts were not changed.

## Enable and validate (isolated development only)

1. Back up the working T14B.05 project. Apply the overlay at its parent directory or use the cumulative source archive, keeping your existing local public assets and environment files. Upgrade both APIs and both web apps together. Do not roll Admin back to a version that cannot read v2 evidence while such rows exist.
2. Use an isolated transaction-capable MongoDB and private R2 bucket; run `scripts/audit-patient-verification.cjs` using its isolated-copy environment guards. Install dependencies from the existing lockfiles. No database changes are made by the audit script.
3. In `apps/client/api/.env` set `PATIENT_ID_BACK_REQUIRED=true` and `PATIENT_CAMERA_CAPTURE_REQUIRED=true` if testing the full secure selfie workflow. Both flags are off by default. Restart Client API, Admin API, Client Web and Admin Web. Use trusted HTTPS reachable from both devices, with matching proxy/cookie/origin settings, and sign in on both devices with the same synthetic patient account.
4. Upload distinct synthetic front/back images and capture a selfie via the existing QR session. Save and reopen the draft, submit, then review from authorized Admin. Verify all three images, approval and rejection, and existing patient booking eligibility. Try missing back, incorrect type, same image, wrong owner, duplicate submission, expired/cancelled QR, and interrupted upload. Check real private R2 access and database transactions, browser and mobile UI, and regression across other roles.
5. Disabling the new flag restores the two-evidence UI for future submissions; existing v2 records must still be reviewed as v2. Previously submitted evidence is immutable; a rejected attempt still requires new evidence for all required slots. Per-document selective resubmission is not implemented in this checkpoint.

## Executed tests (Node 22.16.0)

| Test command / scope | Result |
| --- | ---: |
| Client API patient verification/evidence/capture tests | 36/36 |
| Provider registration/service and Community policy/hardening regression | 67/67 |
| Admin API patient verification and Feature 13 patient regression | 6/11 |
| Client Web profile/new request/localization | 22/22 |
| **Total** | **131/136 passed** |

All five targeted Admin verification tests pass, including new v2 approval/detail coverage. Five unrelated Admin Feature 13 tests failed to load because `mongoose` was absent in this environment; they have not passed and must be rerun with installed dependencies. Changed JS syntax, JSX/TSX/TS parser checks and JSON parsing passed. The tests use model/transaction/storage doubles and static checks; they are not live DB/R2, actual camera/browser, full builds or load tests. Logs included below. No claim of production readiness.

## Remaining

- T14B.08–12: isolated AI service, OCR, face comparison/anti-spoofing, advisory results and integration. No AI model or liveness validation yet. Manual accessible capture alternative, per-document resubmission, complete retention/consent and real device acceptance remain open.
- Provider reuse (T14C), dynamic document intelligence (T14D), unified Admin center (T14E), security/performance/failure recovery and complete E2E (T14F–I) remain.
- Existing historical private-storage risks and broader release blockers remain subject to full acceptance. New uploads retain the existing file-signature and size checks, which do not prove a document is genuine. Do not deploy real patient data until the privacy/security review and actual runtime acceptance are complete.
