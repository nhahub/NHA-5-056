# Feature 05 — Client/Admin integration contract

**Status: Client-side integration implemented; independent Admin application and actual shared-database acceptance BLOCKED.** The separate Admin frontend/backend was not supplied in the uploaded archives. `git ls-remote https://github.com/khaled7helaly/Tabibi-Go HEAD` failed with `Could not resolve host: github.com`. The current Client models and mounted routes are evidence of the intended contract, not independent proof that the Admin implementation matches it.

## Architecture and ownership

Preserve the two independently deployed servers (Client 5000, Admin 5001 per `api/src/config/database.js`) and use the same MongoDB database configured via server-side `MONGO_URI` and `MONGO_DB_NAME` (default `tabibi_go`). Do not expose either database URI or internal credentials to the browser. The existing `api/ADMIN_INTEGRATION.md` describes an older separate-database architecture; that document is historical and conflicts with the current shared collection models. Before deployment, Codex must compare these contracts against the actual Admin source. Do not merge APIs or create another registration/interview system.

| Shared collection | Client responsibility | Admin responsibility |
|---|---|---|
| `users` | Authenticated identity; account contact data | Existing staff account management |
| `professions` | Read active/visible provider types and configured general requirements | Define types, documents, interview requirement/mode, instructions |
| `providerprofiles` | Save permitted profile fields, reference provider type; never set approval via client form | Decide `isApproved` via approved review workflow |
| `providerapplications` | One application per `providerId`; submit or resubmit existing row with `professionId`, license and `submittedAt` | Write review status, `rejectionReason`/`decisionReason`, `reviewedAt`, `reviewedBy` |
| `User_Documents` | Versioned private uploads, authenticated owner retrieval | Legacy internal review access only |
| `providerdocuments` | Bridge only active general documents, `_id` = source upload version ID, same `providerId`/`applicationId`; opaque R2 key | Review current versions, write status/reason and review metadata; do not overwrite identifiers/storage keys |
| `interviews` | Read own application's interviews; confirm attendance or request rescheduling via existing API | Create schedule, mode, location/meeting, instructions and write outcome/status |
| `Provider_Verifications` | Existing legacy verification/audit record | Legacy review compatibility; not a practical-exam gate for general registration |
| `Document_Audit_Logs` | Append audit trail | Append administrative review decisions |
| `serviceaccesses`, `practicalexams` | Not written by Feature 05 registration | Separate service application / practical assessment (Feature 06) |

The application statuses are the existing six values: `draft`, `submitted`, `under_review`, `interview_required`, `approved`, `rejected`. Interview scheduling/outcome is separate: `scheduled`, `confirmed`, `completed`, `cancelled`, `rescheduled`, `absent`; result `pending`, `passed`, `failed`, `absent`. No new enum, schema, collection or endpoint introduced. Provider review status uses shared document decision when present (accepted/approved => approved; replacement_required/rejected => rejected; pending/pending_review/resubmitted_pending_review => pending_review).

## Existing mounted integration routes

- Provider browser reads `GET /api/profiles/me`, `GET /api/profiles/professions`, `GET /api/documents/requirements`, `GET /api/provider-applications/status`, `GET /api/provider/verification`. It submits `POST /api/provider-applications/submit`; the legacy `POST /api/provider/application/submit` also delegates to the same service.
- Existing Admin service-to-service routes in the Client API: `GET /api/internal/reviews/applications`, `GET /api/internal/reviews/applications/:applicationId`, `GET /api/internal/reviews/documents/:documentId`, `GET /api/internal/reviews/documents/:documentId/download`, `PATCH /api/internal/reviews/documents/:documentId/review`, `PATCH /api/internal/reviews/applications/:applicationId/decide`. `PATCH /api/internal/reviews/providers/:providerId/verification/:stageName` and `GET /api/internal/reviews/providers/:providerId/history` are retained. Actual separate Admin callers must be confirmed from their source.
- Existing interview actions: `POST /api/provider/interviews/:id/confirm` and `POST /api/provider/interviews/:id/reschedule-request` (`reason`, optional `preferredTimes`). Client does not schedule an interview or set its result. Interview data uses the existing `Interview` model; no practical-exam item is included in the new registration overview.
- Internal compatibility changes: shared general document decisions are used by the old review list and written by its review action when the shared row exists; R2 downloads return an authorized short-lived 302 redirect, while local file streaming remains supported. Approval validates active submitted application, matching profession, valid approved general required documents and required passed interview instead of old mandatory `skillsAssessment` stage. This is an intentional alignment with Feature 05's stated V3 rule, not a claim about the unavailable Admin code.

## Secure configuration

Configure `INTERNAL_SERVICE_SECRET` (or existing alias `ADMIN_SERVICE_SECRET`) consistently on the two backends for HMAC authentication. No default credential remains. The existing signature format and headers are unchanged: `METHOD:PATH:TIMESTAMP:NONCE:CALLER:ADMIN_ID:BODY_DIGEST`, HMAC-SHA256, fresh timestamp, nonce and authenticated reviewer identity. `INTERNAL_API_KEY` is optional for development; production key-only requests are denied unless `ALLOW_INSECURE_INTERNAL_API_KEY=true` is deliberately configured (do not enable it for production). The nonce cache is process-local; review replay protection across replicas before scaling. Use HTTPS, network-level restrictions and server-side secrets. Do not copy Admin secrets to `NEXT_PUBLIC_*`.

Use the same private R2 bucket/key conventions and authorized storage configuration on the backend(s) as the actual Admin review contract requires. Existing environment templates are placeholders; retain local environment files. For private download on the internal HTTP path, Admin clients should handle 302 without forwarding internal auth headers to external storage. No real documents or secret values are included here.

## Required real acceptance before release

1. Open the actual Admin source locally and confirm the collection names, fields, enum values, document version rules and actual review endpoints against this document. Resolve the old architecture document conflict; do not run independent seed/migration jobs blindly.
2. Start Client + Admin against one explicitly non-production database and dedicated private test R2 bucket. Configure secrets server-side and test both backends independently.
3. In Admin, create/enable a synthetic provider type with one general required document, expiry constraints and interview policy. Confirm the Client shows exactly those requirements, in both languages, with no service-specific document or practical exam.
4. Provider edits profile, uploads synthetic PDF, submits. Check that one application row and one active shared document version appear in the real Admin review UI; verify object retrieval.
5. Admin rejects the document with reason; Client shows the same reason on revalidation; provider replaces it; Admin sees old version inactive and new pending. Approve replacement. Verify Admin cannot accidentally decide a superseded version. Verify cross-account document denial.
6. Admin schedules interview; Client displays date/time/instructions. Confirm attendance, request reschedule where allowed, and verify Admin receives it. Admin records final passed/failed result; Client reflects it. No practical exam in registration.
7. Confirm final approval/rejection, refresh persistence, duplicate submission denial, no approval without the required interview/documents, and no access for unauthorized accounts.
8. Verify approved credential-change re-review rules in actual Admin code (existing Client can revoke profile approval while an application remains approved; no new transition invented in Feature 05). Verify direct Admin decisions and legacy internal HTTP decisions are not used as competing workflows. Check R2/legacy local security, unique indexes and replica-safe admin review concurrency.
9. Run actual builds, browser E2E, Arabic/English and regression tests for Features 00–04. Never use live accounts or real documents.

`api/tests/provider-registration-live.integration.cjs` is an opt-in local HTTP/shared MongoDB contract test. It is **not** an Admin UI or Admin scheduling integration test; it inserts a synthetic Admin-owned interview fixture. R2 branch is opt-in and accepts only explicitly named dedicated test buckets; without it the database document fixture does not test uploads. It was skipped here because no loopback MongoDB replica set was supplied.
