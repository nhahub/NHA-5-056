# Project Documentation

Functional and technical architecture, workflows, interfaces and verification.

**DEPI 2026 · NHA-5-056 · Submission candidate**

## Product, purpose and navigation

Tabibi Go is a home-healthcare marketplace graduation project supporting Arabic and English. Public visitors browse the catalog and approved provider profiles; authenticated patients and providers enter dedicated role-based experiences; staff administer the platform separately.

![Figure 1. Guest, patient, provider and staff journeys.](assets/journeys.png)

| Section | Contents |
| --- | --- |
| 02–04 | Architecture, technology and frontend design |
| 05–07 | Business workflow, logical database and API contracts |
| 08–10 | Security, operational setup, QA and limitations |

> Source presence is not a production-readiness certification. The archive includes the available source candidate, not the unseen latest Windows checkout.

## Four deployable applications

![Figure 2. Client and staff interfaces communicate with separate APIs.](assets/architecture.png)

| Application | Technology / port |
| --- | --- |
| Client Web | Next.js 16.4.6 / React 19 / JS / next-intl  \|  3000 |
| Client API | Express 5 / Mongoose / Node.js  \|  5000 |
| Admin Web | Vite / React 19 / TypeScript / i18next  \|  5173 |
| Admin API | Express 4 / Mongoose / Node.js  \|  5001 |

### Integration model

Each frontend uses its own same-origin API proxy. Client browser /api/v1 is rewritten to the Client API /api; Admin browser /api/v1 is proxied to Admin API /api/v1. Both backends explicitly select MONGO_DB_NAME. Authentication secrets remain separate.

Cloudflare R2 is used for document storage. The existing internal review contract links provider/patient review across domains; it is not a public endpoint.

## Features and responsibility matrix

| Domain | Patient / provider | Staff / admin |
| --- | --- | --- |
| Identity | Registration, OTP, role, profile, verification | Staff auth, MFA, patient/provider reviews |
| Catalog | Browse official services; provider service applications | Manage professions, categories, published catalog, assessments |
| Marketplace | Create request, eligible offers, select one | Review and monitor requests / access |
| Booking | Payment simulation, visit states, schedule, cancellation | Booking visibility, operational oversight |
| Communication | Booking-scoped chat, in-app notifications | Notifications and audit visibility |
| Feedback | Reviews and complaints | Moderation and reports |
| Finance | Payment simulation / wallet views | Balance, commission and simulation journal |

### Functional boundaries

Withdrawal/direct request handlers, exceptional or partial Admin refunds, some notification triggers, review flagging/assignment, and full acceptance remain incomplete in the historical report. The source includes more modules than have been live-tested.

> See docs/acceptance/FINAL_ACCEPTANCE_REPORT.md for individual feature and security blockers.

## Frontend, localization and media

![Figure 3. Supplied development dashboard crop; illustrative reference, not current acceptance evidence.](assets/admin-overview-reference.png)

### Public landing page

The integrated original design uses a brand introduction, hero video, search, provider and service cards, workflow, trust section, recruitment CTA and footer. It connects to the current public catalog endpoints, not the retired /services routes.

### Client and staff design

Client uses Next.js App Router, role-aware home rendering, next-intl namespaces, TanStack Query and theme components. Arabic defaults to / and English uses /en. Admin uses React Router, TypeScript, Redux Toolkit, i18next, Tailwind and TanStack Table.

Landing media is under public/images/landing and public/videos/landing. Dynamic price/count templates use raw strings for later substitution; live locale rendering still needs regression testing.

## Request, offer, payment and visit

![Figure 4. Intended supported marketplace lifecycle; exceptional paths remain incomplete.](assets/booking-flow.png)

Provider service approval is required for marketplace eligibility. Selection creates a pending-payment booking. A successful simulation confirms the booking; decline and insufficient funds must not confirm it. Completion, settlement, review and reporting are linked to the booking.

> No real card processor. Do not use actual card numbers or real patient records during demonstration.

## Logical data model and integrity

![Figure 5. Conceptual relationships, not a literal MongoDB ERD.](assets/data-model.png)

| Record group | Integrity rule / relationship |
| --- | --- |
| User and profiles | Separate patient/provider profile references; ownership checks. |
| Applications and service access | Provider, credential review, service-specific eligibility. |
| Request, offer, booking | Request/offer association; one selected offer; booking ownership. |
| Transactions and chat | Booking-linked journal, conversation/message retry indexes. |
| Reviews and reports | Booking-related feedback; staff moderation and audit. |
| Documents | Private object keys; signed retrieval; legacy static access risk. |

Both APIs share one MongoDB database. Use replica-set transactions for multi-record workflows. The model inventory CSV lists observed declarations, refs and explicit indexes; persisted index state is not verified.

## REST interface and contracts

| Method / path family | Purpose |
| --- | --- |
| GET /api/catalog/categories | Public official categories |
| GET /api/catalog/services | Published services with filters |
| GET /api/providers | Public provider search; rating filters |
| GET /api/providers/:id/reviews | Public reviews |
| /api/auth, /api/profiles | Client identity and profiles |
| /api/requests, /api/marketplace | Requests and eligible offers |
| /api/bookings, /api/chat | Booking lifecycle and messaging |
| /api/notifications, /api/feedback | In-app alerts and feedback |
| /api/v1/auth, /staff, /audit-logs | Staff login, authorization and audit |
| /api/v1/provider-applications, /service-applications | Review and access management |
| /api/v1/bookings, /simulation-finance | Booking oversight and journal |

Admin route families after the /api/v1 prefix are abbreviated in the table. API_Route_Inventory.csv contains literal router registrations including mounts and aliases; it is not a list of unique active endpoints. Consult source controllers for validation, pagination, authorization and response shapes.

> The deprecated /api/services and /api/service-requests contract returns 410; public discovery uses catalog routes.

## Security model and release blockers

![Figure 6. Separate trust domains and legacy storage risk.](assets/security.png)

### Implemented controls

Separate JWT/session domains, role and ownership checks, staff MFA, rate limiting and security headers on Admin, private document storage, controlled test payment and audit logs. Client idle policy is 30 minutes in the available source.

### Required before production

Remediate anonymous legacy /uploads exposure if private files exist; verify R2 access with unrelated accounts, restrict deployment CORS and trust proxy, confirm secure cookies/TLS, rotate exposed credentials and validate secrets exclusion. Verify concurrency and access control with actual role-based test accounts.

> Do not claim clinical, legal, privacy or security certification. The historical acceptance report identifies a P0 legacy-document risk.

## Local development and deployment

| Step | Action |
| --- | --- |
| 1 | Install Node 22.22.2+ in the 22.x line; npm ci in all four app folders. |
| 2 | Create .env from each API example and frontend env from its template; use isolated credentials. |
| 3 | Set MONGO_URI and identical MONGO_DB_NAME in both APIs; configure separate JWT and shared internal HMAC as required. |
| 4 | Start Client API :5000 and Admin API :5001; then Client Web :3000 and Admin Web :5173. |
| 5 | Check / on Client API and /api/v1/health on Admin API, then browse frontend URLs. |
| 6 | Run frontend lint and builds, targeted tests, then isolated multi-role browser journeys. |

### Operational notes

For Windows SRV ECONNREFUSED, the packaged candidate includes opt-in DEV_GOOGLE_DNS=true in development only; use it only when approved by the network owner. Never use reset or seed scripts on existing accounts. Client startup may create indexes and seed empty professions.

Build both web apps before deployment; preserve same-origin proxies, TLS and private credentials. A production release remains blocked until known security and workflow issues are resolved.

## Evidence, limitations and handoff

| Evidence | Interpretation |
| --- | --- |
| 1,014 JS/TS source and test files | Current packaged static parser scan. |
| 4,131 local import references | Current scan: zero missing literal targets; zero parse errors. |
| 4 manifest/lock sets | Current root dependency declarations match lockfiles. |
| Four local apps started | Reported by user earlier; not rerun here. |
| 279/280 checks, 28 test cases | Historical numbers printed on supplied infographic; not a fresh verified test total. |
| Production builds / live E2E | Not rerun for this archive; test plan included. |

### Traceability and remaining work

The full baseline acceptance report and prior evidence remain in docs/acceptance and docs/history. This archive reconstructs the supplied complete source plus landing integration and the known template fix; local npm audit changes and any subsequent image integration were not available.

> Submission file completeness and software release readiness are separate. Verify official template conformance and run current builds before defense.
