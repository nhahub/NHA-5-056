# T14C — Smart Provider Identity Verification: development checkpoint

**Baseline:** Tabibi-Go-V2-T01-T14B.12-Full-Source.zip. The baseline was opened and modified cumulatively. The provider feature is optional and disabled by default. The existing professional approval, service assessments, patient workflow and Community business rules are not replaced.

| Area | Delivery in source |
|---|---|
| Shared identity UI | Reused QR and mobile camera components with role-specific API paths and bilingual text. |
| Provider setup | Optional AI precheck after ordinary application submission; manual review remains available. |
| Capture security | Same account and role, five-minute capability, hashed secret, cooldown, atomic single-use completion, bounded normalized private JPEG. |
| Evidence | Two server-hashed R2 ID images with matching active general-application document versions; stale evidence is suppressed. |
| AI service | Same FastAPI / DeepFace / PaddleOCR / OpenCV adapters and existing verification worker, namespaced provider jobs. |
| Admin | Advisory results, explicit authorized selfie access with a 60-second signed URL, access audit event. |
| Compatibility | Private additive collection, no migration executed; no AI-driven professional/service approval. |

## Executed checks

| Suite | Result |
|---|---:|
| Client API targeted Patient / Provider / Community / AI regression | 105/105 |
| Admin API targeted review and approval regression | 14/14 |
| Client Web targeted regression | 23/23 |
| Python existing rules and HTTP tests | 8/8 |
| **Total targeted tests** | **150/150** |
| New provider-specific tests (included above) | **7/7** |
| Changed source/JSON parser checks | 29 files, zero errors |

Tests use synthetic data, pure policy checks, static checks and mocked persistence/storage/capture where indicated. The Python tests exercise image quality/HTTP, not actual DeepFace/PaddleOCR weights. No live DB/Redis/R2 test, production build, complete type check, browser/camera validation, model calibration, load test or end-to-end acceptance was performed. Docker and model runtime were unavailable; the previous checkpoint's real model/container validation remains an unmet gate. Passing targeted checks is not full-project acceptance.

## Decisions and limitations

- This is an optional **post-submission** provider pilot; the existing application does not become dependent on AI. Both ID sides must be newly server-hashed image evidence; legacy PDFs, aliases and previously approved documents stay in manual review. DOB is not canonical in the provider profile so birth matching is not checked. No issuer verification or active liveness claim.
- One completed selfie per application revision. Stale/changed evidence falls back to manual review. Selective recapture, consent withdrawal, retention and orphan cleanup remain open. Multi-document consistency needs real concurrency testing; the unique collection index must be verified before enabling. Audit logging remains best effort.
- No actual credentials or database changes were made; no real images or accounts were used. Existing public assets or local environment files absent from the baseline archive still must be preserved separately.

See `docs/verification/T14C-Provider-Identity-Pilot.md` for setup, rollback and acceptance gates. New flags default false. Use the overlay only over T14B.12. Next: T14D — Dynamic AI Document Intelligence (bulk upload, configurable classification, OCR extraction and review/resubmission), followed by T14E–I security, performance and acceptance. Do not enable real biometric processing before all gates pass.
