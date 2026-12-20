# T14F — Verification security hardening (checkpoint 1)

**Baseline:** `Tabibi-Go-V2-T01-T14E-Full-Source.zip`. This checkpoint addresses concrete evidence-access and evidence-integrity risks in the existing four applications and internal AI service. No Community source, UI, booking, service eligibility or approval policy was changed. It is not final security or production acceptance.

## Delivered controls

| Risk observed in T14E | Change in T14F |
| --- | --- |
| Unauthenticated `/uploads` static directory exposed legacy local identity files | Removed static mount. Exact owner/file paths require an authenticated matching Client owner or a short-lived, cryptographically signed staff link issued by the already authorized Admin download flows. All other paths fail closed. |
| Legacy file metadata could resolve arbitrary local paths | Strict filename/owner format, owner-scoped root, realpath and regular-file checks; reject inconsistent records and symlinks. Owner downloads use the first-party authenticated `/api/v1/documents/:id/download` route; signed links are not stored in the database. |
| Provider direct PUT grants could remain valid after evidence was recorded | Retired `/api/documents/upload-url` and `/complete-upload` for providers (410); patients keep secure-upload-required 400. Actual Client Web uses multipart. Both multipart document entry points now use the server-owned `saveUserDocumentToR2` pipeline, including advisory consent and missing-only controls. No new client-writable evidence keys are issued by these endpoints. |
| An invalid internal signature could reserve a nonce | Validate HMAC before recording nonce, strict timestamp and nonce format, bounded process-local replay cache with fail-closed capacity. Existing HMAC wire format preserved. |
| Unbounded multipart field count/size and sensitive response caching | Limit file/field/part counts and field sizes; private no-store, no-referrer and nosniff on scoped sensitive endpoints; no-store for presigned evidence responses, safe content disposition. Remove local filesystem paths from generic upload response and redact server exception details from document upload responses. |
| Unexpected transport types into internal AI | Require JSON, no compressed bodies, early declared-length cap plus existing streaming limits, reject malformed optional back image; no-store/nosniff response headers. No changes to model decisions. |

## Upgrade procedure (isolated development first)

1. Back up the current source and database/storage metadata. Use the full source or apply this overlay to **T14E only**. Keep your real `.env` and local public assets. No actual environment file is shipped.
2. Check for legacy local documents, external file references and old provider direct PUT grants before deploying. Historical public avatar URLs under `/uploads` also lose anonymous access; migrate legitimate public avatars to the existing dedicated avatar flow. Other external URL references retain their existing behavior and need a separate inventory.
3. If legacy local files exist, set the same **new independent random secret (at least 32 bytes)** in both API environment files. Generate it locally, for example with `node -e "console.log(require('node:crypto').randomBytes(48).toString('hex'))"`. Never commit or share it. In Admin API set `LEGACY_DOCUMENT_ORIGIN` to the exact trusted origin of the stored legacy URL references (for example `http://localhost:3000` only if the records use that origin). Production signing requires HTTPS. Configure proxy/logging to redact query strings for these routes, use private caching rules, and keep the local directory writable only by trusted application processes. Links are reusable bearer grants for up to 120 seconds, not one-time tokens or revocable per link; do not publish them. Files that do not follow the existing generated `<ObjectId>/<timestamp>-<32hex>.<ext>` convention, have inconsistent metadata, or belong to a different historical origin are deliberately unavailable until safely migrated to R2. No public fallback.
4. If there are no local files, leave legacy signing settings empty; the existing R2 path continues to work and unsigned access to legacy paths remains protected. Do not point `STORAGE_PATH` at a public directory. R2 document bucket ACLs and private signed reads still need real testing.
5. Old provider direct PUT URLs can remain valid until their original expiry; this checkpoint prevents issuing new grants but does not revoke already-issued credentials. During migration, wait out the maximum original TTL or revoke the relevant issuing credentials, then audit previously uploaded evidence and re-request or safely migrate it where necessary. Old uncompleted direct uploads must be restarted through multipart. No destructive storage cleanup or database write was run here.
6. Restart both APIs and rebuild the AI container using the existing T14B.12 setup guide. Keep verification pilot flags unchanged until live acceptance. Browser-test the legacy image/PDF viewer, owner download, staff permissions, logout, expiry, provider uploads and normal Community/booking journeys. No new npm/Python packages were added.

## Tests executed

| Suite | Result |
| --- | ---: |
| Client API targeted verification, evidence, capture, AI, provider, service and Community tests | 130/130 |
| Admin API targeted review and signed legacy compatibility tests | 21/21 |
| Client Web targeted registration, patient profile, request and smart document tests | 26/26 |
| Python verification service tests | 19/19 |
| Total | 196/196 |

Eight new test cases: six Client security, one Admin signer integration with mocked R2 configuration, one Python HTTP transport test. Actual temporary filesystem files/symlinks and HMAC signing/validation were exercised; database and provider persistence calls in targeted Node tests use fixtures/doubles. Frontend tests are source/contract tests, not browser tests. Modified JavaScript and Python syntax checked. The results do not establish security certification, live authorization, production builds, dependency safety, model accuracy or capacity. No real identity documents or credentials used.

## Open release blockers / next checkpoint

- T14F.2: shared verification decision and provider document replacement concurrency across both APIs, consent withdrawal and retention/deletion policy implementation, review of externally stored references, file malware scanning and replay/rate limits across replicas. Current HMAC replay cache is process-local; signed legacy file grants are bearer links. Production deploy requires trusted storage access and consistent clocks. Existing older direct-upload objects require evidence audit as described above.
- T14G: bounded worker and upload resource limits, distributed throttling, queue recovery and measured performance. No change to model selection or paid API requirements.
- T14H/T14I: real isolated MongoDB transactions, R2/Redis, mobile/desktop camera, React/Vite/Next builds, AI inference/accuracy, end-to-end privacy and permission testing, regression and release acceptance. Active liveness/issuer verification, scanned PDF OCR, model licensing and legal biometric data review remain unresolved. Manual review remains the authority.
