# T14D.1 — Dynamic AI Document Intelligence (development checkpoint)

**Baseline:** `Tabibi-Go-V2-T01-T14C-Full-Source.zip`, inspected and modified cumulatively. This is an initial pilot, not complete T14D. New optional features default off. The existing provider checklist, application submission, Admin document review, Patient verification and Community are preserved in the source; only selected regression tests were run.

| Area | Delivery |
|---|---|
| Bulk upload | Up to eight 5 MiB files, manual destination and expiry confirmation, sequential existing upload, stop on failure |
| Dynamic classification | Server derives missing general requirement labels from current profession configuration; normalized exact multiword OCR matches; ambiguity falls back to manual |
| AI reuse | Shared FastAPI/OpenCV/PaddleOCR adapter and inference lock, no new external API or model dependency |
| Quality | Real OpenCV synthetic-image tests; OCR adapter exercised with mocks only |
| Safety | Role check, opt-in consent, bounded request/response, local admission limit, no preflight data persistence, missing-slot checks |
| Duplicate detection | Exact within-batch SHA-256 in supported browsers; no cross-batch guarantee |
| Admin | Existing document review, bridge and individual replacement flow retained; no new persisted AI results or Admin AI professional-document panel |
| UI | English/Arabic labels and existing design tokens; not rendered in browser |

## Executed checks

| Suite | Result |
|---|---:|
| Client API targeted provider, patient, verification and Community | 110/110 |
| Admin API targeted approval and identity review | 9/9 |
| Client Web targeted registration, patient profile and smart document policies | 19/19 |
| Python HTTP, quality and rules | 13/13 |
| **Total** | **151/151** |
| New tests (already included above) | 13/13 |

Tests use pure rules, mocked DB/storage/inference, synthetic images and selected regression coverage; no real PaddleOCR model inference or browser rendering. JSX parsed without syntax diagnostics. Not a production acceptance result. See `docs/verification/T14D-Document-Intelligence-Pilot.md` for configuration and limits.

## Decisions and remaining work

The first pilot uses conservative label matching instead of adding BGE-M3 without model benchmarks. PDFs are manually assigned, not OCR scanned. Processing is bounded synchronous preflight, not a durable BullMQ workflow. No OCR results are persisted or exposed to Admin; existing Admin review remains authoritative. Uploads use existing R2/storage bridge. A missing-only check prevents ordinary occupied-slot replacement but is not atomic across simultaneous processes and older upload paths. Existing per-document resubmission is not replaced. No real DB/R2/Redis, camera, production build, complete lint, end-to-end, load, OCR accuracy or privacy validation was performed. Keep disabled for real data. No secrets or environment data were added.

Next: **T14D.2** — durable background processing with scoped versioned advisory results, semantic matching and field extraction, PDF handling, selective resubmission integration and concurrency/retention controls; then T14E Admin review integration and T14F–I security/performance/acceptance.
