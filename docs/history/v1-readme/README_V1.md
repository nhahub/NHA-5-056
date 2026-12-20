> [!NOTE]
> Archived V1 README, kept for reference. Its images are in [`readme-assets/`](readme-assets/) and its inventories in [`readme-reference/`](readme-reference/); links written for the old layout may not resolve. The current README is at the [repository root](../../../README.md).

<div align="center">

<img src="docs/readme-assets/repository-banner.png" alt="Tabibi Go — home healthcare marketplace, DEPI 2026" width="100%" />

# Tabibi Go

**A connected home-healthcare marketplace built around verified providers, patient choice and accountable operations.**

![DEPI 2026](https://img.shields.io/badge/DEPI-2026-0A2342?style=for-the-badge) ![React 19](https://img.shields.io/badge/React-19-087E8B?style=for-the-badge&logo=react&logoColor=white) ![Next.js 16](https://img.shields.io/badge/Next.js-16-111827?style=for-the-badge&logo=nextdotjs) ![Node.js 22](https://img.shields.io/badge/Node.js-22-287D60?style=for-the-badge&logo=nodedotjs&logoColor=white) ![MongoDB](https://img.shields.io/badge/MongoDB-Atlas%20compatible-16845B?style=for-the-badge&logo=mongodb&logoColor=white)

![Arabic and English](https://img.shields.io/badge/Localization-Arabic%20RTL%20%7C%20English-087E8B?style=flat-square) ![Architecture](https://img.shields.io/badge/Architecture-4%20applications-0A2342?style=flat-square) ![Payment](https://img.shields.io/badge/Payments-Simulation%20only-F59E0B?style=flat-square) ![Status](https://img.shields.io/badge/Status-Development%20candidate-F59E0B?style=flat-square)

**Digital Egypt Pioneers Initiative (DEPI) · Software Development · React Frontend Web Developer**

[Infographic & Video](#project-showcase) · [Product](#1-product-overview) · [Features](#4-feature-catalog) · [Architecture](#6-system-architecture) · [Security](#10-security-and-privacy) · [Setup](#13-local-development) · [QA](#16-quality-assurance-and-release-readiness)

</div>

---

> [!IMPORTANT]
> This README describes the supplied consolidated Feature 13 **development candidate**, not a production-certified healthcare system. Features are present at source level unless otherwise qualified. Live Atlas/R2 connectivity, production builds, complete role-based end-to-end acceptance and security remediation are still unverified. The payment system is a simulator; it never processes real money. See the [acceptance report](docs/acceptance/FINAL_ACCEPTANCE_REPORT.md).

## Project Showcase

### Graduation Project Infographic

<p align="center">
  <a href="docs/readme-assets/ss.png">
    <img
      src="docs/readme-assets/ss.png"
      alt="Tabibi Go — Complete Project Infographic"
      width="100%"
    />
  </a>
</p>

*Presentation infographic supplied by the project team. The 279/280 (99.6%) figure is a historical reported check result, not current acceptance evidence. The six security controls figure is a presentation-level grouping, not an exhaustive inventory or security certification. See [security and privacy](#10-security-and-privacy) and [quality assurance](#16-quality-assurance-and-release-readiness) for source-level details and limitations.*

### Project Demo Video

<p align="center">
  <a href="https://drive.google.com/file/d/1z9amVfNLEzvEjJx4eOiuCxfEiJjaI2OG/view?usp=drivesdk"><img src="https://img.shields.io/badge/Watch_Project_Demo-Google_Drive-0E9AA7?style=for-the-badge&logo=googledrive&logoColor=white" alt="Watch Project Demo on Google Drive" /></a>
</p>

[Open the project demo video on Google Drive](https://drive.google.com/file/d/1z9amVfNLEzvEjJx4eOiuCxfEiJjaI2OG/view?usp=drivesdk). Video playback opens on Google Drive; access depends on the owner's sharing permissions.

---

## Contents

| Product & experience | Engineering & operations |
| --- | --- |
| [1. Product overview](#1-product-overview) | [6. System architecture](#6-system-architecture) |
| [2. Project at a glance](#2-project-at-a-glance) | [7. Technology stack](#7-technology-stack) |
| [3. Users and interfaces](#3-users-and-interfaces) | [8. Shared database and integrity](#8-shared-database-and-integrity) |
| [4. Feature catalog](#4-feature-catalog) | [9. API reference](#9-api-reference) |
| [5. Business lifecycle](#5-business-lifecycle) | [10. Security and privacy](#10-security-and-privacy) |
| [11. UI, localization and performance](#11-ui-localization-and-performance) | [12. Repository organization](#12-repository-organization) |
| [18. Demonstration guide](#18-demonstration-guide) | [13. Local development](#13-local-development) · [14. Configuration](#14-environment-configuration) |
| [19. Documentation and handoff](#19-documentation-and-handoff) | [15. Payments in development](#15-payment-simulator-and-finance) · [16. QA](#16-quality-assurance-and-release-readiness) · [17. Deployment](#17-deployment-and-operations) |

## 1. Product overview

Tabibi Go is a bilingual digital marketplace for home healthcare. Instead of treating every visit as a fixed-price checkout, the central marketplace journey connects a patient's service request to eligible providers who can submit offers. The patient compares offers and selects a provider; the platform then coordinates booking, simulated payment, visit management, communication and feedback. Authorized staff administer the platform through an independent management console.

The project is designed to address three business problems:

| Challenge | Tabibi Go's approach |
| --- | --- |
| Patients struggle to discover and compare suitable home services. | Published service catalog, public provider profiles, requests and competing offers. |
| Providers need a structured way to receive relevant service opportunities. | Registration, credential review, service-specific approval, availability and an eligible request marketplace. |
| Operators need oversight of identity, service quality and financial activity. | Staff roles, verification queues, assessment management, booking monitoring, finance, feedback and audit records. |

### What makes the product distinctive?

- **Offer-based marketplace:** patients initiate a request rather than relying exclusively on static provider listings.
- **Two-stage provider trust:** general registration review is separate from service-specific eligibility and assessments.
- **Connected business lifecycle:** request, offer, selection, simulated payment, booking, chat, completion and feedback share linked records.
- **Operational control:** staff manage catalog, onboarding, finance and moderation through a dedicated console.
- **Separate trust domains:** independent Client and Admin applications, APIs and authentication policies use one shared database.
- **Bilingual design:** Arabic RTL and English LTR interfaces, with locale-aware navigation and translations.

## 2. Project at a glance

<div align="center">

| **4** | **3** | **2** | **1** |
| :---: | :---: | :---: | :---: |
| Applications | Primary user journeys | Languages | Shared database |
| 2 web apps + 2 APIs | Patient · Provider · Admin | Arabic · English | MongoDB / Atlas-compatible |

</div>

| Source inventory | Recorded baseline |
| --- | ---: |
| JS/TS source and test files | 1,004 |
| Literal local import references checked | 4,095 |
| Literal router registrations (not unique active endpoints) | 352 |
| Files in model directories (includes exports/index files) | 70 |
| Manifest/lockfile root dependency sets matching | 4 of 4 |

These are the **consolidated source archive's recorded static audit figures**, not production usage statistics. A separate documentation snapshot reports different source counts and historical 279/280 checks; those are not combined with this baseline or presented as current acceptance. [Inspect the inventory](docs/acceptance/source-audit.json).

## 3. Users and interfaces

<p align="center"><img src="docs/readme-assets/journeys.png" alt="Conceptual guest, patient, provider and staff journeys" width="100%" /></p>

### 3.1 Public visitor

The public experience introduces the marketplace, displays the published service catalog and approved provider profiles, and provides routes to register or sign in. Discovery supports provider and service exploration, ratings, and profile details. Public routes are separate from authenticated workspaces.

### 3.2 Patient workspace

| Area | Main responsibilities |
| --- | --- |
| Account | Register, sign in, recover credentials, manage identity and profile. |
| Verification | Submit required identity documents and track staff review. |
| Discovery | Browse published services and provider profiles, follow providers. |
| Requests | Submit home-service requirements, location and scheduling information; track status. |
| Offers | Compare eligible provider offers, prices and proposed appointment times. |
| Bookings | Select an offer, complete simulated checkout, monitor visit progress and eligible cancellations. |
| Communication | Booking-scoped conversations, delivery/read receipts, notifications. |
| History | Booking records, payment/refund history, feedback and reports. |

### 3.3 Provider workspace

| Area | Main responsibilities |
| --- | --- |
| Onboarding | General profile, profession, contact details, credentials, documents and application status. |
| Service access | Apply independently for catalog services, supply requirements, attend applicable assessments. |
| Availability | Manage coverage and availability; inspect schedule and visit conflicts. |
| Marketplace | Find eligible public requests, submit offers or proposed times, view offer history. |
| Visits | Review booking details and record applicable travel, arrival, service and completion states. |
| Communication | Booking-scoped chat and notifications. |
| Wallet and feedback | View simulated earnings/history, available balance, reviews and reports. |

### 3.4 Admin control center

Admin Web is not a patient/provider account with extra buttons. It has an independent staff authentication flow, permission checks and dedicated operational screens.

<p align="center"><img src="docs/readme-assets/admin-overview-reference.png" alt="Supplied development dashboard crop showing registration and verification queues" width="100%" /></p>

*Supplied development dashboard reference. The visible counts illustrate the interface; they are not current live platform metrics or acceptance evidence.*

| Domain | Staff controls |
| --- | --- |
| Dashboard | Operational analytics, platform growth, verification queues, booking states and items needing attention. |
| Staff | Owner, Super Admin and Admin role hierarchy; permission-based areas and account management. |
| Providers | General application review, documents, interviews, approval/rejection. |
| Patients | Identity verification and patient management. |
| Catalog | Professions, categories, service definitions, requirements and publication. |
| Service applications | Service-specific documents, eligibility decisions, online and practical assessment workflows. |
| Bookings | Operational monitoring, status and detail views. |
| Finance | Balances, commission, legacy ledger/topups, reconciliation, reports and read-only simulation journal. |
| Feedback | Reviews, moderation, complaints and reports. |
| Accountability | Staff profile, MFA, notifications and audit logs. |

## 4. Feature catalog

The numbered roadmap below follows the actual consolidated acceptance report. It distinguishes implemented source modules from incomplete workflow coverage; it does not imply every page or API passed live testing.

| Feature | Scope and implementation | Acceptance boundary |
| --- | --- | --- |
| **00 · Foundation** | Four applications, API transport, query/runtime infrastructure, locale and theme providers, design primitives. | Dependency-backed builds blocked. |
| **01 · Authentication** | Patient/provider login, registration, OTP, Google OAuth path, password recovery, independent staff auth and MFA; Client idle session enforcement. | Live sessions and external services unverified. |
| **02 · Patient identity** | Profile, identity document submission, verification state, staff review. | Dedicated profile enhancement and complete journey not accepted. |
| **03 · Discovery** | Official published catalog, provider search/profile, reviews and following. | Public browser and real rating integration unverified. |
| **04 · Requests** | Patient request creation and tracking, provider marketplace foundations. | Full role journey unverified. |
| **05 · Provider onboarding** | General application, documents, Admin review and interview integration. | Live registration review unverified. |
| **06 · Service applications** | Service-specific applications, documents, additional information, assessment and approval. | Live assessment-to-eligibility verification pending. |
| **07 · Offers** | Eligibility checks, public request discovery, offer submission and My Offers. | Offer withdrawal and several direct-request handlers return 501. |
| **08 · Selection** | Patient comparison, transactional selection, competing-offer closure and pending-payment booking. | Real transaction/concurrency verification pending. |
| **09 · Booking management** | Existing visit lifecycle, time proposals, cancellation, schedule and compatible Admin state mapping. | Exceptional Admin actions and full workflow incomplete. |
| **10 · Chat** | Booking-linked conversations, message pagination, idempotency, receipts and authenticated HTTP long polling. | Two-user live delivery and closure unverified. |
| **11 · Notifications** | In-app lists, read/unread state, counters and business links. | Some event triggers and dynamic localization incomplete. |
| **12 · Feedback** | Ratings, reviews, provider rating aggregation, complaints and staff moderation. | Review flagging, staff assignment and live case coverage incomplete. |
| **Finance simulation** | Test checkout, transaction journal, settlement, refunds, wallet and commission integration. | Exceptional/partial refunds and some Admin finance actions incomplete. |
| **13 · Consolidation** | Unified repository layout, shared database contract, state compatibility, launch scripts and source audit. | Production acceptance gates not passed. |

### 4.1 Public catalog and discovery

The Admin-managed catalog is the canonical service source. The Client public routes use `/api/catalog` and `/api/providers`, not the retired `/api/services` or `/api/service-requests` contracts. Published service definitions and public provider information support discovery. A public listing is not itself proof that a provider is eligible to accept every service.

### 4.2 Identity verification and provider onboarding

- Patient verification has its own identity documents and review status (`pending`, `verified`, `rejected`).
- A provider general application progresses through `draft`, `submitted`, `under_review`, `interview_required`, `approved` or `rejected` as supported by the review workflow.
- General registration covers identity, professional information, required documents and the applicable interview. Service-specific practical or online assessments belong to the **service access** workflow, rather than being a universal initial registration requirement.
- Client and Admin exchange review information via shared records and existing authenticated internal contracts. Private R2 storage supports cross-app document retrieval where configured.

### 4.3 Service eligibility and assessments

Each provider/catalog combination has an independent service-access record. Depending on the catalog's requirements, it can involve service documents, information requests, resubmission, online exam attempts, scheduled practical assessments, results and a staff decision. Approval is separate from general onboarding; being an approved provider does not automatically grant access to every service.

Representative current states: `submitted`, `under_review`, `action_required`, `resubmitted_pending_review`, `requirements_incomplete`, `assessment_pending`, `assessment_scheduled`, `assessment_in_progress`, `passed`, `failed`, `approved`, `rejected`, `revoked`. Draft/new and historical states also exist in the schema.

### 4.4 Marketplace, offer and selection logic

A public patient request references a catalog service, identity, address, description and a minimum-price snapshot. A provider's access, coverage and availability are relevant to request eligibility. Offers can include price and appointment information. The selected offer and request are linked to a booking; other offers are closed when selection succeeds. Unique indexes and conditional transactional writes are intended to prevent two accepted offers for one request. Direct-request and offer-withdrawal schema concepts exist, but the corresponding unsupported handlers must not be advertised as fully functional.

### 4.5 Booking, scheduling and visit lifecycle

Bookings link the patient, provider, catalog/service, request/offer, scheduled time, duration, address, price and payment snapshots. Existing visit states cover confirmation, upcoming appointment, provider travel, arrival, service in progress, completion and cancellation. Time-proposal and schedule modules integrate with the lifecycle. Admin readers recognize travel/arrival and pending-payment states and accommodate historical records. Actual availability/concurrency and cross-role transitions require an isolated database test.

### 4.6 Communication and notifications

Chat is linked to a booking rather than arbitrary user-to-user messaging. The API checks conversation membership and booking/payment eligibility. Active paid bookings permit text messages under the applicable policy; completed or cancelled eligible conversations preserve read-only history. Messages have pagination, client IDs for retry deduplication, delivery/read acknowledgement and unread counts.

The transport uses **authenticated HTTP long polling**, not Socket.IO or WebSockets. The historical implementation specifies bounded 15-second waits and a two-second cross-process revision check; live latency is unmeasured. In-app notifications provide read state, counts and safe links for supported business events. OTP email is a separate function; push/SMS and full notification-event coverage are not claimed.

### 4.7 Reviews, ratings and case management

Booking-related feedback, public review display, rating aggregation and reports/complaints connect completed service experiences to moderation. Patient/provider reporting and staff case management have source modules. Not all review-flagging, assignment and case-handling actions are complete.

## 5. Business lifecycle

<p align="center"><img src="docs/readme-assets/booking-flow.png" alt="Conceptual marketplace booking lifecycle" width="100%" /></p>

The central intended workflow:

```mermaid
flowchart TD
    P[Provider submits general registration] --> R[Admin reviews documents and interview]
    R --> A[General approval]
    A --> S[Apply for a catalog service]
    S --> E[Service requirements and applicable assessment]
    E --> G[Admin grants service access]
    U[Patient registration and verification] --> Q[Patient creates a service request]
    G --> O[Eligible provider submits offer]
    Q --> O
    O --> C[Patient selects one offer]
    C --> B[Pending-payment booking]
    B --> T{Simulated payment successful?}
    T -- No --> B
    T -- Yes --> K[Confirmed booking]
    K --> V[Schedule, chat and visit]
    V --> F[Completion and simulated settlement]
    F --> X[Reviews and feedback]
    K --> Y[Eligible pre-service cancellation and refund]
```

The diagram describes the intended supported public-marketplace path; it does not represent a successful live end-to-end test or imply every exceptional branch is implemented.

### State contracts

| Entity | Current state vocabulary / important rule |
| --- | --- |
| Patient verification | `pending`, `verified`, `rejected`. |
| Provider general application | `draft`, `submitted`, `under_review`, `interview_required`, `approved`, `rejected`. |
| Service access | Individual service application and assessment states; `approved` gates eligibility; `revoked` removes access. |
| Patient request | `open`, `assigned`, `cancelled`, `expired`, `declined`. |
| Offer | `sent`, `accepted`, `rejected`, `withdrawn`, `locked`, `closed`; schema states do not guarantee every transition endpoint is implemented. |
| Booking | `pending_provider`, `pending_payment`, `confirmed`, `upcoming`, `provider_on_the_way`, `arrived`, `in_progress`, `completed`, `provider_rejected`, `cancelled`. Admin also retains compatibility with historical `rated`. |
| Payment | `unpaid`, `paid_cash`, `paid_simulation`, `refunded_simulation`; legacy cash compatibility is not the new simulator workflow. |

## 6. System architecture

<p align="center"><img src="docs/readme-assets/architecture.png" alt="Four-application architecture with independent APIs and shared persistence" width="100%" /></p>

| Application | Location | Local address | Responsibility |
| --- | --- | --- | --- |
| Client Web | [`apps/client/web`](apps/client/web) | `http://localhost:3000` | Public landing, catalog, Patient and Provider workspaces. |
| Client API | [`apps/client/api`](apps/client/api) | `http://localhost:5000/api` | Client auth, marketplace, booking, payment, chat and feedback. |
| Admin Web | [`apps/admin/web`](apps/admin/web) | `http://localhost:5173` | Staff control center. |
| Admin API | [`apps/admin/api`](apps/admin/api) | `http://localhost:5001/api/v1` | Staff auth/MFA, approvals, catalog, finance and oversight. |

```mermaid
flowchart LR
    CW[Client Web: Next.js] -->|same-origin /api/v1 proxy| CA[Client API: /api]
    AW[Admin Web: React and Vite] -->|same-origin /api/v1 proxy| AA[Admin API: /api/v1]
    CA --> DB[(Shared MongoDB / Atlas)]
    AA --> DB
    CA -->|private upload / signed retrieval| R2[(Cloudflare R2)]
    AA -->|read-only signed retrieval| R2
    CA -->|OTP email| SMTP[Nodemailer / SMTP]
    AA -. authenticated internal review .-> CA
```

**Important routing distinction:** both frontends use the browser-facing `/api/v1` path, but each proxies to a different backend. Client Web rewrites to Client API `/api`; Admin Web targets Admin API `/api/v1`. Pointing both browser applications at one upstream would break the trust and routing model.

The architecture preserves four separate install/build lifecycles and separate authentication secrets, while using one explicitly selected MongoDB database. Cloud services are integrations of the existing APIs, not additional custom applications. There is no claim of a microservice orchestrator, distributed cache, container deployment or production hosting in this snapshot.

## 7. Technology stack

### 7.1 Frontend engineering

Versions below come from the supplied application manifests (declared ranges where applicable). A dependency declaration is not a guarantee that every feature of that library is used.

| Layer | Client Web | Admin Web |
| --- | --- | --- |
| UI runtime | React `19.3.0` | React `^19.3.1` |
| Application framework | Next.js `16.4.6`, App Router | Vite `^8.4.0` |
| Source language | JavaScript / JSX; TypeScript tooling declared | TypeScript `~6.0.3`, TSX |
| Routing | Next.js locale-aware routing | React Router `^7.18.7` |
| Server data | TanStack React Query `^5.108.4` | Redux Toolkit `^2.15.0`, React Redux; API store |
| Data tables | Feature-specific components | TanStack React Table `^9.3.1` |
| Forms | React Hook Form + Hookform resolvers | React Hook Form + Hookform resolvers |
| Validation | Zod `^4.6.7` | Zod `^4.6.7` |
| Styling | Tailwind CSS `4.3.3`, CSS modules, CVA, clsx, tailwind-merge | Tailwind CSS `^4.3.5`, CVA, clsx, tailwind-merge, tw-animate-css |
| UI primitives | Radix UI, shadcn-style components | Radix UI, shadcn tooling/components |
| Localization | next-intl `^4.16.2` | i18next `^27.2.9`, react-i18next |
| Theme | next-themes `^0.4.6` | Admin theme provider and semantic styles |
| Icons / feedback | Lucide React, Sonner | Lucide React, Sonner |
| Extra utilities | Google OAuth client, input-otp, QR code | Recharts, date-fns, qrcode.react, Geist font |
| Tooling & tests | ESLint, Node test runner, TypeScript tooling | ESLint, Prettier, Vitest, Testing Library, jsdom, Playwright / axe tooling |

### 7.2 Backend, database and infrastructure

| Layer | Client API | Admin API |
| --- | --- | --- |
| Runtime | Node.js (use shared Node 22.22.2+ development baseline) | Node.js 22.x |
| Framework | Express `^5.3.0` | Express `^4.22.3` |
| ODM | Mongoose `^9.11.4` | Mongoose `^9.12.3` |
| Persistence | MongoDB, configurable Atlas or isolated replica set | Same intended cluster and database |
| Authentication | jsonwebtoken, bcryptjs, Client JWT/cookie sessions | jsonwebtoken, bcryptjs, staff sessions/MFA |
| Middleware | cors, express-validator, dotenv | cors, Helmet, express-rate-limit, Morgan, dotenv |
| Storage | AWS SDK S3 client / presigner for R2, Multer, Sharp | AWS SDK S3 client / presigner for read-only R2 |
| Email | Nodemailer SMTP | No separate email transport dependency claimed |
| Tests/dev | Node test runner, Jest, nodemon | Node test runner, nodemon |

### Engineering choices

- Independent applications reduce accidental coupling between staff and consumer interfaces.
- TanStack Query manages asynchronous Client server data; Redux Toolkit supports Admin application/API state.
- React Hook Form and Zod structure user input; backend checks remain authoritative.
- MongoDB document models support shared marketplace records; transactions and explicit indexes are important for selection, payment and chat integrity.
- R2 is configured for private object access; short-lived signed URLs avoid exposing storage credentials to browser bundles.

## 8. Shared database and integrity

<p align="center"><img src="docs/readme-assets/data-model.png" alt="Conceptual relationships among users, service access, requests, offers, bookings and related records" width="100%" /></p>

The diagram is a conceptual data model, not a literal exported MongoDB ERD. The two APIs use Mongoose models over one intended database. `MONGO_URI` chooses the cluster; `MONGO_DB_NAME` explicitly selects the database on both servers. Default is `tabibi_go`; templates use isolated `tabibi_go_dev`. Atlas is supported by the configuration contract, but an actual Atlas connection was not verified in the supplied acceptance run.

| Domain | Representative observed models / records |
| --- | --- |
| Identity | `User`, `PatientProfile`, `ProviderProfile`, `OTPCode`, `RefreshToken`; Admin staff/session/MFA models. |
| Credential and onboarding | `PatientVerification`, `ProviderVerification`, `ProviderApplication`, `ProviderDocument`, `UserDocument`, `Interview`. |
| Catalog and assessments | `Profession`, `CatalogCategory`, `ServiceCategory`, `ServiceCatalog`, `ServiceAccess`, `OnlineExam`, `PracticalExam`, `ExamAttempt`; Admin question bank. |
| Marketplace | `PatientRequest`, `Offer`, `Booking`, `TimeProposal`; legacy service/request models remain. |
| Social and communication | `ProviderFollow`, `Conversation`, `ChatMessage`, `Notification`, `AdminNotification`. |
| Feedback | `Rating`, `UserReport`, document/service audit models and Admin audit records. |
| Finance | `SimulationTransaction`, `ProviderBalance`, `Ledger`, `TopUpNotice`; legacy Admin ledger/topups and platform settings. |

### Integrity design

- One provider/catalog access record per service application contract.
- Offer uniqueness by request/provider, with a partial unique index for a single accepted offer per request.
- Booking state, participant IDs, scheduling and price snapshots establish the relationship across workspaces.
- Transactional offer selection/payment attempts use conditional updates and uniqueness controls to limit duplicate or conflicting writes.
- One conversation per booking and retry-key uniqueness for chat messages.
- Simulation journal attempt keys and successful booking/kind uniqueness support retry-safe financial events.
- Persisted indexes, orphan detection, actual schema compatibility and concurrent transaction behavior must still be validated against the intended isolated database.

Use a transaction-capable MongoDB replica set or sharded deployment. Do not use a standalone MongoDB instance to claim transactional acceptance. Do not change or seed existing production records during setup. See the [shared database guide](docs/DATABASE_ARCHITECTURE.md) and [model inventory](docs/readme-reference/model-inventory.csv).

## 9. API reference

The APIs expose REST/JSON contracts. Paths below use actual mounted route families; individual route registrations, aliases, unmounted code and source locations are available in the [literal route inventory](docs/readme-reference/api-route-inventory.csv). This is not an OpenAPI specification and does not assert that all handlers are complete.

### 9.1 Client API (`/api`)

| Route family | Responsibility |
| --- | --- |
| `/auth` | Registration, login, token refresh, Google sign-in, logout, current account and OTP/recovery flows. |
| `/profiles`, `/documents`, `/uploads` | Profile and document workflows, storage integrations. |
| `/provider-applications` | General provider registration and application status. |
| `/patient`, `/provider` | Role-specific workspace actions, identity, access, wallet and visit operations. |
| `/catalog`, `/providers` | Public published services, provider discovery and public review/profile information. |
| `/requests`, `/marketplace` | Patient requests, provider offers and selection. |
| `/bookings` | Booking lifecycle, scheduling, simulation checkout and payment history. |
| `/chat`, `/notifications`, `/feedback` | Booking messaging, in-app alerts, reviews and reports. |
| `/internal/reviews` | Existing authenticated internal review integration; not public. |
| `/services`, `/service-requests` | Retired contract, returns HTTP 410. |

### 9.2 Admin API (`/api/v1`)

| Route family | Responsibility |
| --- | --- |
| `/health`, `/auth`, `/staff`, `/audit-logs` | Health, independent staff access and MFA, staff management and accountability. |
| `/dashboard`, `/notifications` | Operational overview and staff notifications. |
| `/provider-applications`, `/patient-verifications`, `/patients` | Registration review and patient management. |
| `/professions`, `/service-categories`, `/service-catalog` | Catalog administration. |
| `/service-applications`, `/service-accesses`, `/online-exams` | Service access, assessment and review. |
| `/patient-requests`, `/service-cards`, `/bookings` | Request/booking oversight; service cards are historical. |
| `/balance`, `/commission`, `/simulation-finance` | Legacy balance/commission and read-only simulation finance. |
| `/reports`, `/feedback` | Reports and moderation. |

### 9.3 Selected integration endpoints

| Method | Endpoint | Purpose |
| --- | --- | --- |
| GET | `/api/catalog/categories` | Public catalog categories. |
| GET | `/api/catalog/services` | Published service discovery. |
| GET | `/api/providers` | Public provider discovery. |
| GET | `/api/providers/:id/reviews` | Public reviews. |
| POST | `/api/bookings/:id/payment` | Owned booking simulated checkout. |
| GET | `/api/bookings/payments/history` | Patient payment/refund history. |
| GET | `/api/provider/wallet/simulation` | Provider simulation wallet aggregate. |
| GET | `/api/provider/wallet/simulation/history` | Provider transaction history. |
| POST | `/api/provider/wallet/simulation/withdraw` | Simulated available-earnings withdrawal. |
| GET | `/api/chat/unread-count` | Authenticated chat unread count. |
| GET | `/api/chat/conversations/:id/messages` | Cursor-paginated authorized message history. |
| POST | `/api/chat/conversations/:id/read` | Authorized acknowledgement of specified incoming message IDs. |
| GET | `/api/v1/simulation-finance` | Authorized read-only staff simulation journal. |
| GET | `/api/v1/health` | Admin API health endpoint. |

For exact payload shapes, validators, middleware, pagination and error behavior, follow the route registration into the current controller/service. The [frontend page inventory](docs/readme-reference/frontend-pages.md) and source-level [dependency inventory](docs/readme-reference/dependencies.md) provide additional navigation.

## 10. Security and privacy

<p align="center"><img src="docs/readme-assets/security.png" alt="Conceptual security domains and legacy storage risk" width="100%" /></p>

### 10.1 Authentication and authorization

| Control | Scope / implementation |
| --- | --- |
| JWT authentication | Independent Client and Admin secrets and token/session policies. |
| Password hashing | bcryptjs in both API manifests. |
| Client identity | OTP/email and optional Google OAuth path with configured audience; password recovery. |
| Staff MFA | TOTP-based staff two-factor authentication; MFA credentials are encrypted using AES-256-GCM. |
| RBAC | Patient/provider restrictions and Admin role hierarchy: `owner`, `super-admin`, `admin`. |
| Staff permissions | `providers`, `patients`, `services`, `bookings`, `reports`, `balance`, `commission`, `feedback`. |
| Ownership | Server-side participant/owner checks on protected profiles, requests, bookings, chat and payments. |
| Client session inactivity | 30-minute default inactivity enforcement by Client API; background traffic does not substitute for user activity. |
| Cookies | HttpOnly session/refresh cookie handling within the existing auth contracts; verify Secure/SameSite/origins in actual deployment. |

### 10.2 API and data protection

| Control | Scope / implementation |
| --- | --- |
| Internal signing | HMAC-SHA256 internal review integration; corresponding secrets must remain server-side. |
| Headers | Helmet in Admin API; this is not a claim that every Client response has the same configuration. |
| Throttling | Admin API express-rate-limit middleware and existing auth/OTP protections; review endpoint-specific scope. |
| CORS | Both APIs use CORS middleware; Admin has an allowed-origin configuration. Client reflected CORS and trust-proxy settings need production review. |
| Input handling | Client express-validator, frontend schemas, backend checks; validate actual contract behavior. |
| Private objects | Cloudflare R2 support, scoped credentials and expiring signed access; Admin read-only retrieval. |
| Auditing | Staff audit logs and document/service event records support accountability. |
| Payment boundaries | No real card processing; server determines test result/amount, validates booking ownership and state, and avoids persisting raw card secrets. |
| Secrets | Per-app environment files excluded from Git; never expose storage, JWT, MFA or HMAC secrets to the browser. |

### 10.3 Known security limitation — release blocker

The supplied Client API still exposes a legacy static `/uploads` directory, and legacy document services can generate public-style local URLs. **If that storage contains private patient/provider documents, unauthenticated access is a source-level privacy risk.** Before deployment, migrate those files to verified private R2 storage or implement an authenticated/signed compatibility bridge, then test access from unrelated and anonymous accounts across both apps. Do not merely disable a legacy path without handling existing authorized document review.

Other required checks include deployment-specific CORS/trust-proxy, TLS and cookie behavior, actual R2 ACLs, authorization/IDOR regression tests, credential handling and logging. This project does not claim HIPAA, GDPR, clinical, PCI-DSS or penetration-test certification.

## 11. UI, localization and performance

| Area | Engineering implementation / intent |
| --- | --- |
| Arabic and English | Client `next-intl`, Admin `i18next`/`react-i18next`; Arabic default and English `/en` on the Client, direction-aware layouts. |
| Responsive experience | Separate workspace shells, mobile navigation and responsive layouts; actual browser coverage pending. |
| Shared identity | Brand assets, semantic UI tokens, consistent application wordmarks/favicon in the supplied baseline. |
| Theme | Client next-themes and Admin theme handling; real theme hydration needs verification. |
| Component system | Tailwind CSS, Radix primitives, reusable cards/forms/dialogs, Lucide icons and notification feedback. |
| Data loading | TanStack Query caching on Client, Admin API state/store, pagination and batching where implemented. |
| Build and rendering | Next.js application routing/rendering and Vite Admin tooling; no benchmark or guaranteed latency claimed. |
| SEO | Public catalog/provider sitemap architecture, locale alternates and private-page noindex/robots policies. Robots directives are not security controls. |
| Accessibility | Component semantics, labels and accessibility-related tooling; actual keyboard, contrast, screen-reader and axe acceptance remain to be tested. |

### Visual walkthrough resources

The bundled diagrams illustrate user journeys, system architecture, security, data model and booking flow. The supplied dashboard image is a design/development reference. No fabricated live screenshots or new browser test results are presented. Capture actual Patient, Provider, checkout, messaging and Admin screens after the project is running locally to extend the gallery with verified UI evidence.

## 12. Repository organization

```text
Tabibi-Go/
├── README.md                         # Main project showcase and setup
├── .env.example                      # Explanatory root environment guide
├── apps/
│   ├── client/
│   │   ├── web/                      # Next.js · public + Patient + Provider
│   │   │   ├── src/app/               # Locale-aware App Router pages
│   │   │   ├── src/features/          # Product domains and workspaces
│   │   │   ├── public/                # Brand and public assets
│   │   │   └── tests/
│   │   └── api/                      # Express 5 · Client API
│   │       ├── src/                   # Models, routes, controllers, services
│   │       └── tests/
│   └── admin/
│       ├── web/                      # React/Vite · staff console
│       │   ├── src/features/
│       │   ├── src/routes/
│       │   ├── src/store/
│       │   └── public/
│       └── api/                      # Express 4 · Admin API
│           ├── src/                   # Auth, staff, review, finance, audit
│           └── tests/
├── docs/
│   ├── README.md                     # Documentation index
│   ├── ARCHITECTURE.md
│   ├── DATABASE_ARCHITECTURE.md
│   ├── DEVELOPMENT_SETUP.md
│   ├── acceptance/                   # Baseline, source audit, command evidence
│   ├── history/                      # Historical reports and patches
│   ├── readme-assets/                # README images (this package)
│   └── readme-reference/             # Source inventories (this package)
└── scripts/                         # Windows launchers and contract/source checks
```

Each app retains its own `package.json`, `package-lock.json`, environment and startup command. Historical patches refer to older layouts; **do not reapply them to the consolidated source**.

## 13. Local development

### Prerequisites

- Node.js **22.22.2 or newer within the 22.x line**, with npm. The supplied acceptance environment used 22.16.0 and was below a locked Admin Web dependency requirement.
- Windows PowerShell for the packaged launch scripts, or four manual terminals on another OS.
- An isolated MongoDB Atlas database or configured local replica set with transaction support.
- Optional feature configuration: SMTP and Google OAuth; private R2 storage credentials for document flows.
- Browser testing tools and dedicated synthetic test accounts. Do not use real patient data or actual financial credentials.

### Step 1 — Install dependencies

From the extracted project root in PowerShell:

```powershell
node -v
npm -v
foreach ($dir in @('apps/client/api','apps/admin/api','apps/client/web','apps/admin/web')) {
    Push-Location $dir
    try {
        npm ci
        if ($LASTEXITCODE -ne 0) { throw "npm ci failed: $dir" }
    } finally { Pop-Location }
}
```

Preserve the lockfiles. Resolve registry access and compatible runtime versions rather than blindly upgrading dependencies to hide installation errors.

### Step 2 — Create environment files

```powershell
$envFiles = @{
    'apps/client/api/.env.example' = 'apps/client/api/.env'
    'apps/admin/api/.env.example' = 'apps/admin/api/.env'
    'apps/client/web/.env.example' = 'apps/client/web/.env.local'
    'apps/admin/web/.env.example' = 'apps/admin/web/.env'
}
foreach ($entry in $envFiles.GetEnumerator()) {
    if (-not (Test-Path $entry.Value)) {
        Copy-Item $entry.Key $entry.Value
    }
}
```

Edit those files privately using the settings in [section 14](#14-environment-configuration). The root `.env.example` is explanatory and is not loaded by the four apps. Set matching intended database names and cluster URIs before either API starts. Startup can create indexes and seed an empty professions collection, so use an approved isolated database only.

### Step 3 — Start the four apps

```powershell
.\scripts\start-both.ps1
# Optional subsets:
# .\scripts\start-backends.ps1
# .\scripts\start-client.ps1
# .\scripts\start-admin.ps1
```

Or open four terminals at the root and run one block in each:

| Terminal | Commands | Expected local port |
| --- | --- | ---: |
| 1 | `cd apps/client/api` → `npm run dev` | 5000 |
| 2 | `cd apps/admin/api` → `npm run dev` | 5001 |
| 3 | `cd apps/client/web` → `npm run dev` | 3000 |
| 4 | `cd apps/admin/web` → `npm run dev` | 5173 |

The packaged launchers track processes they create and refuse occupied ports. Their Windows runtime behavior was not tested in the supplied Linux acceptance environment. If a manual Next.js start selects a different port, update the configured origins/proxies as appropriate instead of silently mixing sessions.

### Step 4 — Check services

```powershell
Invoke-RestMethod http://localhost:5000/
Invoke-RestMethod http://localhost:5001/api/v1/health
```

Then open `http://localhost:3000` for Client Web and `http://localhost:5173` for Admin Web. Inspect both backend terminals for actual database connection and startup errors. A frontend opening in a browser is not proof that both APIs or external services work.

### Step 5 — Stop

```powershell
.\scripts\stop-all.ps1
```

For manually started processes, stop the corresponding terminals using Ctrl+C. Do not kill unrelated processes. See [development setup](docs/DEVELOPMENT_SETUP.md).

## 14. Environment configuration

Use the actual per-app `.env.example` files as the source of truth. The table is a grouped reference, not a replacement for them.

| Component | Representative settings | Configuration notes |
| --- | --- | --- |
| Both APIs | `MONGO_URI`, `MONGO_DB_NAME` | Same intended cluster and database; use an isolated transaction-capable environment. |
| Client API | `PORT`, `NODE_ENV`, `CLIENT_PUBLIC_URL` | Defaults to 5000; set the exact intended frontend origin. |
| Client authentication | `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `JWT_PENDING_SECRET`, `JWT_ACCESS_EXPIRY`, `JWT_REFRESH_EXPIRY`, `SESSION_COOKIE_NAME`, `SESSION_IDLE_TIMEOUT` | Use independent private secrets; default inactivity 30 minutes. |
| Client identity integrations | `GOOGLE_CLIENT_ID`, `OTP_SECRET`, `SMTP_EMAIL`, `SMTP_APP_PASSWORD` | Configure only in approved development environment. |
| Internal review | `INTERNAL_SERVICE_SECRET`, `ALLOW_INSECURE_INTERNAL_API_KEY` | Follow existing contract; keep insecure legacy fallback disabled and secrets private. |
| Client storage | `STORAGE_PROVIDER`, `STORAGE_PATH`, `R2_ACCOUNT_ID`, `R2_ENDPOINT`, `R2_BUCKET`, `R2_REGION`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_UPLOAD_TOKEN_SECRET`, signed URL expiry settings, `R2_KEEP_LOCAL_UPLOADS` | Use scoped read/write R2 credentials; local compatibility mode is not a privacy guarantee. |
| Client payment | `PAYMENT_SIMULATION_ENABLED` | Default false; opt in only in isolated development. |
| Admin API | `PORT`, `NODE_ENV`, `JWT_SECRET`, `MFA_ENCRYPTION_KEY`, `CORS_ORIGINS`, `TRUST_PROXY`, `RATE_LIMIT_GLOBAL_MAX`, `MONGO_AUTO_INDEX` | Default port 5001; private staff domain and deployment-specific security policy. |
| Admin storage | R2 account/endpoint/bucket/region/access settings, `R2_DOWNLOAD_URL_EXPIRES_SECONDS`, `R2_ENFORCE_READ_ONLY` | Separate read-only credentials for the same private bucket. |
| Client Web | `CLIENT_API_URL`, `NEXT_PUBLIC_SITE_URL`, optional `NEXT_PUBLIC_GOOGLE_CLIENT_ID`, `NEXT_PUBLIC_PHOTO_HOSTS` | Point to Client API `/api`; only nonsecret values in public variables. |
| Admin Web | `VITE_API_BASE_URL`, `VITE_PROXY_TARGET` | Same-origin `/api/v1`, proxy to Admin API port 5001. `VITE_` values are browser-visible. |

### MongoDB Atlas setup

1. Use an authorized isolated Atlas environment with suitable database permissions and restricted network access, or a configured local replica set.
2. Put the private connection URI in each API's own `.env`, never in README, screenshots, frontend variables or Git.
3. Explicitly set the same `MONGO_DB_NAME` in both APIs (for example `tabibi_go_dev`). Verify both actual connections before running write flows.
4. Check transaction availability, declared indexes, existing duplicates/orphans and cross-application read/write compatibility before acceptance.

### Cloudflare R2 setup

Configure the same intended private bucket, with Client read/write access and separate Admin read-only access. The APIs generate time-limited signed URLs; browsers do not need object-storage secrets. Test document upload, authorized staff retrieval, expiration, unrelated-user denial and anonymous denial. Remediate legacy local storage before release.

### Owner account and seed data

The Admin API includes owner creation and development seed scripts. Review `apps/admin/api/src/scripts/createOwner.js` and the actual seed code before running anything. `OWNER_NAME` and `OWNER_EMAIL` are configuration inputs for initial provisioning. Never run owner reset, MFA reset, seed or migration scripts against an existing live account/database just to demonstrate the project.

## 15. Payment simulator and finance

> [!WARNING]
> The checkout is a **development-only simulator**, not Visa integration, a bank connection, a payment gateway or a real payout system. Never enter actual card details.

The simulator connects offer selection to pending payment, successful confirmation, settlement, eligible pre-service refunds and available-earnings withdrawal. It uses stored booking values rather than trusting user-supplied price or success flags. Test outcomes are deterministic (`success`, `declined`, `insufficient_funds`, `expired_card`). Failed payment does not confirm a booking or credit earnings.

### Financial lifecycle

```mermaid
flowchart LR
    A[Selected offer] --> B[Pending payment]
    B --> C{Test result}
    C -- Declined or invalid --> B
    C -- Success --> D[Confirmed booking]
    D --> E[Pending provider earnings]
    E --> F[Completed visit]
    F --> G[Settlement / available wallet]
    G --> H[Simulated withdrawal]
    D --> I[Eligible pre-service cancellation]
    I --> J[Full simulated refund]
```

The journal uses integer minor units (piastres), commission snapshots, attempt keys and transaction-aware writes. Settlement and refund derive from the original payment allocation. Application-level append-only safeguards are not proof of database-level immutability. The staff simulation journal is read-only, separate from legacy commission-credit accounting; do not combine their totals. Exceptional/partial Admin refunds, payout management and some financial UI details are incomplete.

For test card values and controlled procedures, use the existing [payment test-card guide](docs/history/PAYMENT_SIMULATOR_TEST_CARDS.md). Enable `PAYMENT_SIMULATION_ENABLED=true` only in isolated development, restart the Client API and test success, failure, repeat requests, refund and settlement using synthetic identities.

## 16. Quality assurance and release readiness

### Recorded acceptance evidence — consolidated Feature 13 source

| Check | Recorded result |
| --- | --- |
| Client API test files | 152 passed, 0 failed |
| Client Web `.test.mjs` files | 112 passed, 1 failed (missing dependency) |
| Client localization | 6 passed, 0 failed (already included in Client Web total) |
| Admin catalog checks | 5 passed, 0 failed |
| Cross-contract tests | 4 passed, 0 failed |
| Admin API R2 | Failed at module load (missing dotenv) |
| Real Client integration | 7 skipped, 1 configuration guard exit 2; no successful live integration |
| Admin Web Vitest | Blocked: dependency missing |
| Dependency installation | All four offline installs blocked; bounded online attempts timed out |
| Builds, lint, type checks | Blocked by missing dependencies/types and incompatible runtime |
| Static source audit | 1,004 JS/TS files; 4,095 literal local import references; zero parser errors/missing targets; 4 manifest/lock sets match |
| Atlas/R2, browser E2E, deployment | Not tested / blocked |

These numbers are transcribed from the supplied [Feature 13 acceptance report](docs/acceptance/FINAL_ACCEPTANCE_REPORT.md), **not rerun for this README**. Passing isolated tests can use mocks and model doubles; static checks do not prove named-export correctness, a successful build or real database behavior. Historical reports contain other counts and must not be added to these figures.

### How to run targeted tests

From the root:

```powershell
node --experimental-strip-types --test scripts/verify-contracts.mjs
node scripts/source-audit.cjs
```

From the applicable app directory after `npm ci`:

| App | Commands |
| --- | --- |
| Client API | `npm run test:session`, `npm run test:registration`, `npm run test:service-applications`, `npm run test:marketplace`, `npm run test:selection`, `npm run test:payment`, `npm run test:chat`, `npm run test:notifications`, `npm run test:feedback`, `npm run test:schedule`, `npm run test:follow` |
| Client Web | `npm run test:localization`, `npm run test:theme`, `npm run test:infrastructure`, `npm run test:query-runtime`, `npm run test:session`, `npm run test:discovery`, `npm run test:marketplace`, `npm run test:registration`, `npm run test:service-applications`, `npm run test:selection`, `npm run test:chat`, `npm run test:feedback`, `npm run test:notifications`, `npm run test:schedule`, `npm run lint`, `npm run build` |
| Admin API | `npm run test:r2` |
| Admin Web | `npm test`, `npm run lint`, `npm run build`, `node --experimental-strip-types --test tests/admin-localization-catalog.check.mjs` |

For guarded local booking integration, use only a configured isolated local replica set and read the test file first:

```powershell
cd apps/client/api
$env:TEST_MONGO_URI='mongodb://127.0.0.1:27017/?replicaSet=rs0'
node --test tests/booking-local.integration.cjs
```

Some integration tests require dedicated fixture tokens and explicit isolation flags. Never remove a configuration guard just to make the suite appear green.

### End-to-end acceptance checklist

- [ ] Install all four lockfiles successfully with compatible Node and run all builds/lint/tests.
- [ ] Verify both APIs use the same intended isolated database, valid indexes and transaction-capable topology.
- [ ] Verify staff MFA, permission boundaries, patient/provider authorization, session idle handling and logout.
- [ ] Verify provider general review, separate service assessment and service access approval; verify patient identity review.
- [ ] Verify public request, competing offers, selection uniqueness and simulated payment outcomes.
- [ ] Verify booking schedule, travel/arrival, completion and eligible cancellation/refund.
- [ ] Verify two-user chat, receipts, history closure, notifications and feedback/moderation.
- [ ] Verify journal, commission snapshots, settlement, withdrawal and role-restricted finance data.
- [ ] Verify private R2 document access and remediate anonymous legacy `/uploads` exposure.
- [ ] Verify Arabic/English across public, role and Admin pages, responsive layout, keyboard accessibility and theme.
- [ ] Verify live deployment proxies, TLS, origin policies and performance; do not infer these from source presence.

### Known gaps / release decision

| Priority | Remaining work |
| --- | --- |
| P0 | Compatible runtime and full dependency install/build/lint/test run. |
| P0 | Isolated MongoDB transaction/index/persistence verification. |
| P0 | Legacy private document exposure remediation and actual R2 authorization tests. |
| P0 | Authenticated end-to-end tests for Patient, Provider, Admin and staff privilege boundaries. |
| P1 | Unsupported offer withdrawal/direct request actions (501). |
| P1 | Exceptional cancellation/partial refunds, complete financial actions and legacy/new payment policy reconciliation. |
| P1 | Complete patient/profile and Feature 09 lifecycle acceptance. |
| P1 | Notification event coverage, dynamic translation, review flagging and complaint assignment. |
| P2 | Measured performance, SEO, theme hydration, responsive/accessibility checks and Windows launcher validation. |

**Release decision: development candidate — not ready for production.** See the current [acceptance report](docs/acceptance/FINAL_ACCEPTANCE_REPORT.md) for the original gates and evidence.

## 17. Deployment and operations

The following is an intended deployment approach, not a deployed environment or CI/CD result.

1. Build Client Web and Admin Web separately using their own lockfiles and `npm run build`.
2. Start Client API and Admin API independently with `npm start` from each app directory after configuring secrets, DB and storage.
3. Run the Client Next.js production server with `npm start`; serve the Admin Vite build using an appropriate static host. Vite preview is for local preview, not a production host.
4. Preserve separate same-origin proxy contracts and staff/Client origin boundaries; use TLS, secure cookie policy, restricted CORS, trusted proxy configuration and compatible long-poll timeouts.
5. Use least-privilege database and object-storage access, approved backup/restore procedures and monitored logs without confidential data.
6. Clear all known release blockers and rerun end-to-end acceptance before enabling access to any real healthcare or financial information.

### Troubleshooting

| Symptom | First checks |
| --- | --- |
| `next`, `vite`, `vitest`, `express` or `dotenv` not found | Run successful `npm ci` in the corresponding app; check runtime and registry availability. |
| Port in use | Identify the existing process, stop only your own server or align ports and proxy/origin configuration. |
| API returns unauthorized or frontend cannot reach it | Verify correct backend target, path prefix, cookie/origin settings and role-specific session. |
| Admin does not see Client records | Check both cluster URIs and explicit `MONGO_DB_NAME`, then inspect actual records and shared contract compatibility. |
| Atlas connection errors | Check credentials, network access rules, approved DNS and connectivity, database permissions and replica-set availability. |
| Upload/review fails | Check storage provider configuration, R2 endpoint, bucket, object scope, signed URL expiry and Admin read-only permissions. |
| Checkout unavailable | Confirm the isolated simulator flag, booking ownership/state, future appointment and transaction-capable DB. |
| Locale text missing | Run localization checks, inspect literal/dynamic translation keys and test the actual rendered Arabic/English views. |

## 18. Demonstration guide

[Watch the project demo video on Google Drive](https://drive.google.com/file/d/1z9amVfNLEzvEjJx4eOiuCxfEiJjaI2OG/view?usp=drivesdk).

A coherent graduation demonstration should show the same synthetic journey across the three roles rather than disconnected screenshots. Set up dedicated fixtures and verify each step before presenting.

| Sequence | Screen / action | What it demonstrates |
| --- | --- | --- |
| 01 | Public landing, catalog and provider discovery | Product proposition and bilingual experience. |
| 02 | Admin dashboard, staff controls and catalog | Marketplace governance and operational visibility. |
| 03 | Provider registration and general document review/interview | First-stage trust without mixing initial registration and service assessment. |
| 04 | Provider service access application and applicable assessment; Admin decision | Service-specific eligibility. |
| 05 | Patient registration, identity review and service request | Patient journey and demand creation. |
| 06 | Eligible provider submits an offer; patient compares and selects | Offer-based differentiation and ownership. |
| 07 | Pending-payment booking and synthetic checkout | Server-driven confirmation and safe simulation. |
| 08 | Booking schedule, conversation and visit status | Connected operational experience. |
| 09 | Completion, wallet/journal and feedback | Financial traceability and service accountability. |
| 10 | Architecture, code, security and acceptance evidence | Engineering choices, source quality and honest remaining work. |

If a required journey is blocked, present the verified source contract or clearly labelled reference instead of fabricating a successful live result.

## 19. Documentation and handoff

| Reference | Purpose |
| --- | --- |
| [Documentation index](docs/README.md) | Entry point for engineering and historical records. |
| [Architecture](docs/ARCHITECTURE.md) | Four-app boundaries, integration contracts. |
| [Shared database](docs/DATABASE_ARCHITECTURE.md) | Shared database configuration and record compatibility. |
| [Development setup](docs/DEVELOPMENT_SETUP.md) | Environment and verification guidance. |
| [Final acceptance report](docs/acceptance/FINAL_ACCEPTANCE_REPORT.md) | Baseline evidence, test failures, gaps and release decision. |
| [Baseline inventory](docs/acceptance/BASELINE.json) | Consolidation provenance. |
| [Static source audit](docs/acceptance/source-audit.json) | Literal source inventory, not a runtime certification. |
| [API registrations](docs/readme-reference/api-route-inventory.csv) | Exact literal method/path/source/line inventory from this source archive's audit. |
| [Model inventory](docs/readme-reference/model-inventory.csv) | Model declarations, references and explicit index counts. |
| [Frontend pages](docs/readme-reference/frontend-pages.md) | Source page inventory and Admin route definitions. |
| [Dependencies](docs/readme-reference/dependencies.md) | All direct manifest dependencies and development dependencies by application. |
| [Historical reports](docs/history/) | Prior feature implementation reports; do not reapply patches or treat old test totals as current. |

### Project identity and scope

**Tabibi Go — DEPI 2026 graduation project**, Software Development / React Frontend Web Developer track. This README intentionally does not assign a repository-wide software license that the supplied root does not establish, or claim a deployed URL, production user counts, clinical certification or live verification. Individual package license metadata is not a substitute for a repository-wide license decision.

---

<div align="center">
  <img src="docs/readme-assets/tabibi-go-logo.png" alt="Tabibi Go official wordmark supplied for the project" width="240" />
  <p><strong>Tabibi Go · Home Healthcare Marketplace</strong><br/>DEPI 2026 · Development candidate</p>
</div>
