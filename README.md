<div align="center">

<img src="docs/graduation/assets/Brand_Logo.png" width="280" alt="Tabibi Go logo">

# Tabibi Go — AI-Powered Home Healthcare Marketplace

### طبيبي جو · منصة الرعاية الصحية المنزلية

**Verified nurses, physiotherapists and doctors, booked to your home — with AI that checks every identity and an assistant that books for you.**

**DEPI · Digital Egypt Pioneers Initiative · Graduation Project 2026**
Software Development — React Frontend Web Developer

![Next.js](https://img.shields.io/badge/Next.js-16-000000?style=for-the-badge&logo=nextdotjs&logoColor=white)
![React](https://img.shields.io/badge/React-19-087E8B?style=for-the-badge&logo=react&logoColor=white)
![Node.js](https://img.shields.io/badge/Node.js-22-339933?style=for-the-badge&logo=nodedotjs&logoColor=white)
![MongoDB](https://img.shields.io/badge/MongoDB-Atlas-47A248?style=for-the-badge&logo=mongodb&logoColor=white)
![FastAPI](https://img.shields.io/badge/Python-FastAPI-009688?style=for-the-badge&logo=fastapi&logoColor=white)
![Gemini](https://img.shields.io/badge/Google-Gemini-8E75B2?style=for-the-badge&logo=googlegemini&logoColor=white)

![Arabic + English](https://img.shields.io/badge/i18n-Arabic%20RTL%20%2B%20English-00666B?style=flat-square)
![Apps](https://img.shields.io/badge/Architecture-4%20apps%20%2B%20AI%20service-003339?style=flat-square)
![AI](https://img.shields.io/badge/AI-identity%20checks%20%2B%20assistant-B4570A?style=flat-square)
![Payments](https://img.shields.io/badge/Payments-simulated-F59E0B?style=flat-square)
![Status](https://img.shields.io/badge/Status-development%20candidate-F59E0B?style=flat-square)

[**Watch the live demo**](https://intrast-my.sharepoint.com/personal/islam_fathy_intrast_com_eg/_layouts/15/stream.aspx?id=%2Fpersonal%2Fislam%5Ffathy%5Fintrast%5Fcom%5Feg%2FDocuments%2FNHA5%20best%20project%20demo%2FNHA5%5FALX5%5FSWD2%5FS3%5F056%5FTabibiGo%20%2D%20Home%20Healthcare%20Platform%2FNHA5%5FALX5%5FSWD2%5FS3%5F056%5FTabibiGo%20%2D%20Home%20Healthcare%20Platform%2Emp4&referrer=StreamWebApp%2EWeb&referrerScenario=AddressBarCopied%2Eview%2E86f881cc%2D0a5e%2D471b%2D9b46%2De93270b273f3) · [Documentation](docs/graduation/Project_Documentation.pdf) · [Architecture atlas](docs/graduation/Architecture_Atlas.pdf) · [Presentation](docs/graduation/Final_Presentation.pdf) · [Manual](docs/graduation/User_and_Technical_Manual.pdf)
</div>

<a href="docs/graduation/assets/Tabibi_Go_Infographic_AI.png"><img src="docs/graduation/assets/Tabibi_Go_Infographic_AI.png" alt="Tabibi Go project infographic: architecture, technology stack, security, the AI layer, user journeys and booking lifecycle" width="100%"></a>

> [!IMPORTANT]
> Tabibi Go is a **graduation project and development release candidate**, not a production-certified healthcare system. Payments are a **simulator** and never move real money. The AI only **assists**: a human admin makes every approval. Use synthetic, consented test identities only — never real patient data. See [Quality and evidence](#13-quality-and-evidence).

---

## Contents

| Product | Engineering | Running it |
| --- | --- | --- |
| [1. Overview](#1-overview) | [6. Architecture](#6-architecture) | [11. Getting started](#11-getting-started) |
| [2. At a glance](#2-at-a-glance) | [7. Tech stack](#7-tech-stack) | [12. Configuration](#12-configuration) |
| [3. The AI layer](#3-the-ai-layer) | [8. Data and integrity](#8-data-and-integrity) | [13. Quality and evidence](#13-quality-and-evidence) |
| [4. Users and journeys](#4-users-and-journeys) | [9. API reference](#9-api-reference) | [14. Demo guide](#14-demo-guide) |
| [5. Features and lifecycle](#5-features-and-lifecycle) | [10. Security and privacy](#10-security-and-privacy) | [15. Troubleshooting](#15-troubleshooting) · [16. Documentation](#16-documentation) |

---

## 1. Overview

Tabibi Go is a bilingual (Arabic RTL + English) marketplace for care that doesn't need a clinic. A patient finds a service or a provider, posts a request or books directly, compares offers, and gets a **verified** professional at home. Staff run the platform from a **separate admin console** with its own login, MFA and permissions.

| The problem | How Tabibi Go answers it |
| --- | --- |
| Patients can't easily find and compare trustworthy home care. | A published catalog, public provider profiles, open requests with competing offers, and direct booking. |
| Anyone can claim to be a nurse or a physiotherapist. | **Two-stage verification**: professional approval first, then a practical assessment for **each** service a provider unlocks. AI checks identities and documents before staff see them. |
| Home visits are hard to prove. | **QR-verified visits**: the provider scans the patient's code to start, the server times the visit, and flags anything unusual for review. |
| Operators need control over people, services and money. | A dedicated staff console for catalog, verification queues, assessments, bookings, finance, complaints and audit logs. |

**Highlights**

- 🛡️ **Two-stage provider verification** — profile and documents, then an assessment per service.
- 🔁 **Open and direct requests** — providers compete with offers, or the patient books one provider directly.
- 📷 **AI identity and document checks** — run in-house, before upload, with an instant reason to retake a photo.
- 🤖 **AI assistant “Jo” (جو)** — finds providers, checks free times and prepares bookings in Egyptian Arabic or English.
- 📱 **QR home visits** — scan to start, live server-side timer, one-tap end with automatic settlement.
- 💬 **Booking chat and notifications** — chat tied to a booking, read receipts, in-app alerts.
- 📰 **Community** — verified providers publish health tips; public pages are built for search engines.
- 💰 **Finance** — prepaid provider balance, commission, ledger and a simulated checkout.

---

## 2. At a glance

<div align="center">

| **4 + 1** | **3** | **2** | **3** | **52/52** |
| :---: | :---: | :---: | :---: | :---: |
| Applications + AI service | User journeys | Languages | AI capabilities | Community local checks |
| 2 web apps · 2 APIs · FastAPI | Patient · Provider · Admin | Arabic · English | Verification · Assistant · Triage | 43 tests + 9 infrastructure probes |

</div>

---

## 3. The AI layer

Two AI systems are built into the product. **One protects trust; the other does the work with the user.**

<p align="center"><img src="docs/graduation/architecture/04_ai_pipeline.svg" alt="AI verification pipeline" width="100%"></p>

### 3.1 AI identity and document verification

A private **Python + FastAPI** service, packaged with **Docker** and running on our own server (`apps/ai/verification`). ID cards and selfies **never go to an outside AI**. Checks run **before every upload** (`VERIFICATION_AI_REQUIRED=true` by default), so the user gets a specific reason to retake a photo straight away instead of waiting days for a rejection.

| Step | What runs | What it checks |
| --- | --- | --- |
| 1. Capture | Camera (same device or QR hand-off to a phone) or upload | ID card front/back + selfie, or provider documents (photo or PDF) |
| 2. Photo quality | OpenCV · NumPy · Pillow | Blur, glare, lighting, framing, cut-off corners, "not a document" |
| 3. Read the card | PaddleOCR (Arabic) + a digit reader for the national ID | Birth date and gender from the national ID number, expiry, name match |
| 4. Face match | DeepFace · Facenet | Selfie against the ID photo |
| 5. Liveness | MiniFASNet (PyTorch, CPU) | Rejects a screen or a printed photo |
| 6. Human decision | Admin console | Results arrive with the file. **The AI never approves anything on its own.** |

- PDFs are read with `pypdf` and rendered with `pypdfium2`.
- Card details the patient confirms fill the profile in one tap. After verification, **name, birth date and gender stay locked to the card**; the patient can still choose a display name.
- The service only answers calls that carry a shared secret (`VERIFICATION_AI_SECRET`), never caches responses, and logs error types only — never personal data.
- Models are downloaded and checked at image build time, so the running container works **without internet access**.

### 3.2 “Jo” (جو) — the AI assistant

A chat assistant for signed-in patients and providers (`/api/assistant`), built on **Google Gemini** through the **Vercel AI SDK**. Switching to **Groq, OpenAI or Anthropic** is a `.env` change (`AI_PROVIDER`, `AI_MODEL`, `AI_FALLBACK_MODELS`), not a code change.

```mermaid
flowchart LR
    U[Patient or provider] -->|text · photo · voice note| G[Guard<br/>limits · rate · emergency words]
    G --> M[Gemini via AI SDK<br/>role-based tools]
    M -->|read tools| S[(Platform services)]
    M -->|propose_* tools| C[Confirm card]
    C -->|user clicks Confirm| X[Same service the page uses<br/>all business rules apply]
    M -->|SSE stream| U
```

- **Acts, not only answers** — tools over the real platform: services, providers, free times, bookings, requests, offers, documents and activation status.
- **Confirm before act** — every change (booking, offer, cancellation) is a confirm card, then runs through the same service the pages use, so every rule still applies: 2-hour notice, working hours, eligibility, ownership, transactions.
- **Text, voice notes and photos** — photos are re-encoded with `sharp` and stripped of location and metadata; voice notes are plain WAV up to 75 s. Replies stream live over **SSE**.
- **Guarded** — per-user rate limits, an instant *“call 123”* answer for emergency words (no model call), never a diagnosis, protection against prompt injection.
- **Page-aware** — it knows which page the user is on; the widget shows an animated 3D mascot built with **three.js** and **React Three Fiber**.

> [!NOTE]
> On Gemini's free tier, Google may use what is sent to improve its products. Use test files, and move to a paid project before real patients' photos.

---

## 4. Users and journeys

| Journey | What they do |
| --- | --- |
| **Visitor** | Browse the published catalog, public provider profiles and Community posts (SEO pages); sign up or sign in. |
| **Patient** | Verify identity with the camera (AI-checked); discover services; post a request or book a provider directly; compare offers; simulated payment; booking chat; QR visit; rate or report. Book by chatting with Jo. |
| **Provider** | Register and get approved (stage 1) with AI pre-checked documents; unlock services one by one by assessment (stage 2); answer open and direct requests; run visits with QR; manage availability, wallet and ledger; publish in the Community. |
| **Admin** | Separate login with MFA; three-tier roles (**Owner → Super Admins → Admins**) and per-area permissions; catalog (professions, categories, services); patient and provider reviews with AI results; service eligibility and assessments; bookings and visit review; finance, complaints, moderation and audit logs. |

<details>
<summary><b>Patient workspace — in detail</b></summary>

| Area | Responsibilities |
| --- | --- |
| Account | Register (classic login + register, Google sign-in), OTP, password recovery, profile with progressive completion. |
| Verification | ID card front/back and selfie, captured on this device or handed off to a phone by QR; AI pre-check; staff review; selective resubmission. |
| Discovery | Published services and provider profiles, ratings, following providers. |
| Requests and offers | Service, address, schedule and notes; compare eligible providers' offers. |
| Bookings | Select an offer or book directly, simulated checkout, generate the visit-start QR, track the visit, eligible cancellation. |
| Communication | Booking-scoped chat with delivery/read receipts, in-app notifications, Jo assistant. |
| History | Bookings, payment/refund history, reviews and reports. |

</details>

<details>
<summary><b>Provider workspace — in detail</b></summary>

| Area | Responsibilities |
| --- | --- |
| Onboarding | Profile, profession, documents (AI pre-checked), application status, interview. |
| Service access | Apply for each catalog service, supply its requirements, take its practical assessment; locked services stay off the public profile. |
| Availability | Working hours and coverage; schedule conflicts. |
| Marketplace | Eligible open requests, offers with own price and time, direct requests, offer history. |
| Visits | Scan the patient's QR (or type the 6-digit code) to start, live timer, end visit → automatic settlement. |
| Wallet | Prepaid balance, commission deducted on completion, ledger, simulated earnings. |
| Community | Publish educational posts that appear on public pages. |

</details>

<details>
<summary><b>Admin console — in detail</b></summary>

| Domain | Staff controls |
| --- | --- |
| Dashboard | Growth, verification queues, booking states and items that need attention. |
| Staff | Owner / Super Admin / Admin hierarchy, permission areas, MFA, account management. |
| Providers and patients | Application and identity review with AI results attached, interviews, approval or rejection. |
| Catalog | Professions, categories, service definitions, requirements, media and publication. |
| Service applications | Service documents, assessments (online and practical), eligibility decisions. |
| Bookings | Monitoring, details and **Visit review** for flagged visits. |
| Finance | Balances, commission, ledger and top-ups, read-only simulation journal. |
| Feedback | Reviews, complaints, reports and Community moderation. |
| Accountability | Audit logs, staff notifications. |

</details>

---

## 5. Features and lifecycle

### 5.1 Feature catalog

| # | Feature | What it covers |
| --- | --- | --- |
| 00 | Foundation | Four apps, API transport, query runtime, locale and theme providers, design primitives. |
| 01 | Authentication | Patient/provider login and register, OTP, Google sign-in, recovery, 30-minute idle timeout; independent staff auth with MFA. |
| 02 | Patient identity | Camera capture (same device or QR hand-off), AI pre-check, staff review, locked verified name + free display name. |
| 03 | Discovery | Published catalog, provider search and profiles, reviews, following. |
| 04 | Requests | Open requests (marketplace) and direct requests to one provider. |
| 05 | Provider onboarding | Application, AI-checked documents, admin review and interview. |
| 06 | Service applications | Per-service documents, practical assessment, approval or revocation. |
| 07 | Offers | Eligibility checks, offer submission and withdrawal, My Offers. |
| 08 | Selection | Transactional offer selection; competing offers close; pending-payment booking. |
| 09 | Bookings and visits | Lifecycle, time proposals, cancellation, **QR visit start/end**, watchdog and visit review. |
| 10 | Chat | Booking-linked conversations, pagination, idempotent sends, receipts. |
| 11 | Notifications | In-app list, read state, counters, business links. |
| 12 | Feedback | Ratings, reviews, rating aggregation, complaints, moderation. |
| — | Finance simulation | Test checkout, journal, settlement, refunds, wallet and commission. |
| — | Community | Posts, likes, comments, saves, reports; separate data, cache, queue and media storage. |
| — | AI | Identity and document verification service; Jo assistant. |

### 5.2 Booking lifecycle

```mermaid
flowchart TD
    P[Provider registers] --> AI1[AI checks documents]
    AI1 --> R[Admin review + interview]
    R --> A[Stage 1 approved]
    A --> S[Apply for a catalog service]
    S --> E[Practical assessment]
    E --> G[Stage 2: service unlocked]
    U[Patient registers] --> AI2[AI checks ID + selfie]
    AI2 --> V[Admin verifies patient]
    V --> Q[Request or direct booking]
    J[Jo assistant] -. finds service and provider .-> Q
    G --> O[Eligible provider sends an offer]
    Q --> O
    O --> C[Patient selects one offer]
    C --> B[Pending-payment booking]
    B --> T{Simulated payment OK?}
    T -- No --> B
    T -- Yes --> K[Confirmed booking + chat]
    K --> QR[Provider scans the patient's QR → visit starts]
    QR --> F[End visit → settlement in one transaction]
    F --> X[Review or report]
    K --> Y[Eligible cancellation and refund]
```

### 5.3 QR-verified visits

1. The patient taps **Generate visit-start code**: a one-time QR token plus a 6-digit fallback code, valid 5 minutes. Only HMAC hashes are stored.
2. The provider scans it (Chrome/Android `BarcodeDetector`, Safari/Firefox **jsQR** in a Web Worker) or types the code. The server consumes the code, takes the active-visit locks and sets `in_progress`.
3. Both screens show a live timer measured on the **server**, so a phone with the wrong clock still shows the right duration.
4. **End visit** completes the booking in one transaction: status, end time, duration, review flags, payment settlement, lock release. Pressing it twice is safe.
5. Flags never block completion; they put the visit under **Bookings → Visit review** for staff. See [the QR workflow](docs/visits/QR-Visit-Workflow.md).

### 5.4 State contracts

| Entity | States |
| --- | --- |
| Patient verification | `pending`, `verified`, `rejected` |
| Provider application | `draft`, `submitted`, `under_review`, `interview_required`, `approved`, `rejected` |
| Service access | `submitted`, `under_review`, `action_required`, `resubmitted_pending_review`, `requirements_incomplete`, `assessment_pending`, `assessment_scheduled`, `assessment_in_progress`, `passed`, `failed`, `approved`, `rejected`, `revoked` |
| Patient request | `open`, `assigned`, `cancelled`, `expired`, `declined` |
| Offer | `sent`, `accepted`, `rejected`, `withdrawn`, `locked`, `closed` |
| Booking | `pending_provider`, `pending_payment`, `confirmed`, `upcoming`, `provider_on_the_way`, `arrived`, `in_progress`, `completed`, `provider_rejected`, `cancelled` (Admin also reads historical `rated`) |
| Payment | `unpaid`, `paid_cash`, `paid_simulation`, `refunded_simulation` |

Booking rule: a booking needs at least 2 hours' notice, and the provider's working hours apply — on the pages and in Jo alike.

---

## 6. Architecture

<p align="center"><img src="docs/graduation/architecture/01_system_context.svg" alt="System context" width="100%"></p>

```mermaid
flowchart LR
    CW[Client Web<br/>Next.js 16] -->|/api/v1 proxy| CA[Client API<br/>Express · :5000]
    AW[Admin Web<br/>React + Vite] -->|/api/v1 proxy| AA[Admin API<br/>Express · :5001]
    CA --> DB[(Core MongoDB Atlas)]
    AA --> DB
    CA -->|private upload · signed URLs| R2[(Cloudflare R2<br/>documents)]
    AA -->|read-only signed URLs| R2
    CA -->|SMTP| MAIL[Nodemailer]
    CA -->|shared secret| AIV[AI verification<br/>FastAPI · Docker · :8000]
    CA -->|AI SDK| LLM[Gemini<br/>or Groq · OpenAI · Anthropic]
    AA -. signed internal review .-> CA
    CA --> COM[(Community: own MongoDB ·<br/>Redis cache + queue · BullMQ ·<br/>Sharp → WebP · R2 media)]
```

| Application | Location | Local address | Role |
| --- | --- | --- | --- |
| Client Web | [`apps/client/web`](apps/client/web) | `http://localhost:3000` | Public SEO pages, patient and provider workspaces, Jo widget |
| Client API | [`apps/client/api`](apps/client/api) | `http://localhost:5000/api` | Client auth, marketplace, bookings, visits, chat, feedback, assistant, community, verification gateway |
| Admin Web | [`apps/admin/web`](apps/admin/web) | `http://localhost:5173` | Staff console |
| Admin API | [`apps/admin/api`](apps/admin/api) | `http://localhost:5001/api/v1` | Staff auth/MFA, approvals, catalog, finance, oversight |
| AI verification | [`apps/ai/verification`](apps/ai/verification) | `http://localhost:8000` (container) | Private photo, OCR, face-match and liveness checks |

**Rules that keep it safe**

- Both browsers call the same-origin `/api/v1` path, but each proxies to a **different** backend. Pointing both apps at one upstream would break the trust model.
- The two APIs share one explicitly selected MongoDB database but **not** their authentication secrets.
- Cloud services are integrations of the APIs, not extra custom applications. The AI service and the Community workers are optional and switched by `.env`.
- All 15 architecture views (context, layers, identity capture, AI pipeline, eligibility, booking, data model, finance, community, security, storage, deployment, concurrency, communication) are in the [Architecture atlas](docs/graduation/Architecture_Atlas.pdf) with editable [DOT/SVG/PNG sources](docs/graduation/architecture/).

---

## 7. Tech stack

| Area | Technologies |
| --- | --- |
| Client frontend | React 19, Next.js 16 (App Router), JavaScript/JSX, TanStack Query, next-intl, next-themes, jsQR, qrcode, three.js + React Three Fiber |
| Admin frontend | React 19, Vite, TypeScript, React Router 7, Redux Toolkit, TanStack Table, i18next, Recharts |
| Shared UI | Tailwind CSS 4, Radix UI / shadcn, React Hook Form, Zod, Lucide, Sonner |
| Backend and data | Node.js 22, Express 5 (Client) / 4 (Admin), MongoDB Atlas, Mongoose, REST/JSON, AWS SDK (S3 → R2), Multer, Nodemailer, Helmet, express-rate-limit |
| Community | Redis / ioredis, BullMQ, Sharp, WebP, Cloudflare R2, Next.js SSR/SEO |
| AI verification | Python 3.11, FastAPI, Uvicorn, DeepFace (Facenet), MiniFASNet (PyTorch CPU), TensorFlow, PaddleOCR (Arabic), OpenCV, NumPy, Pillow, pypdf, pypdfium2, Docker |
| AI assistant | Vercel AI SDK (`ai`), `@ai-sdk/google` (Gemini, default), `@ai-sdk/groq`, `@ai-sdk/openai`, `@ai-sdk/anthropic`, tool calling with Zod, SSE streaming, sharp |
| Dev and design tools | Figma (UI + prototypes), Figma Make (database docs), Postman (API testing), Git & GitHub, VS Code, Claude Code |

**Why these choices**

- Independent apps keep staff and consumer code from leaking into each other.
- TanStack Query handles Client server data; Redux Toolkit handles Admin state.
- React Hook Form + Zod structure input on the client; the backend stays authoritative.
- MongoDB documents fit the shared marketplace records; transactions and explicit indexes protect selection, payment, visits and chat.
- R2 stays private: short-lived signed URLs mean browsers never hold storage credentials.
- The AI runs on hosted APIs or a CPU-only container, so nothing heavy runs inside the Node servers.

---

## 8. Data and integrity

<p align="center"><img src="docs/graduation/architecture/07_core_data_model.svg" alt="Core data model" width="100%"></p>

Both APIs use Mongoose over **one** database: `MONGO_URI` chooses the cluster and `MONGO_DB_NAME` selects the database explicitly on both sides (default `tabibi_go`; development templates use `tabibi_go_dev`).

| Domain | Representative models |
| --- | --- |
| Identity | `User`, `PatientProfile`, `ProviderProfile`, `OTPCode`, `RefreshToken`; staff, session and MFA models |
| Verification and onboarding | `PatientVerification`, `ProviderVerification`, `ProviderApplication`, `ProviderDocument`, `UserDocument`, `Interview` |
| Catalog and assessments | `Profession`, `CatalogCategory`, `ServiceCatalog`, `ServiceAccess`, `OnlineExam`, `PracticalExam`, `ExamAttempt` |
| Marketplace | `PatientRequest`, `Offer`, `Booking`, `TimeProposal` |
| Communication | `Conversation`, `ChatMessage`, `Notification`, `AdminNotification`, `ProviderFollow` |
| Feedback | `Rating`, `UserReport`, audit records |
| Finance | `SimulationTransaction`, `ProviderBalance`, `Ledger`, `TopUpNotice` |
| Assistant | conversations, actions, `assistantfiles` |

**Integrity guarantees**

- One access record per provider and catalog service.
- One accepted offer per request (partial unique index + conditional transactional writes).
- One conversation per booking; retry keys make chat sends idempotent.
- One-time, hashed visit codes; provider and patient active-visit locks; idempotent visit completion.
- Simulation journal attempt keys and booking/kind uniqueness make financial events retry-safe.

Use a **transaction-capable** MongoDB (Atlas or a replica set), never a standalone instance. The full field dictionary is in the [schema reference](docs/graduation/Schema_Field_Reference.pdf); see also [shared database](docs/DATABASE_ARCHITECTURE.md).

---

## 9. API reference

REST/JSON. Exact routes, aliases and source lines are in the [resolved route inventory](docs/graduation/reference/API_Routes_Resolved.csv).

<details>
<summary><b>Client API — <code>/api</code></b></summary>

| Route family | Responsibility |
| --- | --- |
| `/auth` | Register, login, refresh, Google sign-in, logout, current account, OTP and recovery |
| `/profiles`, `/documents`, `/uploads` | Profiles, documents and storage |
| `/provider-applications` | Provider registration and status |
| `/patient`, `/provider` | Role workspaces: identity, access, wallet, visits |
| `/catalog`, `/providers` | Public catalog, provider discovery and reviews |
| `/requests`, `/marketplace` | Requests, offers and selection |
| `/bookings` | Lifecycle, scheduling, simulated checkout, payment history, visit start code and status |
| `/chat`, `/notifications`, `/feedback` | Booking chat, in-app alerts, reviews and reports |
| `/community` | Posts, comments, likes, saves, reports |
| `/assistant` | Jo: status, conversation, streamed messages (SSE), confirm/cancel actions, files |
| `/internal/reviews` | Signed internal review integration (not public) |
| `/services`, `/service-requests` | Retired, return HTTP 410 |

</details>

<details>
<summary><b>Admin API — <code>/api/v1</code></b></summary>

| Route family | Responsibility |
| --- | --- |
| `/health`, `/auth`, `/staff`, `/audit-logs` | Health, staff access and MFA, staff management, accountability |
| `/dashboard`, `/notifications` | Overview and staff notifications |
| `/provider-applications`, `/patient-verifications`, `/patients` | Registration and identity review |
| `/professions`, `/service-categories`, `/service-catalog` | Catalog |
| `/service-applications`, `/service-accesses`, `/online-exams` | Service access and assessments |
| `/patient-requests`, `/bookings` | Request and booking oversight, visit review |
| `/balance`, `/commission`, `/simulation-finance` | Finance and the read-only simulation journal |
| `/reports`, `/feedback` | Reports and moderation |

</details>

<details>
<summary><b>Selected endpoints</b></summary>

| Method | Endpoint | Purpose |
| --- | --- | --- |
| GET | `/api/catalog/services` | Published services |
| GET | `/api/providers/:id/reviews` | Public reviews |
| POST | `/api/bookings/:id/payment` | Simulated checkout for an owned booking |
| POST | `/api/bookings/:id/visit-verification/start-challenge` | One-time visit QR + 6-digit code |
| POST | `/api/provider/bookings/:id/visit-verification/start` | Provider starts the visit with the code |
| PATCH | `/api/provider/bookings/:id/complete` | End visit, settle, release locks |
| POST | `/api/assistant/messages` | Jo message (SSE stream) |
| POST | `/api/assistant/actions/:id/confirm` | Run a confirmed assistant action |
| GET | `/api/chat/conversations/:id/messages` | Cursor-paginated message history |
| GET | `/api/v1/health` | Admin API health |

</details>

---

## 10. Security and privacy

<p align="center"><img src="docs/graduation/architecture/11_security_trust.svg" alt="Security and trust" width="100%"></p>

| Control | Implementation |
| --- | --- |
| Authentication | Independent Client and Admin JWT secrets; HttpOnly cookies; bcrypt; 30-minute idle timeout on the Client |
| Staff access | TOTP MFA (secrets encrypted with AES-256-GCM); Owner → Super Admin → Admin; permissions per area; separate admin portal |
| Authorization | RBAC, custom permissions and server-side ownership checks on profiles, requests, bookings, chat and payments |
| Identity | ID card + selfie with camera capture, AI pre-check, staff decision; verified name locked; hashed national ID |
| Transport and API | Helmet / security headers, CORS allow-lists, trusted proxy settings, rate limiting, input validation |
| Storage | Private R2 with expiring signed URLs; Admin read-only credentials; legacy `/uploads` served only through an authenticated private route |
| Internal calls | HMAC-SHA256-signed review integration; AI service behind a shared secret |
| Accountability | Staff audit logs and document/service event records |
| Payments | Simulator only: server decides amount and result; no card data stored |

**AI safety:** identity data stays in-house; the AI service never caches responses; staff make every approval; the assistant can only propose and the user confirms each change.

This project does **not** claim HIPAA, GDPR, clinical, PCI-DSS or penetration-test certification. Before any real use: verify TLS, cookies, CORS/trust-proxy, R2 ACLs and IDOR tests in the actual deployment.

---

## 11. Getting started

### Prerequisites

- **Node.js 22.22.2+** (22.x) with npm
- **Docker Desktop** (for the AI service)
- A **transaction-capable MongoDB** (Atlas works)
- Python 3.11 only if you run the AI service outside Docker
- Optional: SMTP, Google OAuth, Cloudflare R2, Redis (Community), a Gemini API key (Jo)

### Quick start (Windows)

```powershell
# 1. Install every app
foreach ($d in 'apps/client/api','apps/admin/api','apps/client/web','apps/admin/web') {
  Push-Location $d; npm ci; if ($LASTEXITCODE) { throw "npm ci failed: $d" }; Pop-Location
}

# 2. Create the environment files, then fill them in privately
Copy-Item apps/client/api/.env.example apps/client/api/.env
Copy-Item apps/admin/api/.env.example  apps/admin/api/.env
Copy-Item apps/client/web/.env.example apps/client/web/.env.local
Copy-Item apps/admin/web/.env.example  apps/admin/web/.env

# 3. Build the AI container once — see docs/verification/AI-Setup-and-Photo-Checks.md

# 4. Start the AI container and the four apps
powershell -ExecutionPolicy Bypass -File scripts\start-dev.ps1
```

Then open **Client** `http://localhost:3000` and **Admin** `http://localhost:5173` (use `localhost`, not `127.0.0.1`, so it matches `CORS_ORIGINS`).

### Manual start

| Terminal | Command | Port |
| --- | --- | ---: |
| 1 | `cd apps/client/api` → `npm run dev` | 5000 |
| 2 | `cd apps/admin/api` → `npm run dev` | 5001 |
| 3 | `cd apps/client/web` → `npm run dev` | 3000 |
| 4 | `cd apps/admin/web` → `npm run dev` | 5173 |
| optional | `npm run community:worker` · `npm run verification:worker` (in `apps/client/api`) | — |

### Check it works

```powershell
Invoke-RestMethod http://localhost:5000/
Invoke-RestMethod http://localhost:5001/api/v1/health
cd apps/client/api; npm run verification:doctor   # end-to-end AI check
```

### First owner and demo data

The Admin API has owner and seed scripts (`npm run seed`, `seed:catalog`, `seed:providers`, `reset-owner-mfa`…). Read them first and run them **only** against an isolated development database — never against a database that holds real accounts.

---

## 12. Configuration

Every app reads its **own** `.env`; the root `.env.example` is only a guide. Real `.env` files are git-ignored — never commit them. Use the per-app `.env.example` files as the source of truth.

<details>
<summary><b>Environment variables by group</b></summary>

| Component | Key settings | Notes |
| --- | --- | --- |
| Both APIs | `MONGO_URI`, `MONGO_DB_NAME`, `MONGO_AUTO_INDEX` | Same cluster and database on both sides |
| Client auth | `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `JWT_PENDING_SECRET`, `SESSION_COOKIE_NAME`, `SESSION_IDLE_TIMEOUT` | Private, independent secrets |
| Client integrations | `GOOGLE_CLIENT_ID`, `OTP_SECRET`, `SMTP_EMAIL`, `SMTP_APP_PASSWORD` | Development credentials only |
| Client HTTP | `CLIENT_PUBLIC_URL`, `CLIENT_CORS_ORIGINS`, `CLIENT_TRUST_PROXY` | Exact frontend origin |
| Internal | `INTERNAL_SERVICE_SECRET`, `INTERNAL_REPLAY_REDIS_URL` | Keep `ALLOW_INSECURE_INTERNAL_API_KEY` off |
| Storage | `STORAGE_PROVIDER`, `R2_ENDPOINT`, `R2_BUCKET`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_UPLOAD_TOKEN_SECRET`, signed-URL expiry | Client read/write, Admin read-only (`R2_ENFORCE_READ_ONLY`) |
| AI verification | `VERIFICATION_AI_ENABLED`, `VERIFICATION_AI_REQUIRED`, `VERIFICATION_AI_URL`, `VERIFICATION_AI_SECRET`, `VERIFICATION_REDIS_URL`, `NATIONAL_ID_HASH_SECRET` | Secret shared with the FastAPI service |
| Provider/service AI | `PROVIDER_IDENTITY_AI_ENABLED`, `PROVIDER_DOCUMENT_AI_ENABLED`, `SERVICE_DOCUMENT_AI_ENABLED` | Advisory results for staff |
| Assistant (Jo) | `ASSISTANT_ENABLED`, `AI_PROVIDER`, `AI_MODEL`, `AI_FALLBACK_MODELS`, `GOOGLE_GENERATIVE_AI_API_KEY` (or `GROQ_`/`OPENAI_`/`ANTHROPIC_API_KEY`), `ASSISTANT_RATE_PER_MINUTE`, `ASSISTANT_FILES` | Switch providers here, not in code |
| Visits | `VISIT_WATCHDOG`, `VISIT_AUTO_CLOSE`, `VISIT_AUTO_CLOSE_HOURS` | Visit safety nets |
| Payments | `PAYMENT_SIMULATION_ENABLED` | Off by default; enable only in isolated development |
| Community | `COMMUNITY_ENABLED`, `COMMUNITY_MONGODB_URI`, `COMMUNITY_REDIS_URL`, `COMMUNITY_QUEUE_REDIS_URL`, `COMMUNITY_R2_*` | Separate data and storage |
| Admin API | `JWT_SECRET`, `MFA_ENCRYPTION_KEY`, `CORS_ORIGINS`, `TRUST_PROXY`, `RATE_LIMIT_GLOBAL_MAX`, `OWNER_NAME`, `OWNER_EMAIL`, `CLIENT_API_INTERNAL_URL` | Private staff domain |
| Client Web | `CLIENT_API_URL`, `NEXT_PUBLIC_SITE_URL`, `NEXT_PUBLIC_COMMUNITY_ENABLED` | Public variables hold no secrets |
| Admin Web | `VITE_API_BASE_URL`, `VITE_PROXY_TARGET`, `VITE_COMMUNITY_ENABLED` | `VITE_` values are visible in the browser |

</details>

<details>
<summary><b>Payment simulator</b></summary>

> [!WARNING]
> The checkout is a development-only simulator — not a bank, card gateway or payout system. Never enter real card details.

Offer selection → pending payment → confirmation → settlement on visit completion → available wallet → simulated withdrawal; eligible pre-service cancellation gives a full simulated refund. Amounts are integer piastres with commission snapshots and attempt keys. Test outcomes are deterministic (`success`, `declined`, `insufficient_funds`, `expired_card`); see the [test cards](docs/history/PAYMENT_SIMULATOR_TEST_CARDS.md). The staff simulation journal is read-only and separate from the legacy commission ledger.

</details>

---

## 13. Quality and evidence

| Evidence | Result |
| --- | --- |
| Task 13 acceptance run | **826 passing** and **16 dependency-blocked** reported results (Client API 336, Admin API 122, Client Web 162, Admin Web 14, Python AI 44, AI HTTP 11, model tools 14, liveness pilot 5, extra regression 118) |
| Community | **52/52** local checks (43 tests + 9 infrastructure probes) |
| AI service | Own tests and self-test (`apps/ai/verification/tests`, `selftest`); `npm run verification:doctor` checks it end to end |

These are recorded results, not code coverage and not a live re-test. Real-world AI accuracy, physical camera capture, cloud integrations, production builds and load have **not** been formally accepted. Earlier Feature 13 evidence is kept in [`docs/acceptance/feature-13-baseline`](docs/acceptance/feature-13-baseline/FINAL_ACCEPTANCE_REPORT.md).

<details>
<summary><b>Run the tests</b></summary>

| App | Commands |
| --- | --- |
| Client API | `npm test`, `test:session`, `test:registration`, `test:service-applications`, `test:marketplace`, `test:selection`, `test:payment`, `test:chat`, `test:notifications`, `test:feedback`, `test:schedule`, `test:follow`, `test:patient-profile`, `test:verification-ai`, `test:community` |
| Client Web | `npm run lint`, `build`, `test:localization`, `test:theme`, `test:session`, `test:discovery`, `test:marketplace`, `test:selection`, `test:chat`, `test:feedback`, `test:notifications` |
| Admin API | `npm run test:r2`, `test:patients` |
| Admin Web | `npm test`, `npm run lint`, `npm run build` |
| Root | `node scripts/run-final-acceptance.cjs`, `node scripts/validate-community.cjs` |

Some integration tests need an isolated replica set and explicit guard flags — never remove a guard to make a suite pass.

</details>

---

## 14. Demo guide

[▶ Watch the project demo on Google Drive](https://drive.google.com/drive/folders/1OA9MQCnIMm4aYBt2WMaX8r1YdnYsSEor) · [Arabic demo script](docs/graduation/DEMO_SCRIPT_AR.md)

| # | Show | It proves |
| --- | --- | --- |
| 01 | Public landing, catalog, provider profiles, Community | The proposition and the bilingual, SEO-ready experience |
| 02 | Admin dashboard, staff roles, catalog | Governance |
| 03 | Provider registration with AI document pre-check → admin review | Stage 1 trust |
| 04 | Service application + practical assessment → unlock | Stage 2, per-service eligibility |
| 05 | Patient ID + selfie capture (QR hand-off) → AI result → admin decision | AI-assisted, human-decided verification |
| 06 | Ask Jo for a service → confirm card → booking | The assistant acting safely |
| 07 | Open request → offers → selection → simulated checkout | The marketplace |
| 08 | QR visit start → live timer → end → settlement | Proven home visits |
| 09 | Chat, notifications, review, wallet and journal | Accountability end to end |
| 10 | Architecture atlas, security and evidence | Engineering quality and honest limits |

---

## 15. Troubleshooting

| Symptom | First checks |
| --- | --- |
| `next`, `vite`, `express` or `dotenv` not found | Run `npm ci` in that app; check the Node 22 version |
| Port in use | Stop only your own process, or align ports with the proxies and origins |
| Admin can't log in / CORS error | Open it from an origin in `CORS_ORIGINS` (`localhost`, not `127.0.0.1`) |
| Admin doesn't see Client records | Both APIs must use the same `MONGO_URI` and `MONGO_DB_NAME` |
| AI checks always fail or time out | Container running? `VERIFICATION_AI_URL` and `VERIFICATION_AI_SECRET` match? Run `npm run verification:doctor` |
| Jo doesn't appear | `ASSISTANT_ENABLED=true` and a valid key for the chosen `AI_PROVIDER`; restart the Client API |
| Upload or document review fails | R2 endpoint, bucket, credentials, signed-URL expiry, Admin read-only access |
| Checkout unavailable | `PAYMENT_SIMULATION_ENABLED=true`, booking ownership/state, transaction-capable database |

---

## 16. Documentation

| Deliverable | Files |
| --- | --- |
| Project documentation (41 chapters) | [PDF](docs/graduation/Project_Documentation.pdf) · [DOCX](docs/graduation/Project_Documentation.docx) · [Markdown](docs/graduation/Project_Documentation.md) |
| Proposal | [PDF](docs/graduation/Project_Proposal.pdf) · [DOCX](docs/graduation/Project_Proposal.docx) |
| Final presentation | [PDF](docs/graduation/Final_Presentation.pdf) · [PPTX](docs/graduation/Final_Presentation.pptx) |
| Architecture atlas (15 views) | [PDF](docs/graduation/Architecture_Atlas.pdf) · [DOT/SVG/PNG](docs/graduation/architecture/) |
| Technical reference | [API, models, environment](docs/graduation/Technical_Reference.pdf) · [schema fields](docs/graduation/Schema_Field_Reference.pdf) · [CSV registers](docs/graduation/reference/) |
| User and technical manual | [PDF](docs/graduation/User_and_Technical_Manual.pdf) |
| Test plan and results | [PDF](docs/graduation/Test_Plan_and_Results.pdf) · [acceptance matrix](docs/graduation/reference/Acceptance_Matrix.csv) |
| Engineering guides | [Docs index](docs/README.md) · [Architecture](docs/ARCHITECTURE.md) · [Shared database](docs/DATABASE_ARCHITECTURE.md) · [Development setup](docs/DEVELOPMENT_SETUP.md) |
| Feature notes | [AI verification](docs/verification/) · [QR visits](docs/visits/QR-Visit-Workflow.md) · [Community](docs/community/) · [Acceptance](docs/acceptance/) · [Audit](docs/audit/) · [History](docs/history/) |
| Graduation handoff | [Index](docs/graduation/README.md) · [Demo script (Arabic)](docs/graduation/DEMO_SCRIPT_AR.md) · [Submission checklist](docs/graduation/SUBMISSION_CHECKLIST.md) |

The previous README versions are kept in [`docs/history`](docs/history/) and the original infographic at [`docs/graduation/11_Project_Infographic.png`](docs/graduation/11_Project_Infographic.png).

---

<div align="center">

<img src="docs/graduation/assets/Brand_Logo.png" width="180" alt="Tabibi Go">

**Tabibi Go** · Home Healthcare Marketplace · طبيبي جو
DEPI 2026 · Development candidate · Payments simulated

</div>
