# Tabibi Go AI Identity Verification: Audit and Fix Report

## 1. Executive Summary

The verification implementation uses MongoDB as the durable record, BullMQ/Redis for dispatch, a Node.js worker, a FastAPI AI service, and an admin review interface. The AI integration is advisory and intentionally cannot approve a user by itself.

The confirmed critical frontend/backend gap was that an ID upload could be persisted and presented as a successful upload without a document quality or OCR precheck. This gap is now fixed for patient front/back ID uploads when `VERIFICATION_AI_ENABLED=true`: the document is sent to the existing FastAPI document-advisory endpoint before R2 persistence, and blur, obscured, unreadable, or unavailable results are rejected.

Implementation and static validation are complete for the confirmed gap. Real model inference and live infrastructure end-to-end evidence remain blocked in this environment because PaddleOCR/DeepFace/TensorFlow and the Python runtime dependencies could not be installed successfully, and no isolated live MongoDB/Redis/R2 test configuration was authorized.

## 2. Existing Architecture

### Patient path

1. Patient submits identity evidence in the Next.js patient verification form.
2. `DocumentUploadField` calls the Client API multipart document proxy.
3. `document.service.js` validates document type and size, calculates an evidence SHA-256, writes R2, and persists `UserDocument` metadata in MongoDB.
4. On submission, `patientVerificationSubmission.service.js` creates `PatientVerification` and, with consent, an advisory AI work state.
5. The BullMQ worker downloads evidence, invokes FastAPI `/v1/identity`, sanitizes results, and persists them on `PatientVerification.ai`.
6. The Admin API exposes signed evidence URLs and public advisory checks. Staff approval/rejection is the final decision.

### AI service

- FastAPI service: `apps/ai/verification/main.py`
- Identity inference adapters: `apps/ai/verification/engine.py`
- Decision rules: `apps/ai/verification/rules.py`
- Document advisory: `apps/ai/verification/document_intelligence.py`
- Node worker: `apps/client/api/src/verification-ai/worker.js`

The existing implementation has lazy cached model adapters for DeepFace and PaddleOCR. It does not persist OCR text or facial embeddings. Active liveness and issuer authenticity remain explicitly `not_checked`.

## 3. Confirmed Issues and Severity

| Severity | Confirmed issue | Evidence/source |
|---|---|---|
| Critical | ID upload completion was not connected to document quality or OCR; any heavily obscured image could be persisted and the UI showed upload success | `DocumentUploadField.jsx`, `document.service.js`, `document.controller.js` |
| High | Document-quality checks used only general image heuristics and did not include a dedicated identity-document obstruction gate | `apps/ai/verification/engine.py`, `document_intelligence.py` |
| High | Submission could accept historical/preflight-missing ID documents without a persisted precheck state | `patientVerificationSubmission.service.js`, `UserDocument.js` |
| Medium | Upload UI label could be interpreted as verification success because only a green checkmark was shown | `DocumentUploadField.jsx` |
| Medium | `identity_document_quality` needed explicit colored/dark obstruction and poor-border handling | `apps/ai/verification/engine.py` |
| Low | AI/package execution was not verified on this host | Missing Python runtime dependencies and model packages |

## 4. Implemented Fixes

- Added document-specific quality analysis for:
  - minimum resolution,
  - blur,
  - exposure,
  - high colored-mark coverage,
  - solid-dark obstruction,
  - uniform/missing border regions.
- Replaced the advisory document image-quality call for identity documents with `identity_document_quality`.
- Added `analyzeIdentityDocument()` in the existing Node document preflight module. It uses FastAPI `/v1/document-advisory`, preserving the existing AI service contract.
- Added a patient-ID pre-R2 gate in `saveUserDocumentToR2`. When verification AI is enabled, quality and OCR must both return `pass` before persistence.
- Added `identityPreflight` server-owned metadata to `UserDocument`.
- Submission now fails closed for persisted ID/back documents whose preflight quality or OCR is not `pass`.
- Upload UI now names the green state `Document uploaded`, not verified.
- Upload response and frontend draft now carry preflight status for clear stage separation.
- Added Arabic and English `IDENTITY_DOCUMENT_REJECTED` messages.

## 5. Modified Files

- `apps/ai/verification/engine.py`
- `apps/ai/verification/document_intelligence.py`
- `apps/ai/verification/tests/test_identity_models_task13.py`
- `apps/client/api/src/document-ai/preflight.js`
- `apps/client/api/src/models/UserDocument.js`
- `apps/client/api/src/services/document.service.js`
- `apps/client/api/src/services/patientVerificationSubmission.service.js`
- `apps/client/api/src/controllers/document.controller.js`
- `apps/client/web/src/lib/api/documents.js`
- `apps/client/web/src/features/patient-profile/components/DocumentUploadField.jsx`
- `apps/client/web/src/features/patient-profile/components/IdentityVerificationForm.jsx`
- `apps/client/web/src/features/patient-profile/pages/PatientVerificationPage.jsx`
- `apps/client/web/src/messages/en/patient.json`
- `apps/client/web/src/messages/ar/patient.json`

## 6. Test Execution

| Test name | Input category | Expected | Actual | Result | Evidence |
|---|---|---|---|---|---|
| Verification AI contract | Consent, sanitization, evidence | Fail closed; preserve hashes and secure reads | Passed 7/7 | Pass | Node `test:verification-ai` |
| Patient profile | Profile/identity behavior | Identity safeguards preserved | Passed 17/17 | Pass | Client API patient-profile suite |
| Admin verification | Review, approve/reject, v2 evidence | Complete evidence and stale/changed data fail closed | Passed 6/6 | Pass | Admin `patient-verification-t14b03.test.js` |
| Document/evidence/capture | Document advisory, R2, secure capture | Private evidence and safe capture lifecycle | Passed 24/24 | Pass | Client API document/evidence/capture suites |
| Localization | English/Arabic keys and source calls | Existing keys remain valid; no missing key introduced | Passed | Pass | `npm run test:localization` |
| Next.js production build | Patient verification web code | Compile and generate routes | Passed | Pass | `npm run build` |
| Python syntax | AI modules | All modules compile | Passed | Pass | `python -m compileall` |
| Node syntax | Modified verification services | Valid JavaScript | Passed | Pass | `node --check` |
| Live evidence audit | Real Mongo evidence records | No real database access | Refused | Pass (safety gate) | Script requires isolated `_audit` database |

## 7. Test Categories Not Completed

| Category | Status | Reason |
|---|---|---|
| Real PaddleOCR inference | Blocked | PaddleOCR/model dependencies unavailable; package download stalled |
| Real DeepFace/TensorFlow inference | Blocked | DeepFace/TensorFlow/model dependencies unavailable |
| Same/different-person image cohorts | Not tested | No synthetic biometric fixtures or model runtime |
| Low-resolution/obscured real-image OCR | Partially implemented; runtime not executed | Python dependencies unavailable |
| Live Redis/BullMQ processing | Not tested | No isolated Redis/Mongo/R2 acceptance environment |
| Live patient-to-admin E2E | Not tested | No isolated disposable database or running services |
| Worker interruption/recovery | Existing code inspected; not runtime tested | Infrastructure unavailable |

## 8. Security and Privacy

- AI service authentication is bearer-secret and the worker validates the endpoint and secret shape.
- R2 evidence is private and resolved by signed URLs in the Admin API.
- National ID numbers and OCR text are not intentionally returned.
- Facial embeddings are not returned or persisted.
- Identity upload now requires evidence SHA-256 and server storage.
- The existing AI result contract rejects unknown values and forces authenticity/liveness to `not_checked`.
- The live audit script refuses production databases.

## 9. Remaining Risks

1. The document and identity model dependencies are not installed in this environment.
2. Prechecks depend on `VERIFICATION_AI_ENABLED=true`; if disabled, legacy upload behavior remains intentionally backward-compatible rather than falsely claiming AI validation.
3. Image-quality thresholds are documented heuristics and require calibration against a real synthetic/approved Egyptian-ID corpus.
4. OCR does not expose confidence scores or extracted field data to the admin UI; this should be added only in a privacy-safe way.
5. PaddleOCR's response format varies by version; runtime smoke tests are required.
6. DeepFace's threshold/model response is not yet measured against disposable same/different-person synthetic fixtures.
7. Live queue lease, worker restart, Redis outage, and R2 outage behavior require isolated infrastructure tests.

## 10. Production Readiness Assessment

**Not production-ready until real model/runtime validation and isolated live workflow evidence are complete.**

The confirmed upload-success/verification gap is fixed in source and covered by static/unit/build evidence. The system has fail-closed decision rules, but a production deployment still requires:

- successful Python dependency/model installation,
- real OCR and face-inference smoke tests,
- calibrated quality thresholds,
- synthetic same/different-person matching evidence,
- isolated Redis/Mongo/R2 end-to-end testing,
- admin E2E evidence review,
- and a final re-run of the live audit script against disposable records.
