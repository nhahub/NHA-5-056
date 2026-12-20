# Project Documentation

Functional specification, technical architecture & source traceability

**DEPI 2026 · Task 13 source baseline · release candidate**



## 01. Executive overview

A bilingual marketplace for accessing verified home healthcare, with a separate staff control plane and auditable verification.

### Problem and proposition
Patients needing care at home can face fragmented referrals, uncertainty about provider suitability, scheduling friction and a lack of consistent follow-up. Tabibi Go proposes a single journey: discover official services, request care, compare eligible offers, agree on a visit and communicate through a booking. Providers gain access to an organized request marketplace rather than a free-form service listing. Staff define the catalog, review identities and professional credentials, grant service access, monitor requests and finance, and moderate public content.
### Delivered scope
The source contains four principal web/API applications, a separate Python verification service and two dedicated worker entry points. Arabic and English are supported. Community extends public discovery with provider-authored content; it shares the existing Client authentication rather than creating another account system. Recent revisions add same-device camera capture, consented AI-assisted identity/document review, distributed counters, storage admission, recovery and health probes.
### Release status and evidence
The package is a DEPI graduation submission and a development release candidate. The Task 13 evidence reports 826 passing test results and 16 dependency-blocked/failing results (842 reported results). The number does not represent a percentage of product completeness. Actual model accuracy, browser/camera, cloud integrations, production builds and performance/security acceptance are not complete. Payments are simulated. Clinical outcomes, legal compliance and identity issuer authenticity are not certified.
### How to use this documentation
Read the product and business chapters first, then the architecture, workflow and operations chapters. The companion Architecture Atlas contains fifteen detailed diagrams; the Technical Reference includes literal API routes, model constraints, frontend paths, service functions, dependencies and configuration keys. Each chapter identifies its code anchors.



**Source anchors:**

- `README.md`

- `apps/client/api/src/app.js`

- `apps/admin/api/src/routes/index.js`

- `docs/community/SETUP.md`

- `docs/verification/Task-13-Final-Acceptance.md`



## 02. Scope, assumptions and success criteria

Separate delivered source capabilities from future product, medical and release obligations.

### In scope
- Public landing, catalog, provider directory and Community; patient and provider workspaces; independent Admin workspace.
- Account authentication, profile completion, document upload, patient verification, provider professional and service-level approval, practical assessments and staff permissions.
- Open and direct requests, provider offers, booking, simulated payment, visit status, messaging, notifications, feedback and financial records.
- Optional AI identity and professional-document advisory pipeline, private storage and workers; operational and release checks.
### Explicit non-goals
No actual payment processing or real withdrawal, medical diagnosis, prescription, emergency dispatch, official document-issuer validation or automated identity approval. Personalized matching is a rules-based discovery aid, not clinical triage. The offline liveness movement prototype is not integrated and cannot prove real presence. The project does not claim regulatory compliance, uptime SLA, clinical effectiveness or production approval.
### Acceptance definition
A feature is source-implemented when the route, policy, UI and model are present. Isolated tests demonstrate only their stated fixture contracts. Production acceptance additionally requires dependency reproducibility, deployed indexes and transactions, full browser journey, genuine external integration, privacy/security review and measured load. Keep these as separate gates; do not turn a passing mock test into release approval.
### Required stakeholder decisions
Staff permissions and service requirements should be approved before launch. Define evidence retention, deletion rights, model accuracy criteria, accessibility fallback, complaint escalation and financial reconciliation policy. Verify local media and deployment configuration with the owner; this archive intentionally excludes the Client Web public folder and actual .env files.



**Source anchors:**

- `docs/verification/Task-13-Final-Acceptance.md`

- `docs/acceptance/T15-T45-RELEASE-GATES.md`

- `docs/UPLOAD-PROTECTION-11.4.md`



## 03. Stakeholders, roles and permissions

Three journeys share a marketplace; guests and staff operate under distinct authorization boundaries.

| Actor | Permitted purpose | Important boundary |
| Guest | Browse public services, providers and Community content | Cannot make authenticated writes or access private evidence |
| Patient | Complete identity, request services, select offers, book, chat, review and interact in Community | Own resources only; no Community publication |
| Provider | Register, upload credentials, gain access, offer services, manage visits and wallet, publish eligible posts | Professional approval is not service eligibility; no access to unrelated patient evidence |
| Staff / owner | Catalog, approvals, assessment, operations, finance, feedback, staff management | Independent credentials, permissions, MFA/reauthentication as applicable; no unconditional privilege for ordinary staff |
### Access decisions
The Client API authenticates the user and checks patient/provider role plus ownership. The Admin API protects its routes using staff permissions; e.g. `patients`, `provider_applications`, `interviews`, `service_applications`, `practical_exams`, and scoped Community permissions. Administrative operations are not granted merely because a UI link appears. Review actions and privileged financial/role changes should be auditable and server validated.
### Two approval gates
General provider approval is recorded by staff and unlocks the professional workspace and eligible Community publication. Service access is granted per published catalog item and must satisfy the relevant requirements and assessment. Marketplace eligibility additionally considers active account, geography and availability. Patient booking eligibility depends on profile completeness and verified identity, not just uploading a selfie.



**Source anchors:**

- `apps/client/api/src/middleware/auth.middleware.js`

- `apps/admin/api/src/middlewares/authorize.js`

- `apps/client/api/src/services/providerEligibility.service.js`

- `apps/client/api/src/services/patientVerificationPolicy.js`

- `apps/client/api/src/community/policy.js`



## 04. Functional requirements and traceability

The requirement groups below map the business value to a concrete implementation surface.

| ID | Requirement | Implementation anchor |
| FR-01 | Bilingual public discovery | Client app/[locale], catalog routes |
| FR-02 | Client account lifecycle | auth.routes.js, token.service.js |
| FR-03 | Patient identity and camera | patient.routes.js, patientCapture service |
| FR-04 | Provider professional onboarding | providerApplication routes; Admin review |
| FR-05 | Official catalog and service access | ServiceCatalog, ServiceAccess, practical exams |
| FR-06 | Open/direct requests and offers | request, marketplace and directRequest services |
| FR-07 | Booking, scheduling and visits | booking.service.js; Booking model |
| FR-08 | Simulation and provider balance | paymentSimulation, balance, ledger services |
| FR-09 | Chat and notifications | chat, notification and domainEvents services |
| FR-10 | Reviews, complaints, staff moderation | feedback routes and UserReport/Rating |
| FR-11 | Community and public content | community routes/store/worker; Admin moderation |
| FR-12 | Consent-bound AI advisories | verification-ai, document-ai, Python service |
| FR-13 | Staff permissions and audit | Admin staff, MFA and audit services |
| FR-14 | Reliability and security | health, rate counters, timers, retry/index guards |
### Non-functional requirements
NFR-01 enforce role, ownership, privacy and least privilege; NFR-02 support responsive Arabic RTL and English LTR; NFR-03 preserve consistency through idempotent operations and transaction guards; NFR-04 make services observable without exposing sensitive details; NFR-05 use bounded uploads, queue work and batched queries; NFR-06 require reproducible builds and measurable acceptance. No numeric latency/availability target is presented as already measured. The acceptance plan defines proposed release gates and measurable evidence.



**Source anchors:**

- `reference/Frontend_Routes.csv`

- `reference/API_Routes_Resolved.csv`

- `reference/Service_Function_Inventory.csv`

- `reference/Test_Source_Inventory.csv`



## 05. End-to-end business scenario

One coherent demonstration from staff setup through patient booking and provider settlement.

### Recommended scenario
1. Staff signs in, opens the dashboard, creates or selects an existing profession/category/service and verifies that the published service has its requirements and pricing configured.
2. A synthetic provider registers, fills the professional profile and uploads the required documents. Staff reviews the application, handles an interview when required, and approves professional status. The provider applies for a catalog service, completes its document and practical assessment gates, and receives approval for that item.
3. A synthetic patient registers, completes the required profile fields, uploads the national ID evidence, captures a selfie using the current device or reachable HTTPS QR, optionally consents to AI checks and submits. Staff reviews pending evidence and makes the decision.
4. The patient creates an open request (or a direct request to an eligible provider). Eligible providers submit offers; patient selects one. The booking is created; payment is cash or an explicitly simulated test-card workflow. Confirmed booking unlocks authorized chat and visit management.
5. The provider advances visit states, patient reviews completion, and simulation earnings settle. Staff sees operations, finance, feedback and moderation. A professionally approved provider may separately publish educational Community content; a patient can interact but not publish.
### Negative branches to demonstrate
Use wrong-role/foreign-account attempts, unverified patient and unapproved service, withdrawn offer, declined test payment, duplicated requests, expired camera session and unavailable AI. Confirm the system remains pending/manual rather than granting unauthorized access. For the defense, demonstrate actual working services only; use diagrams to explain blocked features honestly.



**Architecture:** [Marketplace and booking lifecycle](architecture/06_marketplace_booking.svg)

**Source anchors:**

- `apps/client/api/src/routes/patient.routes.js`

- `apps/client/api/src/routes/providerWorkspace.routes.js`

- `apps/admin/api/src/routes/providerApplicationRoutes.js`

- `apps/client/api/src/models/Booking.js`

- `docs/verification/Task-13-Final-Acceptance.md`



## 06. System context and integration boundaries

Four principal applications; shared core data; isolated Community and verification support.

The Client Web and Admin Web are separate deployment and trust surfaces. Client Web uses Next.js with a server-side/same-origin proxy to the Client API. Admin Web uses a Vite proxy for development and configured API origin in deployed environments. The Client API owns patient/provider operations; Admin API owns staff reviews, catalog administration and operations. Both APIs select the same core MongoDB database (`MONGO_DB_NAME`, default `tabibi_go`). They do not require a third core API or separate client and staff databases for shared records.
Community uses a separate Mongoose connection and model set. It is a feature of the Client/Admin applications, not a fifth public app. Redis supports cache and queue roles. The Community worker handles image processing and outbox notifications. The Verification worker uses its own Redis/BullMQ configuration and calls a private FastAPI service for optional advisories. Cloudflare R2 separates private evidence from public catalog/community media. SMTP and Google are optional account integrations.
### Architectural rules
- Authority belongs in the relevant API, not the browser. Use shared IDs and model contracts across the two core APIs; avoid creating conflicting duplicated financial state.
- Do not expose the Python AI service as a public patient-facing API. Keep workers, Redis, database and secrets behind appropriate network and IAM controls.
- A healthy process is not a complete transaction or integration guarantee. Optional feature outages need graceful handling and explicit acceptance.



**Architecture:** [System context](architecture/01_system_context.svg)

**Source anchors:**

- `apps/client/api/src/app.js`

- `apps/admin/api/src/app.js`

- `apps/client/api/src/config/database.js`

- `apps/admin/api/src/config/database.js`

- `apps/client/api/src/community/store.js`

- `apps/client/api/src/verification-ai/worker.js`



## 07. Technology stack and reproducibility

Versions below are declared in the supplied manifests, not a claim that installation succeeded.

| Layer | Declared stack / role |
| Client frontend | Next.js 16.4.6, React 19.3.0, JavaScript/JSX, Tailwind 4.3.3, next-intl 4.x, TanStack Query 5.x, React Hook Form, Zod, Radix UI, Lucide |
| Admin frontend | React 19.x, Vite 8.x, TypeScript 6.x, React Router 7.x, Redux Toolkit 2.x, i18next, Recharts, Tailwind 4.x, Radix/shadcn |
| Client backend | Node 22.x, Express 5.x, Mongoose 9.x, JWT, bcryptjs, Nodemailer, Multer, AWS S3 SDK, Sharp, ioredis, BullMQ |
| Admin backend | Node 22.x, Express 4.x, Mongoose 9.x, Helmet, express-rate-limit, JWT, bcryptjs, AWS S3 SDK, Sharp |
| AI service | Python 3.11, FastAPI 0.115.12, Uvicorn 0.34.2, NumPy 1.26.4, OpenCV 4.10.0.84, Pillow 11.2.1 |
| Optional AI model pins | DeepFace 0.0.93, TensorFlow 2.16.2, tf-keras 2.16.0, PaddlePaddle 3.0.0, PaddleOCR 3.0.3; pypdf / pypdfium2 adapters |
| Infrastructure | MongoDB replica set/Atlas, Redis/BullMQ, Cloudflare R2 S3-compatible storage, SMTP, optional ClamAV |
### Runtime contract
Release runner requires Node 22.22.2 or compatible newer 22.x, Python 3.11 for the intended AI stack. Four Node manifests contain 114 dependency/devDependency declarations. Client API lock lacks `ioredis` and `bullmq`; do not use a forced install or fabricate lock metadata. See the Dependency table for exact declared and locked versions. Re-resolve the Client API lock on a connected machine, review the resulting dependency graph, and use reproducible `npm ci` thereafter. Model licensing/weights and exact Python pins must be reviewed independently.



**Source anchors:**

- `apps/client/web/package.json`

- `apps/admin/web/package.json`

- `apps/client/api/package.json`

- `apps/admin/api/package.json`

- `apps/ai/verification/requirements.txt`

- `apps/ai/verification/requirements-models.txt`

- `reference/Dependencies.csv`



## 08. Frontend routing, UX and localization

The UI is role-specific, while server-side access control remains authoritative.

### Client Web
`src/app/[locale]` defines public, auth, patient and provider route groups. Public pages include home, services, providers, about, contact and Community. Patient pages include dashboard/profile/verification, requests, bookings, payments, messaging, notifications, following, reviews and reports. Provider pages include setup, service applications, assessments, availability/schedule, requests, visits, profile, documents, wallet, messages, notifications, reviews and reports. Dynamic route parameters link specific resources; the backend must validate IDs and ownership.
The Client has next-intl messages and locale-aware routing, theme runtime, TanStack Query for fetch/cache coordination and session coordinator. Sensitive verification and session data should remain scoped; camera capability and preview are held in memory. Client Web public media is supplied by the owner; preserve existing asset paths and do not invent screenshots or substitute missing local assets.
### Admin Web
`src/App.tsx` and feature modules expose staff login, dashboard, professionals, service catalog, provider/patient reviews, bookings, finance, feedback, staff, audit logs and Community. React Router controls navigation, while Redux Toolkit and API adapters manage shared state. Permission gates guide the user, but Admin API permissions decide access.
### UI acceptance
Test English and Arabic, RTL/LTR, theme, mobile layout, keyboard navigation, focus, screen-reader labels, status transitions and error messages. Static localization checks and source tests do not prove real rendering. The supplied dashboard image is a historical reference, not a fresh live screenshot.



**Source anchors:**

- `apps/client/web/src/app/[locale]`

- `apps/client/web/src/features`

- `apps/client/web/src/i18n`

- `apps/client/web/src/lib/api`

- `apps/admin/web/src/App.tsx`

- `apps/admin/web/src/features`

- `reference/Frontend_Routes.csv`



## 09. REST API design and contract boundaries

Express routers expose explicit versioned staff and client contracts with shared model semantics.

| Surface | Representative routes |
| Client auth | POST /api/auth/register, /login, /refresh, /google, /otp/request, /otp/verify, /reset-password |
| Public discovery | GET /api/catalog/categories, /services, /services/:idOrCode/providers; /api/providers |
| Patient | GET/PATCH /api/patient/profile; POST /api/patient/verification; /api/requests |
| Provider | /api/provider-applications; /api/provider/service-applications; /api/provider/requests; /api/provider/bookings |
| Shared client workspace | /api/bookings, /api/chat, /api/notifications, /api/feedback, /api/community |
| Admin | /api/v1/auth, /staff, /provider-applications, /patient-verifications, /service-catalog, /service-applications, /bookings, /simulation-finance, /community |
| Internal AI | POST /v1/identity; POST /v1/document and /v1/document-advisory; GET /health |
### Contract conventions
Client returns a success flag and data or structured error; Admin has its own middleware and response helpers. Clients should use the application-specific API adapter, not assume identical shapes. Auth errors, resource errors and conflicts are meaningful (e.g. 401/403/404/409; 429 for limits, 503 for unavailable required services). Use pagination and bounded inputs; do not pass raw query operators from users. Private responses use `Cache-Control: private, no-store` where applied.
### Compatibility
`/api/services` and `/api/service-requests` are retired with 410; service catalog is authoritative. Multiple old and current registrations and alias paths are intentionally retained. The resolved route inventory lists literal registrations and known mounts, not a guarantee that every one is active or authorized. For precise request/response fields consult linked route, validator, controller and service; dynamic middleware cannot be inferred solely from route names.



**Architecture:** [Application and API layers](architecture/02_application_layers.svg)

**Source anchors:**

- `apps/client/api/src/app.js`

- `apps/client/api/src/routes`

- `apps/admin/api/src/routes/index.js`

- `apps/ai/verification/main.py`

- `reference/API_Routes_Resolved.csv`



## 10. Core data architecture and schema consistency

Shared MongoDB collections support authoritative IDs, evidence and transactional lifecycle records.

### Record families
User, PatientProfile, ProviderProfile, Profession, ServiceCatalog, ProviderApplication, ServiceAccess and PracticalExam represent identity and eligibility. PatientVerification references private UserDocument evidence. PatientRequest, Offer and Booking form the marketplace chain. Chat, ratings/reports, notifications, ledger and simulation journal link operational records to participants or booking IDs. Admin has corresponding model implementations for shared collections and its own staff/session/audit records.
### Integrity and lifecycle
Both APIs use MONGO_DB_NAME, with transactions for multi-record decisions. A transaction-capable replica set is required for those paths. Literal model inspection covers 78 model files and 182 explicit `.index()` declarations; the same collection may have models in both APIs. These counts are source declarations, not deployed indexes or a unique table count. Check explicit collection names and matching field semantics before changing shared models.
Unique declarations include one provider application per provider, one service access per provider/catalog, one offer per request/provider, at most one accepted offer per request, one pending patient verification, financial retry keys and conversation/message indexes. Indexes are part of correctness, not just performance. Reconcile historical data before enforcing new constraints. Never reset production data to make a test pass.
### Persistence caveats
Community has its own ten logical model declarations and is not joined by database foreign keys to the core. Object storage is external; Mongo transactions cannot atomically roll back R2 objects. Retention/reconciliation procedures handle ambiguity under a reviewed policy.



**Architecture:** [Core logical data model](architecture/07_core_data_model.svg)

**Source anchors:**

- `apps/client/api/src/models`

- `apps/admin/api/src/models`

- `apps/client/api/src/config/database.js`

- `apps/admin/api/src/config/database.js`

- `reference/Model_Inventory.csv`

- `reference/Schema_Field_Reference.md`



## 11. Client authentication and session lifecycle

Separate account identity, email verification, browser session and domain eligibility.

### Account flow
Client auth registers users, logs in, verifies email OTP, handles password recovery, refreshes credentials, exposes `/me`, and logs out. Google sign-in is optional; backend verifies audience, issuer, expiry, subject and verified email when configured. Missing Google audience configuration disables the integration. Password accounts are not automatically linked solely by matching email. A separate explicit account-linking flow is not implemented.
### Session and rate controls
Access/refresh and pending credentials use server secrets. Refresh records track revocation and deadlines. `sessionPolicy.js` defines a default 30-minute sliding idle window, bounded by credential expiry. Server owns timestamps. Password reset uses a transaction for token consumption, password change, generation increment and revocation; stale sessions are denied. Rate middleware protects registration, login, Google and password reset. Mongo counters use deterministic HMAC keys, atomic increments and TTL indexes; failures of required counter storage fail closed. OTP delivery logs do not print recipient/code in the revised generator.
### Failure semantics
Expect clear unauthorized, expired, validation, limit and unavailable states. Test refresh, logout, reset races, multiple tabs and server-owned idle expiration. Do not reuse staff secrets for Client authentication. Configure trusted proxy and exact allowed origins; browser-based protection must be retested on the target deployment. No current live Google/SMTP acceptance is claimed.



**Source anchors:**

- `apps/client/api/src/routes/auth.routes.js`

- `apps/client/api/src/services/auth.service.js`

- `apps/client/api/src/services/token.service.js`

- `apps/client/api/src/utils/sessionPolicy.js`

- `apps/client/api/src/middleware/authRateLimit.js`

- `docs/SECURITY-DEPLOYMENT-10.3.md`



## 12. Staff authentication, permission and audit

Independent staff access with scoped permissions, MFA and re-authentication where configured.

Admin API registers models and mounts its own `/api/v1` routes. The staff login and MFA paths are distinct from patient/provider authentication. JWT/session records and encrypted MFA credential handling belong to the Admin trust domain. Roles and custom permissions are used together; only approved staff should reach a review action. Owner and super-admin restrictions apply to designated privileged actions such as service-access revocation. Staff delegation has dedicated tests in the supplied source.
### Distributed protection
Task 11.3 moved sensitive Admin endpoint counter storage into MongoDB rather than independent per-process counters. It uses hashed identifiers, a TTL index and shared state across replicas; it does not remove Redis or BullMQ from Community or verification. Global ingress limits and individual scoped limiters should be validated with real proxy and database configuration. Database-based counters add writes, so benchmark and monitor before production.
### Audit behavior
Staff review, permission and financial actions use the application audit service where implemented. Audit records are not a cryptographic immutable log guarantee. Enforce least privilege, protect review images, avoid exposing user data through errors and logs, and ensure account deactivation/role changes affect existing sessions as intended. The staff UI cannot override the Admin API authorization checks.
### Acceptance
Use isolated staff roles: allowed reviewer, denied unrelated role, owner, deactivated staff. Validate login, MFA, re-auth, permissions, audit attribution, session expiry and access after permission changes. Inspect actual indexes and rate counters across two API processes. Never use real staff accounts or reset owner credentials in a shared environment.



**Source anchors:**

- `apps/admin/api/src/middlewares/authenticate.js`

- `apps/admin/api/src/middlewares/authorize.js`

- `apps/admin/api/src/middlewares/distributedRateStore.js`

- `apps/admin/api/src/services/mfaService.js`

- `apps/admin/api/src/services/auditService.js`

- `docs/ADMIN-DISTRIBUTED-RATE-LIMIT-11.3.md`



## 13. Patient profile, discovery and eligibility

Profile completeness is a distinct gate from identity verification and care recommendations.

The patient profile separates personal/contact/location information and medical-care information. In `patientVerificationPolicy.js`, required profile inputs for booking eligibility are full name, birth date, gender, governorate and city/area. The completeness score is the proportion of these five fields; a patient must also have identityStatus `verified`. An uploaded ID or an AI precheck is not verification approval. The backend computes eligibility; the UI may display missing fields and guidance.
### Patient operations
`GET/PATCH /api/patient/profile` retrieves and edits the profile, `PUT /api/patient/profile/medical` updates medical inputs, and profile photo upload/delete is distinct from secure verification selfie. Patient recommendations use care vocabulary, conditions, location and real published services/eligible providers. Results are suggestions with reasons, not diagnosis or treatment recommendations.
### Privacy and changes
Sensitive profile and document access must be owner-scoped. Verification-sensitive changes are coordinated with the verification draft/revision mechanisms. Selective evidence reuse is feature-gated and requires reviewed slots and unchanged applicable context. A legacy upload alone cannot establish pending or verified identity. The profile and submission are updated together in a transaction when submitting.
### Tests
Check incomplete profile, unauthorized role, owned photo, privacy of medical fields and booking rejection without verification. Compare actual recommendations to active catalog/eligibility. Validate patient changes while evidence is uploading or under review, and ensure the UI represents current status rather than an old upload receipt.



**Source anchors:**

- `apps/client/api/src/routes/patient.routes.js`

- `apps/client/api/src/services/patientProfile.service.js`

- `apps/client/api/src/services/patientVerificationPolicy.js`

- `apps/client/api/src/services/patientIdentityMutation.service.js`

- `apps/client/api/src/services/matching.service.js`



## 14. Patient verification evidence and review

A server-owned submission binds the patient, evidence versions and staff decision.

### Evidence requirements
Front ID evidence uses type `national_id_front`; back uses `national_id_back` when `PATIENT_ID_BACK_REQUIRED=true` or when provided. Selfie uses `profile_photo` with image MIME type; front PDF compatibility depends on the back-required policy. Uploads must be active owned records, not service-scoped, with private R2 keys and evidence SHA-256. ID and selfie must be distinct document IDs, keys and digests. With secure camera required, selfie must have valid captureSessionId. The backend rejects missing, duplicate, invalid or reused evidence outside the selective reuse rules.
### Submission and decision
`POST /api/patient/verification` takes `idDocumentId`, `selfieDocumentId`, optional `idBackDocumentId`, and optional `aiConsent`. `patientVerificationSubmission.service.js` checks name/date of birth, existing verified/pending state, evidence ownership, type and version, then atomically creates a pending PatientVerification and updates the profile/revision. A partial unique index permits one pending row per patient. Staff uses `GET /api/v1/patient-verifications/:id` and PATCH approve/reject under the `patients` permission. Approval remains manual even when AI prechecks pass.
### Rejection and recovery
Rejection can preserve specifically approved reusable evidence only with the selective resubmission flag and server policy. Fresh evidence must satisfy time/version/digest requirements; stale revisions cannot silently overwrite current decisions. Assistance is a separate scoped process, not an approval bypass. Verify rejected/re-submitted, duplicate pending, wrong-owner evidence, stale review and transaction rollback on an isolated replica set.



**Source anchors:**

- `apps/client/api/src/services/patientVerificationSubmission.service.js`

- `apps/client/api/src/models/PatientVerification.js`

- `apps/client/api/src/services/patientEvidenceReuse.js`

- `apps/admin/api/src/routes/patientVerificationRoutes.js`

- `apps/admin/api/src/services/patientVerificationService.js`



## 15. Same-device camera and QR handoff

Task 12 extends the secure selfie path without requiring deployment or administrator approval for local camera capture.

### Current-device path
When `PATIENT_CAMERA_CAPTURE_REQUIRED=true`, the verification wizard offers Use this device and Use another device. The current-device flow creates a capture session, obtains explicit capture consent, requests browser camera permission, previews, captures, supports retake and uploads the confirmed JPEG. Tracks stop on capture, cancellation or unmount. The original documentId returns to the same wizard. With the flag off, the legacy selfie-upload path remains available.
### QR path
QR handoff requires a reachable trusted HTTPS origin and the same authenticated account on the second device. HTTP localhost supports same-device camera in compatible browsers but cannot be reached by a separate phone as the laptop's localhost. Plain LAN HTTP normally lacks a secure camera context. The direct route does not persist the capability in browser storage or URL; the QR path uses its existing fragment mechanism.
### Protocol and safeguards
`POST /api/patient/verification/capture/sessions` issues random credentials; the server stores only the hash. Open lifetime is five minutes and reissue cooldown is 15 seconds; a completed receipt remains available to the owner for ten minutes. Inspect and upload check owner, expiry, secret and state. Consent header `x-capture-consent: true` is required. Upload accepts JPEG, decodes with Sharp (12M pixel limit, at least 320x320), strips metadata and resizes to at most 1600 pixels per side. Completion and evidence persistence use a conditional transaction; replay, cancel/reissue or expiry cannot silently reuse the open credential.
### Acceptance boundaries
This is camera capture, not proof of genuine capture provenance or liveness. Test physical desktop/mobile, denied permission, retake, cancellation, response loss, expired/foreign/replayed sessions and private R2. The physical device test remains open.



**Architecture:** [Patient identity and secure camera](architecture/03_identity_capture.svg)

**Source anchors:**

- `apps/client/api/src/services/patientCapturePolicy.js`

- `apps/client/api/src/services/patientCapture.service.js`

- `apps/client/api/src/routes/patientCapture.routes.js`

- `apps/client/web/src/features/patient-profile/pages/PatientVerificationPage.jsx`

- `docs/verification/TASK-12-SAME-DEVICE-CAMERA.md`



## 16. AI identity analysis: integration contract

AI is an optional, consented advisory to staff, not an identity decision engine.

### Processing sequence
With `VERIFICATION_AI_ENABLED=true` and explicit `aiConsent`, submission initializes queued state in Mongo. The verification worker scans durable rows and dispatches ID-only BullMQ jobs through its own Redis connection. It checks account/revision/evidence and downloads bounded private R2 content, verifies digests, calls the internal Python endpoint using the service secret, and validates/sanitizes the result. Stale, closed or revoked work is not blindly applied. The Admin projection shows advisory checks; staff decides.
### Result contract
`verification-ai/contract.js` defines version `t14b-ai-v1`. Allowed values: `pass`, `review`, `unavailable`, `not_checked`. Checks: front/back/selfie quality, face_match, anti_spoof, OCR, name_match, birth_match, document_authenticity, active_liveness. The last two are forcibly `not_checked` in the identity contract. For expected checks, any unavailable/not_checked yields `manual_review`; any review yields `additional_review`; all passing expected prechecks yields `prechecks_passed`. None is a final verified identity.
### Model and privacy boundaries
OpenCV performs image quality checks. DeepFace/Facenet and passive spoofing, PaddleOCR and profile-field comparison are optional model-dependent adapters. No raw OCR text, facial embeddings or raw evidence are returned in the normal advisory result. The worker uses bounded retries/leases and validates current evidence. Consent withdrawal and manual review paths are available; inspect privacy policies and retention before collecting actual biometric data.



**Architecture:** [AI verification and document intelligence](architecture/04_ai_pipeline.svg)

**Source anchors:**

- `apps/client/api/src/verification-ai/contract.js`

- `apps/client/api/src/verification-ai/worker.js`

- `apps/client/api/src/verification-ai/evidence.js`

- `apps/client/api/src/verification-ai/privacy.js`

- `apps/ai/verification/engine.py`

- `apps/admin/api/src/services/patientAiReview.js`



## 17. AI model readiness, accuracy and liveness

The implemented adapters and evaluation tools are not evidence of biometric accuracy.

### Model evidence
Task 13 recorded an unmocked local enabled-model HTTP probe. In that environment DeepFace/TensorFlow and PaddleOCR were absent; face match, passive spoof and OCR returned unavailable, and recommendation was manual_review. OpenCV/quality and rule/contract tests were exercised. The four-fixture smoke and cohort acceptance tools are present; neither supplied consented labelled biometric fixtures nor actual model weights were evaluated. Real Arabic OCR accuracy and device/bias performance remain unmeasured.
### Acceptance protocol
Use Python 3.11, reviewed weights/licences and isolated loopback service. Independent reviewers label representative consented samples outside the repository. Set opt-in and secret privately. Measure pass/review/unknown per check, false passes/reviews among decided cases, unavailable fraction and latency p50/p95. Set accuracy and availability targets with stakeholders before measuring; do not tune on evaluation samples. The API's sanitized output deliberately cannot support raw character-error measurement; a separately approved OCR evaluation interface would be required.
### Active liveness pilot
`scripts/verification/active-liveness-pilot.py` is offline, local-only, consent gated and experimental. It uses randomized face-position movement, center between steps, single-face detection and timed repeated detections. It stores/uploads no frames. It is not head-pose estimation, replay-resistant PAD, official identity validation or proof of real presence. Moving photos/virtual cameras may pass. No patient API, reviewer decision or active_liveness field is connected to this pilot. Do not enable it as an approval condition without validated server-bound challenge, accessibility fallback and measured security.



**Source anchors:**

- `scripts/verification/identity-model-acceptance.py`

- `scripts/verification/identity-cohort-acceptance.py`

- `scripts/verification/active-liveness-pilot.py`

- `docs/verification/Task-13-Identity-Model-Acceptance.md`

- `docs/verification/Task-13-Final-Acceptance.md`



## 18. Provider professional approval (stage 1)

General verification grants professional status; service eligibility remains independent.

### Onboarding
Provider completes account/profile, profession and credential requirements. The general application follows `draft`, `submitted`, `under_review`, `interview_required`, `approved`, `rejected`. Admin reviewers can start review, approve/reject individual documents, request interview and record decision. Interview handling is a separate permission scope. The provider confirms or requests interview rescheduling through workspace routes. Active approved profile is the professional authority (`ProviderProfile.isApproved`). Old general exam endpoints remain in source for compatibility but should not be used as the new service assignment flow.
### Optional identity advisory
When enabled, a consenting provider with submitted/under-review/interview-required application and current secure ID evidence can create an identity check using private camera capture. The `ProviderIdentityCheck` record is revision-scoped and uses the existing verification worker. Staff review can display sanitized results and explicitly retrieve the selfie through a permission-gated signed link. It cannot grant professional approval, service access or Community posting. Canonical provider DOB is not available in the pilot, so birth matching is not asserted.
### Invariants and acceptance
Check current document ownership and review revision, active account, interview scope and decisions. A changed or stale document must not cause old AI advice to authorize current status. Verify interview reschedule, rejection and re-application without automatically granting any service. Real provider camera and model acceptance remain open. Community author publication requires professionally approved active provider, not service-stage approval.



**Architecture:** [Provider onboarding and service eligibility](architecture/05_provider_eligibility.svg)

**Source anchors:**

- `apps/client/api/src/models/ProviderApplication.js`

- `apps/client/api/src/services/providerApplication.service.js`

- `apps/client/api/src/services/providerIdentityCapture.service.js`

- `apps/admin/api/src/routes/providerApplicationRoutes.js`

- `docs/verification/T14C-Provider-Identity-Pilot.md`



## 19. Catalog service application and practical assessment (stage 2)

Each approved provider applies to a specific official service, with distinct requirements and assessment.

### Service application
Provider discovers available services, applies through `/api/provider/service-applications`, submits required evidence scoped to the catalog/application, and responds to staff information requests. Staff uses `/api/v1/service-applications` (legacy `/service-accesses` alias) with `service_applications` and `practical_exams` permissions. The shared ServiceAccess model is unique per provider/catalog. Requirements may be approved, incomplete or need additional information; practical assessment is scheduled when required. Staff records result and grants or rejects access; authorized owner/super-admin may revoke with re-authentication.
| Status family | Observed values |
| Draft & review | draft, new, submitted, under_review, action_required, resubmitted_pending_review, requirements_incomplete |
| Assessment | assessment_pending, assessment_scheduled, assessment_in_progress, passed, failed |
| Final | approved, rejected, revoked |
| Legacy | requested, in_assessment, not_requested |
### Practical exam workflow
PracticalExam stores schedule, serviceAccess/provider/catalog references, online/offline appointment type and result. Provider confirms or requests reschedule. Staff starts, records result, cancels/reschedules or allows retake. Assessment is a service-specific human decision, not an initial registration assignment or retired online question-bank execution. The provider workspace's new online-exam execution routes are explicitly deprecated; historical records are retained.
### Acceptance
Verify a provider approved for A cannot offer B, revoked access is denied, repeated applications do not duplicate rows, assessment failure/retake is handled, and document/advisory scope remains correct. Confirm actual permissions and practical state transitions from the referenced services before demonstration.



**Source anchors:**

- `apps/client/api/src/models/ServiceAccess.js`

- `apps/client/api/src/models/PracticalExam.js`

- `apps/client/api/src/routes/providerWorkspace.routes.js`

- `apps/admin/api/src/routes/serviceApplicationRoutes.js`

- `apps/admin/api/src/services/serviceApplicationService.js`



## 20. Professional and service document intelligence

Optional document preflight and background classification complement staff review without replacing it.

### General and service evidence
Provider documents are scoped either to general professional requirements or a specific catalog/application. The preflight endpoint `/api/documents/smart/preflight` can give optional advisory hints. Background advisories are linked to the uploaded document ID and current requirement/evidence/name fingerprints. They are persisted with the source document transaction after R2 upload; storage ambiguity needs reconciliation. Scope checks prevent evidence for one service from satisfying another without the relevant authorization.
### AI document flow
Consent and feature flags enable background processing. `document-ai/background.js` uses the same verification worker, bounded dispatch, current active evidence and digest rechecks. Python document endpoint returns quality, OCR, suggested key/classification/name comparison and `authenticity: not_checked`, not raw text or issuer authentication. Optional text PDF/raster adapters have page/size and resource limits; malformed or unsupported cases fall back to staff. Advisory records expire under declared TTL; TTL is asynchronous and not source-document deletion.
### Reviewer experience
General and service-specific advisory panels are optional and staff-scoped. The source document and human review are authoritative. Staff can inspect results and request evidence; an advisory cannot approve a provider or service. Do not enable model/PDF processing for untrusted production uploads before isolation, licence, privacy and accuracy review. Real OCR accuracy, PDF resource behavior and external storage/worker flow remain open.



**Source anchors:**

- `apps/client/api/src/routes/document.routes.js`

- `apps/client/api/src/document-ai/advisory.js`

- `apps/client/api/src/document-ai/background.js`

- `apps/client/api/src/document-ai/serviceScope.js`

- `apps/ai/verification/document_intelligence.py`

- `docs/verification/T14D.2-Background-Advisory.md`

- `docs/verification/T14I.4-Service-Document-Advisories.md`



## 21. Assisted verification, evidence reuse and reconciliation

Human assistance is an explicit recovery workflow, not a waiver of identity checks.

### Assistance workflow
Patient or provider can request scoped help when camera/evidence steps are not feasible. Staff with the appropriate patient or provider review permission can handle requests through the relevant assistance endpoints. The optional feature flag governs activation. Assistance records and revision-aware actions preserve review coordination; the ordinary manual verification remains authoritative. Never silently bypass owner, evidence or review checks.
### Selective resubmission
The optional selective resubmission policy retains only eligible previously reviewed slots. It requires fresh evidence for changed slots, checks identity snapshots and revision/ownership, and rejects arbitrary reuse. Private download of evidence is permission-gated; old `/uploads` handling is protected rather than a public static directory. Historical files and evidence versions are retained according to policy, not removed to force a clean result.
### Reconciliation and privacy
Evidence object upload and Mongo metadata commit cannot be globally atomic. A retirement ledger and read-only inventory/reconciliation scripts support inspection of potentially orphaned or superseded records. The reconciliation script is not a destructive deletion tool. Review all storage classes, ownership, retention/legal needs and restore before any deletion. TTL/cleanup behavior must be tested separately from application source preservation.
### Acceptance
Test concurrent staff review and patient/provider draft mutation, foreign signed links, cancellation, repeated assistance actions, stale revision, evidence re-upload and denied scope. Actual staff-assisted camera operations, R2 and reconciliation on authorized isolated resources remain unverified.



**Source anchors:**

- `apps/client/api/src/services/verificationAssistance.service.js`

- `apps/admin/api/src/services/verificationAssistanceService.js`

- `apps/client/api/src/models/EvidenceRetirement.js`

- `apps/client/api/scripts/audit-verification-evidence.cjs`

- `apps/client/api/scripts/reconcile-verification-evidence.cjs`

- `docs/verification/T14I.5-Final-Verification-Improvements.md`



## 22. Official service catalog and provider discovery

Admin owns catalog taxonomy and publication; public discovery reads eligible records.

### Catalog structure
Professions, service categories and ServiceCatalog form the official hierarchy. Staff manages names, descriptions, requirements, service configuration and publication. Client uses `/api/catalog/provider-types`, `/categories`, `/services`, `/services/:idOrCode`, `/services/:idOrCode/providers`. Legacy `/professions` and `/service-types` aliases return the v3 data. Retired provider-created service routes are not the current public catalog contract.
### Public profile and search
Public provider directory shows allowed information only, with eligibility, active account and publication policies. Provider profile and schedules are managed through provider routes; private evidence is not public media. Public review summaries use approved/visible records. Catalog image upload is a separate public-media storage path with protection against reusing private or Community bucket configuration.
### Scalability and accuracy
Search and personalized matching were revised to avoid a fixed 500-provider preselection cap. Match and directory services batch candidate processing and select active providers/service approvals. Correctness depends on stable pagination, indexes, source data and coverage normalization. This is not a benchmark proving production search speed.
### Acceptance
Publish/unpublish a synthetic service, change categories/requirements, verify public browse and correct bilingual fields, and check revoked/unapproved or inactive provider exclusion. Check catalog images, cache refresh and UI on both languages. Validate real index plans and high-volume data without sharing patient identities.



**Source anchors:**

- `apps/client/api/src/routes/catalog.routes.js`

- `apps/client/api/src/controllers/publicCatalog.controller.js`

- `apps/client/api/src/services/catalog.service.js`

- `apps/admin/api/src/services/serviceCatalogService.js`

- `apps/admin/api/src/services/catalogMediaService.js`

- `apps/client/api/src/services/providerEligibility.service.js`



## 23. Personalized matching and service eligibility

Rules-based ranking combines declared care needs, real catalog metadata and provider availability.

### Inputs and logic
`matching.service.js` reads patient profile/location, care needs and conditions, published service catalog, approved ServiceAccess, ProviderProfile and active users. Care vocabulary maps bilingual keywords to professions and services. Arabic normalization handles diacritics, alef/ya/ta marbuta forms, stop words and whole-word matching. Pure scoring helpers rank services/providers and produce reasons. Sort options include best_match, nearest, rating and experience; filters include location, profession, rating, experience and availability. Recommendation data is not a clinical assessment.
### Provider eligibility
`providerEligibility.service.js` handles compatible old/current service-area and weekly slot representations. Governorates are normalized; scheduled time uses Cairo context. The professional profile must be approved, user active, specific service access approved, and provider coverage/availability appropriate to the request. Check source for eligibility exceptions and booking overlap rules. UI cannot widen server scope.
### Performance improvement
Task 11.1 uses a 200-record candidate batch instead of a hard 500-provider limit; previous tests used 1,001 synthetic providers. The purpose is complete eligible results and bounded loading, not an unlimited resource guarantee. Rating aggregation and indexes should be measured with real Mongo data. Pagination must remain deterministic and avoid missing providers at batch boundaries.
### Acceptance
Verify no unapproved/inactive/unpublished-only provider is returned; correct Arabic/English terms; geographic filter and stable ordering; more than 500 candidates; and compare requested vs returned data. Benchmark DB round-trips, memory and p95 latency on representative isolated volumes.



**Source anchors:**

- `apps/client/api/src/services/matching.service.js`

- `apps/client/api/src/services/providerEligibility.service.js`

- `apps/client/api/src/config/patientCare.js`

- `apps/client/api/tests/personalized-matching-regression.test.cjs`

- `apps/client/api/tests/performance-regression.test.cjs`



## 24. Open requests and provider offers

The request captures a service need and allows only eligible providers to offer a visit.

### Request and offer contracts
A patient creates a request through `/api/requests`; request stores patient, catalog, address/location, desired time, status, applicable price snapshot and assignment references. Request types are public and direct. Public request status values: open, assigned, cancelled, expired, declined. Only eligible providers can see or send offers. Offer model has `sent`, `accepted`, `rejected`, `withdrawn`, `locked`, `closed`; one provider/request row is enforced, and withdrawn offers can be updated/reoffered when the request remains open and eligibility holds.
### Selection
Patient sees owned request offers, declines or selects one via `/api/requests/:id/select`. The service validates request/offer state, provider eligibility, price/time, and ownership. Transaction and partial unique accepted-offer index prevent multiple accepted offers; related offers are closed when assigned. The resulting booking references the selected offer/request. Task 10.4 wires withdrawal and resubmission in the provider marketplace/schedule and associated notifications/cache updates. Do not allow withdrawal of accepted/closed/expired offers.
### Exceptions
Request timers handle reminders and expiry. Conditional transitions prevent expiry from overwriting a newly scheduled or assigned state. Concurrent requests, retries, cancellation and payment must be tested on a real replica set; source-level checks are not proof of exactly-once behavior.
### Acceptance
Compare multiple offers, withdraw/reoffer, reject a foreign/unapproved offer, select concurrently, verify one booking and correct closed offers, test expired request and notification link. Inspect the same request/offer IDs across Client and Admin views.



**Source anchors:**

- `apps/client/api/src/routes/request.routes.js`

- `apps/client/api/src/routes/providerWorkspace.routes.js`

- `apps/client/api/src/models/PatientRequest.js`

- `apps/client/api/src/models/Offer.js`

- `apps/client/api/src/services/marketplace.service.js`

- `apps/client/api/src/services/requestTimers.service.js`



## 25. Direct requests, scheduling and exceptions

Targeted patient-provider negotiation is separate from the public offer pool.

### Direct request lifecycle
`POST /api/requests/direct` creates a direct request for a specific eligible provider. The provider workspace exposes `/direct-requests`, detail, accept, decline and counter. The provider may accept the initial terms, decline or counter price/date/time subject to server checks. The patient's ownership and target provider relationship are verified. A counter is represented by an offer-kind record and the resulting selection/booking must use consistent request and offer snapshots.
### Scheduling
Provider profile availability and covered locations are checked. Booking service tests overlap and requested time. Provider can propose a new booking time; patient answers through `/api/bookings/:id/time-proposal`. The server governs allowed transitions; a UI calendar is not authority. Availability and rescheduling need tests around time zones, overlapping appointments and simultaneous responses.
### Exceptions and recovery
Timer processing handles open/direct request reminder/expiry and unpaid bookings. Cancellation and reopen behavior is conditional and linked to payment state. A decline or expired request should not be converted into an accepted booking by a stale browser action. The existing exceptional cancellation/partial refund Admin workflow is not treated as fully delivered; it remains a product decision and acceptance gap.
### Acceptance
Test accept/decline/counter, wrong provider, ineligible provider, changed price/time, stale counter, overlapping schedule and patient cancellation. Repeat simultaneous payment and cancellation with a disposable replica set. Review actual time-zone handling and provider schedule on physical browsers.



**Source anchors:**

- `apps/client/api/src/services/directRequest.service.js`

- `apps/client/api/src/routes/request.routes.js`

- `apps/client/api/src/routes/providerWorkspace.routes.js`

- `apps/client/api/src/services/booking.service.js`

- `apps/client/api/src/models/TimeProposal.js`



## 26. Booking lifecycle and visit execution

Bookings represent a single authorized service engagement, with payment and state-specific actions.

| State | Meaning / intended action |
| pending_provider | Legacy or provider-confirmation path |
| pending_payment | Selected offer, awaiting payment decision |
| confirmed / upcoming | Authorized scheduled booking, participant interaction |
| provider_on_the_way / arrived | Provider progress to visit |
| in_progress / completed | Service execution and completion |
| provider_rejected / cancelled | Terminal exception subject to rules |
### Workflow
Booking ties patient/provider profile and user IDs to catalog/request/offer, scheduling and payment state. `booking.service.js` owns ownership checks, overlap logic, status transitions, history and domain events. Provider routes expose on-the-way, arrive, start, complete, cancel and time proposal. Patient can view, cancel, rate and answer time proposal through own endpoints. Admin monitors booking records through its dedicated routes.
### Consistency
Use conditional updates and transaction boundaries for multi-record changes, especially payment/cancellation/reopen. Actual booking status and payment status jointly govern chat, settlement and cancellation; do not use only a UI label. Status history records actor transitions. Old source paths are retained for compatibility; refer to service transitions for exact allowed edges.
### Acceptance
Test pending payment prevents unauthorized chat/visit, successful payment confirmation, time proposal, visit progression, invalid skip/backwards state, duplicate completion, wrong role and cancellation/refund. Ensure request, booking and finance journal reflect one consistent operation. Verify actual concurrent updates in Mongo, not just source checks.



**Architecture:** [Marketplace and booking lifecycle](architecture/06_marketplace_booking.svg)

**Source anchors:**

- `apps/client/api/src/models/Booking.js`

- `apps/client/api/src/services/booking.service.js`

- `apps/client/api/src/routes/booking.routes.js`

- `apps/client/api/src/routes/provider.routes.js`

- `apps/admin/api/src/routes/bookingRoutes.js`



## 27. Payment simulation and wallet

A deliberately simulated financial journey, with deterministic test inputs and no live gateway.

### Test contract
`paymentSimulation.js` restricts card input to documented test values. Test holder is TABIBI GO TEST, CVV 123 and expiry 12/30 for valid simulation (expired dates produce expired_card). Only these synthetic inputs are for demonstration; never enter real cards. Amounts are converted to integer minor units (piastres), commission allocation uses basis-point precision and bounded integer arithmetic, and success is journaled with idempotency rules.
| Synthetic test card | Expected result |
| 4111 1111 1111 1111 | success |
| 4000 0000 0000 0002 | declined |
| 4000 0000 0000 9995 | insufficient_funds |
### Wallet and state
`SimulationTransaction` kinds: payment, settlement, refund, withdrawal. Successful payment creates pending earnings (net of configured commission); eligible completion settles pending to available. Withdrawal requires a positive integer amountMinor, available simulated balance, test payout method and a unique attemptId. A repeated matching attempt returns the original result; changed amount conflicts. No real banking or funds transfer occurs.
### Acceptance example
At an illustrative 10% commission, a simulated EGP 150 booking generates EGP 135 net pending, then available after completion/settlement. Simulated EGP 50 withdrawal leaves EGP 85. Verify failed payment does not confirm the booking or credit earnings, repeated operations do not double charge, refund state is consistent, and Admin journal totals match. Actual Mongo concurrency remains open.



**Source anchors:**

- `apps/client/api/src/utils/paymentSimulation.js`

- `apps/client/api/src/services/paymentSimulation.service.js`

- `apps/client/api/src/models/SimulationTransaction.js`

- `apps/admin/api/src/routes/simulationFinanceRoutes.js`

- `apps/client/api/tests/payment-simulation.test.cjs`



## 28. Legacy cash balance, ledger and commission

Task 10.2 consolidates the authoritative cash balance across both APIs; the simulation journal is separate.

### Financial authority
The authoritative legacy cash balance is `providerprofiles.balance` in integer piastres, not the old ProviderBalance money field. The old ProviderBalance model is retained for legacy commission configuration. Client `balance.service.js` reads the canonical profile balance and returns an EGP view; Admin balance service works with integer piastres. Ledger entries use a unique idempotencyKey and signed minor-unit amounts; top-up or commission changes update profile balance and create ledger entry in a transaction. Existing reference conflicts reject mismatched retry data.
### Correction and invariants
Earlier audit reproduced a stale balance issue: starting EGP 100, Admin adds EGP 200, Client subtracts EGP 15 and could show EGP 85 rather than EGP 285. The source fix uses one authority. Isolated regression verified the corrected sequence. Actual historical balances require reconciliation before rollout; no live records were changed by the audit. The application must not reconstruct balances from two competing sources.
### Separation from simulation
Legacy cash commission/top-up Ledger and `SimulationTransaction` journal serve different financial paths; neither should overwrite the other. Admin finance exposes balance, commission and simulation records. The example 10% simulation rate is illustrative, not a universal production rate. The source may use configurable or legacy default commission (e.g. 15% legacy view when absent); inspect current configuration.
### Acceptance
Reconcile historical entries in a read-only review, then test top-up, commission, repeat key, mismatched reference, insufficient balance, rollback and concurrent cancellation/payment. Verify owner/staff authorization and audit. No actual banking or live payment is accepted.



**Architecture:** [Financial integrity and simulation](architecture/08_finance_integrity.svg)

**Source anchors:**

- `apps/client/api/src/services/balance.service.js`

- `apps/admin/api/src/services/balanceService.js`

- `apps/admin/api/src/services/ledgerService.js`

- `apps/client/api/src/models/Ledger.js`

- `scripts/verification/finance-database-regression.test.cjs`



## 29. Booking-scoped chat and notifications

Patient-provider communication is authorized by participants and booking state, with retry-safe messages.

### Messaging
`/api/chat` requires authenticated patient or provider. Endpoints list conversations, unread count, lookup by booking, detail, paginated messages, send, read and delivered receipts. Conversations are created for eligible booking relationships. Services load participants and validate current booking state rather than trust a client-provided partner. Message sends use clientMessageId/retry indexes; unread/read/delivery updates follow scoped ownership. A confirmed paid booking can enable chat; invalid or closed states restrict actions. The web uses polling/change cursors, not a claim of deployed WebSocket infrastructure.
### Notification events
`/api/notifications` exposes list, read one, read all and changes. Changes re-authenticate after waiting. Domain events cover request/offer, booking, review and visit updates; Task 10.4 wires patient/provider offer withdrawal and review notification destination. Community outbox produces author notifications for likes/comments. Notifications should not reveal private information to unrelated users. Long polling and pagination are bounded; retry handling and duplicate protection require real load tests.
### Acceptance
Test two participants and unrelated user, pre-payment gating, sending and retry, delivered/read counts, pagination, multi-tab refresh, post-completion behavior and notification deep links. Validate timeouts/reconnect, cancellation of pending requests, rate bounds, and no cross-account cached data. Ensure notifications appear at the correct destination in Arabic and English.



**Architecture:** [Communication, feedback and audit](architecture/15_communication.svg)

**Source anchors:**

- `apps/client/api/src/routes/chat.routes.js`

- `apps/client/api/src/services/chat.service.js`

- `apps/client/api/src/routes/notification.routes.js`

- `apps/client/api/src/services/notification.service.js`

- `apps/client/api/src/services/domainEvents.service.js`

- `apps/client/api/src/models/ChatMessage.js`



## 30. Reviews, complaints and Admin control center

Operational oversight connects booking feedback with role-scoped staff actions.

### Patient and provider feedback
Completed eligible bookings support reviews; feedback/report endpoints enforce booking participant and scope. Ratings can be publicly displayed according to visibility and provider summary rules, while the patient sees owned reviews. Reports and complaint attachments are private and require authorization; upload admission and scanner integration apply as configured. Do not store medical/private details in public Community posts or reviews. Admin feedback routes provide moderation and review visibility.
### Admin workspace
The dashboard and feature modules cover staff/permissions, audit, patient/provider verification, profession/category/catalog, service assessment, patient requests/bookings, finance, notifications and Community moderation. Each area has a distinct Admin route family. Permission-specific UI and backend checks should align; restricted staff should never receive full sensitive records because another module is accessible.
### Scope limits
Assigning complaints to a particular staff member, reporting an individual rating through a dedicated workflow, partial exceptional refunds, fully implemented general Settings and direct website contact submission were not added automatically during the audit because they require product decisions. Historical/legacy files remain in source. Do not present these as accepted features without confirming their implementation.
### Acceptance
Use a completed booking to write one permitted review, test visibility change, unrelated user's access denial and attachment scanning, staff report moderation and audit attribution. Check navigation and localization; real Admin browser interactions and component builds remain open.



**Source anchors:**

- `apps/client/api/src/routes/feedback.routes.js`

- `apps/client/api/src/models/Rating.js`

- `apps/client/api/src/models/UserReport.js`

- `apps/admin/api/src/routes/feedbackRoutes.js`

- `apps/admin/web/src/features/feedback`

- `apps/admin/api/src/routes/index.js`



## 31. Community product and public content

Provider-authored educational content creates a discovery path while preserving existing account roles.

### Permissions and business value
Guests can browse/read published posts. Signed-in patient/provider accounts can like, comment, save, follow and report subject to route policy. Publication requires active provider and professional approval (`canPublish` checks role/isActive/isApproved), not approval for a specific service. Authors can edit/remove owned posts and authorized staff moderate content. Public profile post carousels connect articles to providers; SEO-friendly public content and sitemap support discovery. No conversion uplift is claimed without measurement.
### Content and moderation
Community categories include general, physiotherapy, nursing, elderly-care, speech, home-care and rehabilitation. Posts are published under existing provider identity. `publicText` validates length/characters and detects examples of private email/phone/identity numbers, but is not comprehensive medical moderation. Report reasons include misinformation, privacy, harassment, spam and other. Admin routes scope viewing, reports, deleting posts/comments, locks, audit and category management using explicit permissions. Staff moderation decisions must not leak private user data.
### Acceptance
Guest writes denied; patient publish denied; unapproved/inactive provider denied; approved provider allowed; service-specific access not required. Test public SEO feed, post author ownership, comments/reactions/bookmarks/follows, reporting, moderator deletion and cache invalidation. Confirm privacy of saved lists and notifications to authors. Use non-sensitive educational demo content and no clinical efficacy claims.



**Source anchors:**

- `apps/client/api/src/community/policy.js`

- `apps/client/api/src/community/routes.js`

- `apps/admin/api/src/community/routes.js`

- `apps/client/web/src/features/community`

- `docs/community/SETUP.md`



## 32. Community database, cache, queues and media

The feature has separate persistence and asynchronous media handling, but remains integrated with the core platform.

### Separate persistence
Community store defines Post, Comment, Reaction, Bookmark, Follow, Category, Report, Audit, Outbox and Upload on a distinct MongoDB connection/database. Interaction uniqueness (user/post, reporter/post, user/kind/target), status and cursor indexes support queries and moderation. Outbox eventKey is unique, completed event retention is declared, and lease fields support recovery. Core provider/user IDs are logical cross-database references; authorization is rechecked from core state, not cached as a permission.
### Redis roles
Cache stores candidate ordering and public display summaries, not private content or authorization. Feed candidates are rechecked for published state in Mongo; short TTL and generation invalidation improve consistency. Cache may degrade to database reads. Writes use atomic Redis rate counters separate from evictable cache. Queue Redis is the default rate store or configure a dedicated noeviction instance; distinct logical DB numbers on one evictable instance are not sufficient. Missing required write rate service fails closed.
### Worker and media
Approved provider media upload validates input, uses private stage shared with worker, enqueues processing, converts images to WebP/derivatives with Sharp and uploads to dedicated Community R2. Outbox worker claims leased events and sends core notifications. Mongo and R2 boundaries are distinct; actual two-replica shared-stage and retry behavior must be tested. Prefer one Community worker until shared storage and concurrency acceptance.



**Architecture:** [Community and search infrastructure](architecture/09_community.svg)

**Source anchors:**

- `apps/client/api/src/community/store.js`

- `apps/client/api/src/community/cache.js`

- `apps/client/api/src/community/worker.js`

- `apps/client/api/src/community/media.js`

- `apps/client/api/src/community/outbox-lease.js`

- `docs/community/SETUP.md`



## 33. Private evidence, catalog and public media storage

Storage classes and access policies are separated; upload admission is not a lifetime cloud quota.

### Storage classes
Private patient/provider evidence and report attachments use scoped R2 object keys, metadata, SHA-256 and authorized signed retrieval. Catalog media and Community public derivatives use separate bucket/configuration. Configuration guards reject known private/public bucket or credential reuse; actual cloud ACL/IAM and signed-link behavior need independent checks. Legacy private local files are served through guarded routes, not a generic public upload directory. Public profile/landing assets are not private evidence.
| Admission scope | Initial code policy |
| Client multipart | 5 MiB file; one file per request; 50 admitted attempts/account/fixed 24h |
| Client concurrency | 8/process; 2/account/process |
| Legacy local storage | 500 MiB and 1,000 files per user directory; advisory under concurrency |
| Local/stage capacity | 256 MiB minimum free plus file headroom |
| Admin catalog | 100 admitted/staff/fixed 24h, existing short-window cap, process limits |
### Validation and limits
MIME/size, decoding and signature checks, evidence scanner (ClamAV configured; production fail-closed where required), scope and account limits reduce abuse. The limits count attempts, not exact bandwidth; per-process limits do not guarantee global concurrency. There is no strict permanent R2 quota across all versions/derived/orphaned objects. Do not delete historical medical evidence to enforce quota. Review retention, isolated read-only inventory and backup/restore first.



**Architecture:** [Storage and evidence lifecycle](architecture/12_storage_lifecycle.svg)

**Source anchors:**

- `apps/client/api/src/middleware/uploadProtection.js`

- `apps/admin/api/src/middlewares/catalogUploadProtection.js`

- `apps/client/api/src/services/r2.service.js`

- `apps/client/api/src/services/documentUpload.service.js`

- `apps/admin/api/src/services/catalogMediaService.js`

- `docs/UPLOAD-PROTECTION-11.4.md`



## 34. Security and privacy threat model

Treat patient evidence and account/session state as high-sensitivity assets; default to human review when checks are unavailable.

| Risk | Source control / remaining gate |
| Account takeover | Rate counters, OTP bounds, Google audience checks, reset/session revocation; real OAuth/mail and proxy checks |
| Broken authorization | Role, owner and staff permission checks; independent staff sessions; test unrelated users |
| Evidence disclosure | Private keys, signed access, ownership, no-store, legacy route guard; verify real IAM, logs and URLs |
| Spoofed identity | Bounded secure camera, evidence digest, optional passive model; no genuine liveness or issuer proof |
| Duplicate financial write | Transactions and idempotency keys; actual Mongo replica-set and reconciliation gate |
| Resource abuse | Upload caps, bounded pagination/polling, Redis/Mongo counters; ingress/load limits still required |
| Community misuse | Public text validation, author eligibility, reports and moderator scopes; human review required |
### Operational requirements
Use HTTPS, exact CORS origins, trusted proxy configuration, least-privilege DB/R2 credentials and protected internal workers. Separate Client and Admin secrets, store them outside Git, redact logs and rotate exposed credentials. Do not include patient data in test fixtures. AI consent, withdrawal, retention and model licensing require explicit governance. Security headers and unit tests are not proof of regulatory compliance or penetration-test acceptance.



**Architecture:** [Security and privacy architecture](architecture/11_security_trust.svg)

**Source anchors:**

- `docs/SECURITY-DEPLOYMENT-10.3.md`

- `docs/ADMIN-DISTRIBUTED-RATE-LIMIT-11.3.md`

- `docs/UPLOAD-PROTECTION-11.4.md`

- `apps/client/api/src/config/httpSecurity.js`

- `apps/admin/api/src/middlewares`



## 35. Concurrency, performance and retry design

Consistency improvements use bounded processing, unique keys, transactions and recoverable work.

### Data consistency
Request timer tasks use conditional state changes to avoid overwriting newer scheduling/assignment decisions. Expiry and closing offers occur transactionally where implemented; cancellation/payment conflicts and duplicate notifications receive guards. Offer and booking selection rely on unique and partial indexes. Legacy balance and ledger update together, and simulation retries use journal keys. Identity review/draft mutations coordinate revisions and transactions.
### Async processing
Community outbox uses leases and retry recovery; verification worker tracks state, attempts, lease and current evidence. Lease duration defaults are engineering parameters, not throughput measurements. Durable Mongo records help recover queued work; a queue is not the only truth. Failures should be visible and unavailable model output must not become approval. Worker health monitors recent successful cycles, not every job.
### Performance design and open work
Candidate batching avoids fixed 500-provider cap. Timer processing handles beyond earlier 200-row limits. Rate and upload controls bound resource use; long polling and pagination limits protect API processes. Cache/queue separation avoids eviction-related rate bypass. Actual latency, memory, queue backlog, DB write pressure and multi-replica stage handling are unmeasured. Benchmark realistic isolated traffic and tune parameters; do not claim production readiness from fixture size.
### Acceptance
Run simultaneous selection, cancellation/payment, staff decision vs evidence upload, duplicate worker event, process interruption and retry. Use actual replica set and multiple workers, measure final state and duplicate events. Verify declared indexes exist. Check load behavior at representative traffic and media sizes.



**Architecture:** [Concurrency, retries and failure containment](architecture/14_concurrency.svg)

**Source anchors:**

- `docs/MULTI-REPLICA-11.5.md`

- `apps/client/api/src/services/requestTimers.service.js`

- `apps/client/api/src/community/outbox-lease.js`

- `apps/client/api/src/verification-ai/recovery.js`

- `scripts/verification/multi-replica-mongo.integration.cjs`



## 36. Operational health and observability

Liveness and readiness are explicit but intentionally limited probes.

| Process | Development default / health |
| Client Web | :3000; selected root HTTP status |
| Admin Web | :5173; selected root HTTP status |
| Client API | :5000; /health/live, /health/ready |
| Admin API | :5001; /health/live, /health/ready; legacy /api/v1/health |
| Community worker | optional :5102; live/ready |
| Verification worker | optional :5103; live/ready |
| AI service | host example :8002 (container :8000); /health |
### Semantics
Core readiness pings default Mongo and returns sanitized status; liveness is process HTTP response. Worker readiness requires configured dependency connection/queue conditions plus recent successful cycle (120-second initial threshold). Before first successful cycle, after failures, or stale heartbeat, readiness is 503; later successful cycles recover. AI health is liveness, not model or inference readiness. Probes do not prove R2, transactions, permissions, actual browser behavior or full feature success.
### Operations
Run `node scripts/verification/check-operational-health.cjs --web --community --verification-ai` from root for selected deployed features. Configure health ports only on protected interfaces, distinct per local replica. Set actual health URLs through shell overrides where necessary; no credentials in URL. Add monitoring for job age/backlog, errors, retries, request timer activity, DB load, storage and latency. Verify outage/recovery rather than restarting all processes indiscriminately.



**Architecture:** [Deployment and operational readiness](architecture/13_deployment_operations.svg)

**Source anchors:**

- `docs/OPERATIONAL-HEALTH-11.2.md`

- `apps/client/api/src/config/operationalHealth.js`

- `apps/admin/api/src/config/operationalHealth.js`

- `scripts/verification/check-operational-health.cjs`



## 37. Development setup and configuration

Install into a clean isolated copy; merge only after preserving local configuration and public assets.

### Prerequisites and merge
Use Node 22.22.2+ within 22.x, Python 3.11 and accessible package registries. Keep original `apps/client/web/public` and all actual .env files; they are intentionally absent. Back up/commit local work, copy the new source without deleting unrelated files, and review the change manifest. Both APIs must use the same core database; isolated tests need disposable test database names, a replica set and no production credentials. Use separate Community DB and distinct Redis cache/queue/rate/verification roles. Create scoped private/public R2 configuration, SMTP and ClamAV only where needed.
### Dependency steps
From each application folder use npm ci only after lock validation. Client API `ioredis`/`bullmq` mismatch is a known gate: on a connected machine run `npm install --package-lock-only --ignore-scripts`, review the generated lock and resolve any registry/version errors, then `npm ci`. Do not change versions or use --force to mask incompatibilities. Install Python base/test or optional model pins in isolated virtual environment. Run check-python-dependencies and check-dependency-locks. Detailed key inventory contains names only.
### Launch order
Start isolated Mongo replica set, Redis role instances and optional scanner/storage services. Start Client API and Admin API in separate terminals (`npm run dev`); then Client Web and Admin Web (`npm run dev`). Start enabled Community/Verification workers from Client API (`npm run community:worker`, `npm run verification:worker`), and optional local AI service. Health checks are diagnostic; run actual acceptance before enabling optional features. Ports are configurable.



**Source anchors:**

- `apps/client/api/.env.example`

- `apps/admin/api/.env.example`

- `apps/client/web/.env.example`

- `apps/admin/web/.env.example`

- `apps/ai/verification/.env.example`

- `docs/acceptance/DEPENDENCIES-11.6.md`

- `docs/acceptance/BUILD-LIVE-11.7.md`



## 38. Feature flags and environment matrix

Feature flags must align across the relevant process boundaries; keep real values private.

| Capability | Relevant keys (not secret values) |
| Core database | MONGO_URI, MONGO_DB_NAME, MONGO_AUTO_INDEX |
| Client trust/auth | JWT_ACCESS_SECRET, JWT_REFRESH_SECRET, JWT_PENDING_SECRET, SESSION_IDLE_TIMEOUT, CLIENT_PUBLIC_URL, CLIENT_CORS_ORIGINS, CLIENT_TRUST_PROXY |
| Staff trust/auth | JWT_SECRET, MFA_ENCRYPTION_KEY, CORS_ORIGINS, TRUST_PROXY |
| Client/Staff proxies | CLIENT_API_URL, NEXT_PUBLIC_SITE_URL, VITE_API_BASE_URL, VITE_PROXY_TARGET |
| Community | COMMUNITY_ENABLED on both APIs, NEXT_PUBLIC_COMMUNITY_ENABLED, VITE_COMMUNITY_ENABLED, COMMUNITY_MONGODB_URI, COMMUNITY_DB_NAME, COMMUNITY_REDIS_URL, COMMUNITY_QUEUE_REDIS_URL, COMMUNITY_RATE_REDIS_URL, COMMUNITY_MEDIA_STAGE |
| Patient evidence | PATIENT_CAMERA_CAPTURE_REQUIRED, PATIENT_ID_BACK_REQUIRED, PATIENT_SELECTIVE_RESUBMISSION_ENABLED, VERIFICATION_ASSISTANCE_ENABLED |
| Verification AI | VERIFICATION_AI_ENABLED, VERIFICATION_AI_URL, VERIFICATION_AI_SECRET, VERIFICATION_REDIS_URL, AI_FACE_ENABLED, AI_OCR_ENABLED |
| Provider AI | PROVIDER_IDENTITY_AI_ENABLED, PROVIDER_IDENTITY_AI_REVIEW_ENABLED, PROVIDER_DOCUMENT_AI_ENABLED, PROVIDER_DOCUMENT_BACKGROUND_ENABLED, SERVICE_DOCUMENT_AI_ENABLED, SERVICE_DOCUMENT_ADVISORY_REVIEW_ENABLED |
| Document adapters | AI_DOCUMENT_ENABLED, AI_PDF_TEXT_ENABLED, AI_PDF_SCAN_ENABLED |
| Health | COMMUNITY_WORKER_HEALTH_PORT/HOST, VERIFICATION_WORKER_HEALTH_PORT/HOST |
### Configuration safety
Review complete local templates and code for exact R2, scanner, SMTP and other optional settings; see extracted environment inventory. Feature flags are opt-in, not evidence of deployment. Configure private AI secret on worker/service only; do not expose secrets in frontend `NEXT_PUBLIC_` or `VITE_` variables. Keep live feature flags disabled until acceptance. Restart processes after changing server settings and rebuild public frontend flags when required.



**Source anchors:**

- `reference/Environment_Variables.csv`

- `docs/community/SETUP.md`

- `docs/verification/T14B.12-AI-Setup.md`

- `docs/OPERATIONAL-HEALTH-11.2.md`



## 39. Testing strategy and evidence interpretation

Unit, integration, live acceptance and model evaluation are separate evidence levels.

### Recorded Task 13 regression
The recorded run has 826 passing reported results, 16 dependency-blocked/failing results, and exit code 1. The recorded breakdown includes Client API 336, Admin API 122, Client Web 162, Admin Web 14, Python AI 44, AI HTTP 11, model tools 14, liveness pilot 5 and additional regression 118. This is a reported test-result aggregation, not a fresh count of unique independent tests. Python model adapters were not installed/validated. The linked HTTP tests used actual local FastAPI with synthetic evidence and database/storage/queue doubles. They did not perform a physical camera capture, real R2, real Mongo/Redis or actual Admin approval.
### Test source and acceptance
The code inventory includes 139 test/spec/integration source files found by naming convention. Some are static, some use doubles and some are opt-in live tests. Guarded release runner refuses production mode or actual .env files, checks Node version/locks, runs regression and lint/build where dependencies exist, and optionally real loopback Mongo/Redis. It returns incomplete status even when automated subset passes. Do not treat a successful `--plan` as actual acceptance.
### Quality gates
Use documented acceptance scenarios and positive/negative expected outcomes. Save commands, versions, exit codes and sanitized logs with synthetic fixture IDs. A blocked test remains blocked; no new source code was executed against live services in this documentation revision. Actual dependency audit, production build, browser, cloud, model accuracy and load/security remain open.



**Source anchors:**

- `docs/verification/Task-13-Final-Acceptance.md`

- `scripts/verification/run-regression.cjs`

- `scripts/verification/run-release-gates.cjs`

- `reference/Test_Source_Inventory.csv`

- `Task13_Evidence.zip`



## 40. Release risks, mitigation and outstanding gates

Submission completeness is not production readiness. Every material blocker is carried forward.

| Gate | Required evidence before release |
| Dependency reproducibility | Resolve Client API lock; supported runtime; all npm ci and Python pins; audit |
| Production builds | Both web builds/typechecks/lint; component and full regression exit success |
| Database integrity | Real isolated Mongo replica set; indexes, transactions, concurrent finance and review; reconcile historical balances |
| External services | Private R2 and scoped media buckets, Redis roles/noeviction, BullMQ workers, SMTP/Google and ClamAV where enabled |
| AI | Actual weights/consented model smoke + cohort acceptance, failure behavior and latency; no automatic approval |
| Browser and camera | Physical desktop/mobile, trusted HTTPS QR, AR/EN, accessibility, denied permission/foreign sessions, complete Admin decision |
| Performance/security | Ingress, CORS/proxy, load, queue backlog, upload quotas, audit and privacy/legal review |
| Business decisions | Exceptional refunds, complaint assignment, settings/contact, explicit account linking and retention; validate scope |
### Rollout principle
Deploy all mutually compatible API/frontend/worker versions together after acceptance, with migrations/index review and safe backups. Keep optional Community/AI and capture features disabled until validated. Monitor, roll back by restoring compatible source/configuration and feature flags; do not flush queues or delete evidence/legacy data blindly. No medical, security, financial, legal or production certification is claimed.



**Source anchors:**

- `docs/verification/Task-13-Final-Acceptance.md`

- `docs/acceptance/T15-T45-RELEASE-GATES.md`

- `docs/acceptance/BUILD-LIVE-11.7.md`

- `docs/MULTI-REPLICA-11.5.md`



## 41. Source audit and documentation handoff

The new graduation documentation is generated from the Task 13 source candidate and its recorded evidence.

### Inventory and provenance
This revision reopened and inspected `Tabibi-Go-V2-Final-Task13-Release-Candidate.zip` (1,521 files), app manifests, router mounts, model definitions, service functions, page routes, configuration templates and verification reports. The reference bundle contains 415 literal resolved route/mount registrations (including aliases/factory mounts), 423 literal local route/mount registrations, 78 model files, 182 explicit index declarations, 60 frontend route patterns, 108 service/module files, 114 Node dependency declarations and 139 test-source files. The inventories are static approximations: factory/dynamic routing, implicit indexes, nested fields and runtime behavior require source inspection. API health and Python endpoints are documented separately.
### Package navigation
Project_Documentation is the functional/technical specification. Project_Proposal explains the problem, scope, method and acceptance. Final_Presentation is the defense deck. Architecture_Atlas is the visual technical reference (editable DOT and SVG plus PNG). Technical_Reference documents router, model, dependencies and configuration extracts. Test_Plan_and_Results and acceptance matrix retain the blockers. User_and_Technical_Manual provides operator and role runbooks. README provides links and release status.
### Integrity and exclusions
The previous Task 14 generated documentation is not the baseline. The new bundle uses Task 13 and the user-supplied original infographic, retains its original top design with a matching added V2 section and qualified historical metric. Application code, package files, local asset references and original source files are preserved; only the root README is deliberately replaced, with the original archived. No actual .env, local public directory, team names, live URLs, model weights or new live screenshots are invented.



**Source anchors:**

- `reference/Baseline_File_Manifest.csv`

- `reference/Source_Inventory_Summary.json`

- `reference/API_Routes_Resolved.csv`

- `reference/Model_Inventory.csv`

- `docs/verification/Task-13-Final-Acceptance.md`

