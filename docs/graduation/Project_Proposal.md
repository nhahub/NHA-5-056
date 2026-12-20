# Project Proposal

Problem definition, scope, solution, delivery methodology & governance

**DEPI 2026 · Task 13 source baseline · release candidate**



## 01. Project abstract

Tabibi Go: trusted access to home healthcare through a managed, bilingual marketplace.

Home healthcare can be difficult to arrange when patients rely on disconnected referrals and cannot easily compare a provider's qualifications, availability and service fit. Tabibi Go proposes a bilingual digital marketplace connecting patients to professionally reviewed providers through an official service catalog, structured open/direct requests, offers and tracked bookings. A separate administrative control plane manages identities, credentials, practical service assessments, operations, finance and feedback. Community adds educational provider content and public discovery.
The project is designed as four principal web/API applications backed by shared MongoDB, with a separate Community database, Redis/BullMQ workers, private R2 evidence and an optional consented AI verification service. Recent enhancements introduce same-device camera capture, document intelligence, reliability controls and operational health checks. Human staff make final verification decisions; payment is explicitly simulated. This is a graduation software candidate, not a regulated healthcare service or production-certified identity platform.
### Proposed outcome
Deliver demonstrable patient, provider and staff journeys; an architecture and code-traceable documentation package; reproducible setup and acceptance procedures; and transparent evidence of what is implemented, tested in isolation or still blocked. The proposal distinguishes original planned scope, delivered source and next acceptance work. The project's final team roster, mentor, formal submission template and budget approval are not provided and must be confirmed before official submission.



**Source anchors:**

- `apps/client/api/src/app.js`

- `apps/admin/api/src/routes/index.js`

- `docs/verification/Task-13-Final-Acceptance.md`



## 02. Problem statement and beneficiaries

Design for reduced coordination friction, not unsupported claims of clinical benefit.

### Problem definition
Patients with mobility limitations, rehabilitation needs, chronic conditions or home nursing needs may struggle to locate an appropriate provider. Families may coordinate appointments across calls and messages, have limited visibility into qualifications, and lack a standardized request and feedback record. Providers may need structured access to relevant requests and a consistent scheduling/finance view. Staff need controls for provider suitability, credential review and content moderation.
### Stakeholders
| Stakeholder | Need | Proposed outcome |
| Patient / caregiver | Convenient discovery and understandable status | Browse, request, compare, book and track in Arabic/English |
| Provider | Professional access and relevant demand | Verified workspace, service access, offers, visits and wallet |
| Operations staff | Controlled approvals and auditability | Review queues, service catalog, assessments, reports and finance |
| Project team | Maintainable deliverable and evidence | Modular apps, documented contracts, reproducible acceptance |
### Value hypothesis
Consolidating discovery, eligibility, request comparison and follow-up may reduce coordination time and improve transparency. Measure task completion rate, time to create/accept a request, successful visit status completion, accessibility and user feedback in a consented pilot. No market size, revenue, conversion increase or patient outcome is asserted without data.



**Source anchors:**



## 03. Objectives and success measures

Use measurable acceptance criteria and identify evidence still needed.

| Objective | Proposed acceptance measure |
| O1: Bilingual UX | Required role journeys complete in English and Arabic; verify RTL/LTR, responsive and accessible controls |
| O2: Controlled trust | All positive/negative role, ownership and approval scenarios pass; one final staff decision per current verification |
| O3: Reliable marketplace | Complete open and direct requests; concurrent selection yields one accepted offer/booking |
| O4: Financial consistency | All synthetic success/decline/refund/settlement/retry cases reconcile exactly in minor units |
| O5: Community safety | Guest read; patient interactions; approved provider post; scoped moderation and private data checks |
| O6: AI assistance | Real model smoke/cohort results evaluated against stakeholder-approved error/availability targets; manual fallback on unavailable |
| O7: Deployment readiness | Reproducible install/build, actual service integration and full E2E evidence; no unresolved critical blocker |
### Evaluation method
Measure outcomes on disposable fixtures and a representative approved dataset. Capture actual logs/exit codes and review results independently. Source completion and isolated test success are interim milestones, not a substitute for live acceptance. Set numeric latency, load and model targets only after requirements and hardware/traffic assumptions are approved. The final Task 13 regression is recorded, not rerun by the documentation project.



**Source anchors:**



## 04. Scope and functional deliverables

Define the project boundary before accepting new work.

### Core deliverables
- Client Web, Client API, Admin Web and Admin API with Arabic/English UI, authentication, catalog and role-based workspaces.
- Patient identity verification, secure camera/QR, professional provider onboarding, service-specific document and practical assessment, staff review.
- Marketplace requests/offers, scheduling, booking, simulated payment and provider finance, chat, notifications, reviews and complaints.
- Community browsing, interaction, eligible publication and moderation; separate data/cache/queue/media support.
- Optional AI identity/document advisory, background processing, data integrity and operational health checks.
- Technical documentation, architecture diagrams, source inventory, proposal, defense presentation, infographic, operator manual and test plan.
### Out of scope / later decisions
Real payment gateway, clinical diagnosis/treatment, emergency services, issuer authenticity and fully validated active liveness. Full exceptional refund workflow, assignment of complaints, settings/contact enhancements and explicit account linking require scope decisions. No claims of clinical efficacy, regulatory or production certification. Preserve legacy source and history; do not remove data without approved retention policy.
### Constraints
The owner retains local public media and secrets. No real patient biometric data is supplied. Actual package registry and external service access are needed for final acceptance. Keep the project in release-candidate state until all agreed gates pass.



**Source anchors:**



## 05. Proposed solution and architectural rationale

Four application boundaries keep patient/provider experiences separate from staff authorization.

Client Web provides public and role-aware patient/provider interfaces, while Admin Web provides a separate staff control plane. Their dedicated Express APIs share core Mongo records to synchronize identity, services, bookings and finance. Community uses separate data storage and workers to avoid mixing content/media with medical evidence. Redis cache and queues serve distinct purposes; Cloudflare R2 supports private signed evidence and separately scoped media. Python FastAPI is an internal optional verification service. It returns sanitized advice rather than an identity decision.
### Rationale and trade-offs
Next.js supports localized public discovery and server-rendered pages; Vite/React supports a dedicated staff workspace. MongoDB fits document-rich records but requires explicit schema discipline, unique indexes and replica-set transactions for correctness. Workers decouple slower image/AI tasks from interactive API requests; retries introduce idempotency and observability requirements. Separate cache/queue/rate resources reduce eviction risk but increase operational complexity. The current Mongo-backed auth counters share state across replicas at the cost of additional writes.
### Alternatives considered
A single application could reduce deployment overhead but would mix staff/client surfaces; the selected architecture uses the existing four apps and distinct trust policies. Automatic biometric approval is excluded in favor of human review. Live payments are excluded in favor of deterministic simulation. No infrastructure migration is implied by these design choices.



**Architecture:** [System context](architecture/01_system_context.svg)

**Source anchors:**

- `apps/client/api/src/app.js`

- `apps/admin/api/src/app.js`

- `docs/OPERATIONAL-HEALTH-11.2.md`



## 06. Implementation methodology and work breakdown

Iterative source-driven delivery with independent acceptance gates.

| Workstream | Deliverable / checkpoint |
| W1 Product and requirements | User roles, business process, success and scope criteria |
| W2 Foundation | Locale, account/session, separate Admin, shared core data |
| W3 Trust and catalog | Patient/provider review, official catalog, service-specific assessment |
| W4 Marketplace | Public/direct requests, offers, booking/visit, payment simulator |
| W5 Engagement | Chat, notifications, feedback, Community/SEO |
| W6 Verification enhancement | Camera, AI adapters, consent, advisory, recovery and model evaluation |
| W7 Hardening | Finance consistency, rate/upload controls, batching, health, concurrency |
| W8 Acceptance and handoff | Code inspection, isolated tests, real gates, docs, presentation |
### Iteration procedure
For each change, identify requirement, code paths and expected failure behavior; implement in a separate working copy; run targeted tests then regression; record blocker and risk. Preserve all files and local asset paths. Review dependencies and shared model changes before merge. This WBS describes the cumulative project and proposed validation order, not unverified person-hours or a promised future timeline.



**Source anchors:**



## 07. Project planning and team responsibilities

Use a role-based plan until the official team roster is confirmed.

| Role (assignment pending) | Responsibilities |
| Product / coordinator | Requirements, milestones, scope, demo coherence, stakeholder sign-off |
| Client frontend | Responsive AR/EN workflows, camera UI, session behavior, accessibility |
| Admin frontend | Staff workflow, permissions, operations/finance/moderation UX |
| Backend / data | APIs, domain services, shared schemas, consistency, migrations/indexes |
| AI / infrastructure | Verification adapters, workers, Redis/R2, privacy, deployment probes |
| QA / documentation | Test fixtures, positive/negative acceptance, evidence, code traceability, defense |
### Proposed milestone exit criteria
M1: approved workflow and roles; M2: source-complete core journey; M3: verification/community additions; M4: hardening and isolated regression; M5: reproducible build and live acceptance; M6: approved presentation/document package. Actual team names, mentor and DEPI deadlines must be supplied by the team, not invented here. The recorded Task 13 candidate has reached source-level delivery and partial regression; M5 remains open.
### Change control
Document any new requirement, assess dependencies/security/UX/retention, agree acceptance tests, preserve rollback, and update documentation after implementation. Distinguish product decisions from fixes. Do not add unsupported production promises to graduation material.



**Source anchors:**



## 08. Resource, cost and deployment assumptions

Budget planning requires actual provider quotes and expected traffic, not fabricated prices.

| Resource | Cost driver to estimate |
| Web/API hosting | Four app workloads, runtime replicas, CPU/memory and network egress |
| MongoDB | Core and Community storage, indexes, replica set, backup and usage tier |
| Redis | Cache and non-evicting queue/rate/verification instances, memory and ops |
| R2 | Private evidence plus catalog/community storage, operations and retention |
| AI compute | CPU/GPU requirement, model memory/latency, weights and concurrency |
| Email/scanning | SMTP volume, scanner resources, delivery monitoring |
| Human operations | Staff review, moderation, support, incident handling and privacy |
### Estimation method
Measure pilot requests/day, average evidence bytes, derived media size, retention duration, job throughput, CPU time, peak concurrent users and database queries. Apply current provider pricing to low/base/high usage scenarios and include backup/observability and safety margin. No costs, revenue forecasts or free-tier capacity are asserted by this document. Test local services before making hosting decisions. Use least-privilege isolated resources and ensure provider licensing for all optional model assets.



**Source anchors:**



## 09. Risk register and mitigation

Track risks by impact and require evidence to close them.

| Risk | Impact | Mitigation / owner |
| Package lock mismatch | High | Resolve connected install, review lock, run build / backend-QA |
| Shared data/transaction mismatch | High | Replica-set tests, indexes, migration/financial reconciliation / data |
| Private evidence leak | High | Signed scoped access, separated buckets, retention and privacy review / security |
| Unvalidated AI inference | High | Consented fixtures, independent labels, fallback and licence review / AI |
| Camera/QR access failure | Medium-high | Same-device localhost, trusted HTTPS, manual assistance and device tests / frontend-QA |
| Queue/cache outage | High | Separate roles, readiness, retry/lease and outage tests / infrastructure |
| Resource exhaustion | High | Admission caps, ingress limits and benchmark / infrastructure |
| Scope creep | Medium | Keep partial refunds/settings/new workflows subject to approval / coordinator |
| Incomplete graduation proof | Medium | Evidence-backed deck and documentation; avoid false readiness claims / team |
### Release decision
Critical financial, access-control, privacy and build/integration blockers prevent production acceptance. Risk owners must record actual outcomes; passing mock tests alone do not close real-service risks. A feature flag can reduce exposure during staging but is not a substitute for acceptance.



**Source anchors:**



## 10. Deliverables and evaluation plan

A complete graduation package with explicit acceptance criteria.

| Deliverable | Acceptance |
| Source ZIP | Complete supplied Task 13 code preserved; local public/.env excluded intentionally; integrity manifest |
| Documentation | Source-grounded feature, API, model, configuration, operations and limitations |
| Architecture Atlas | System, application, trust, database, AI, provider/booking, Community, storage, operations and concurrency views |
| Infographic | Original user design plus V2 enhancements and correctly qualified test metrics |
| Final presentation | Clear narrative, images and diagrams, demo journey, evidence and open gates |
| Test plan | Traceable positive/negative scenarios, environment guards and blockers |
| Setup/manual | Reproducible install/run, role walkthrough, health and troubleshooting |
### Evaluation session
Present problem/value, role journeys, architecture and verification safeguards, then show a coherent synthetic booking flow when available. Explain the distinction between professional approval and service approval, simulated vs real payment, and AI advisory vs final human decision. Demonstrate local camera only on approved fixture. Use recorded evidence for unavailable services and state it is recorded. Submit documentation and official metadata after team review; no names or mentor information are fabricated.



**Source anchors:**

