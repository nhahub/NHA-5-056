<div align="center">

<img src="docs/graduation/assets/repository-banner.svg" alt="Tabibi Go — DEPI 2026 Home Healthcare Marketplace" width="100%" />

# Tabibi Go | طبيبي جو

**A bilingual home-healthcare marketplace connecting patients, credential-reviewed providers and authorized staff in Egypt.**

![DEPI](https://img.shields.io/badge/DEPI-2026-087f83?style=flat-square) ![Next.js](https://img.shields.io/badge/Next.js-16-0a2d40?style=flat-square) ![React](https://img.shields.io/badge/React-19-087f83?style=flat-square) ![Node](https://img.shields.io/badge/Node-22.x-0a2d40?style=flat-square) ![MongoDB](https://img.shields.io/badge/MongoDB-Atlas-087f83?style=flat-square) ![Language](https://img.shields.io/badge/Languages-AR%20%2F%20EN-0a2d40?style=flat-square)

[**Graduation deliverables**](#graduation-deliverables) · [**Infographic**](#project-infographic) · [**Architecture**](#system-architecture) · [**Getting started**](#getting-started) · [**Verification**](#verification-and-release-status) · [**Team**](#team)

<img src="docs/graduation/assets/home-care-preview.gif" width="520" alt="Animated preview from the original landing page hero video" />

*Original landing-page media preview; not a recording of the live application.*

</div>

---
---

## Project Demo Video

<div align="center">

### Watch Tabibi Go in Action

[▶ Watch the Full Project Demo](https://drive.google.com/file/d/1z9amVfNLEzvEjJx4eOiuCxfEiJjaI2OG/view?usp=drivesdk)

*Explore the complete platform, user journeys, system architecture and key features.*

</div>

---


## Graduation deliverables

All academic deliverables are grouped under **[`docs/graduation/`](docs/graduation/README.md)**. Source code lives in [`apps/`](apps/). Each document has editable and PDF versions where applicable.

| Deliverable | Read / present | Editable source |
|---|---|---|
| Project proposal | [PDF](docs/graduation/Project_Proposal.pdf) | [Word](docs/graduation/Project_Proposal.docx) · [Markdown](docs/graduation/Project_Proposal.md) |
| Project documentation | [PDF](docs/graduation/Project_Documentation.pdf) | [Word](docs/graduation/Project_Documentation.docx) · [Markdown](docs/graduation/Project_Documentation.md) |
| Final presentation | [PDF](docs/graduation/Final_Presentation.pdf) | [PowerPoint](docs/graduation/Final_Presentation.pptx) |
| **Infographic** | [PDF](docs/graduation/Infographic.pdf) · [PNG](docs/graduation/11_Project_Infographic.png) | [Original WebP](docs/graduation/Infographic_Original.webp) |
| User & technical manual | [PDF](docs/graduation/User_and_Technical_Manual.pdf) | [Word](docs/graduation/User_and_Technical_Manual.docx) |
| Test plan & results | [PDF](docs/graduation/Test_Plan_and_Results.pdf) | [Word](docs/graduation/Test_Plan_and_Results.docx) · [28-case CSV](docs/graduation/Test_Cases.csv) |
| Project tracking | [PDF](docs/graduation/Project_Tracking.pdf) | [Word](docs/graduation/Project_Tracking.docx) · [Tracking CSV](docs/graduation/Project_Tracking.csv) |
| Architecture diagrams | [System](docs/graduation/assets/architecture.svg) · [Database](docs/graduation/assets/data-model.svg) · [Security](docs/graduation/assets/security.svg) | [Technical documentation](docs/graduation/Project_Documentation.md) |
| Technical inventories | [API routes](docs/graduation/API_Route_Inventory.csv) · [Models](docs/graduation/Model_Inventory.csv) | [Frontend routes](docs/graduation/Frontend_Route_Inventory.md) · [Static audit](docs/graduation/source-audit.json) |
| Defense & upload | [Demo script (AR)](docs/graduation/DEMO_SCRIPT_AR.md) | [Submission checklist](SUBMISSION_CHECKLIST.md) |

> Academic submission candidate. The official SharePoint template guide could not be retrieved for this package. Confirm the required templates, names and dimensions before the final upload. Documentation and historical verification are based on supplied source archives, not a fresh audit of the current checkout. This documentation update preserves the existing repository source.

## Project infographic

<div align="center">
<a href="docs/graduation/Infographic.pdf"><img src="docs/graduation/11_Project_Infographic.png" alt="Tabibi Go original DEPI project infographic: problem, solution, roles, architecture, stack, timeline, metrics and booking flow" width="100%" /></a>
</div>

The original supplied artwork is retained without changing the layout, wording or colors. Its file count and 279/280 figures are **historical reported figures**, not fresh test results for this package. See the verification section for separately checked evidence.

## Product overview

Tabibi Go organizes home-care coordination into a public discovery experience, a patient workspace, a provider workspace and a dedicated staff console. The central marketplace flow links approved service access, requests, offers and bookings, with a test-payment simulator and supporting communications.

| Patients | Providers | Admin / staff |
|---|---|---|
| Search official services and providers | General registration and document review | Separate staff authentication and MFA |
| Create and track requests | Service-specific access and assessments | Provider/patient verification queues |
| Compare offers and select one | Eligible marketplace offers | Catalog and professions management |
| Booking, simulated payment, chat, feedback | Schedule, visits, wallet, notifications | Booking oversight, finance, reports and audit |

## System architecture

<img src="docs/graduation/assets/architecture.svg" alt="Four-application architecture with separate Client and Admin APIs and a shared MongoDB database" width="100%" />

| Application | Path | Local port | Technology |
|---|---|---:|---|
| Client Web | `apps/client/web` | 3000 | Next.js, React, JavaScript, next-intl |
| Client API | `apps/client/api` | 5000 | Node.js, Express, Mongoose |
| Admin Web | `apps/admin/web` | 5173 | React, Vite, TypeScript, Redux Toolkit, i18next |
| Admin API | `apps/admin/api` | 5001 | Node.js, Express, Mongoose, staff MFA |

Both APIs explicitly select the same intended `MONGO_DB_NAME`; authentication domains remain separate. Browser requests use same-origin proxy routes. Client backend mounts `/api`; Admin backend mounts `/api/v1`. Private documents use Cloudflare R2; legacy local document access remains a security release gate.

<details>
<summary><b>Expand role-based user journeys</b></summary>

<img src="docs/graduation/assets/journeys.svg" width="80%" alt="Guest, patient, provider and staff journeys" />

</details>

<details>
<summary><b>Expand booking lifecycle</b></summary>

<img src="docs/graduation/assets/booking-flow.svg" width="70%" alt="Admin approval, request, offer, selection, pending payment, successful simulation and booking lifecycle" />

Payment is simulated; no real payment processor is connected. Exceptional workflows remain incomplete.
</details>

<details>
<summary><b>Expand logical data model and security boundaries</b></summary>

<img src="docs/graduation/assets/data-model.svg" width="100%" alt="Logical entity relationships" />

<img src="docs/graduation/assets/security.svg" width="85%" alt="Authentication and storage boundaries" />

Diagrams are conceptual; see the source model inventory and acceptance report for technical details.
</details>

## Interface preview

<img src="docs/graduation/assets/admin-overview-reference.png" alt="Supplied development dashboard crop showing registration and verification summaries" width="100%" />

*Development dashboard reference supplied with the project. Counts shown are illustrative development values, not acceptance evidence.*

## Repository structure

```text
Tabibi-Go/
├── README.md                       # GitHub landing page
├── SUBMISSION_CHECKLIST.md
├── apps/
│   ├── client/
│   │   ├── api/                    # Express client backend
│   │   └── web/                    # Next.js public / patient / provider
│   └── admin/
│       ├── api/                    # Express staff backend
│       └── web/                    # Vite / React staff console
├── docs/
│   ├── graduation/                 # All academic submission files
│   ├── acceptance/                 # Historical baseline evidence
│   ├── history/                    # Prior implementation reports
│   └── ORIGINAL_SETUP_GUIDE.md
└── scripts/                        # PowerShell launchers and source checks
```

## Getting started

### 1. Requirements

Node.js **22.22.2+ within 22.x**, npm, isolated transaction-capable MongoDB (Atlas/replica set), private development R2 settings and the required private auth/email configuration. Never commit `.env` secrets.

### 2. Install all four applications

From the repository root (PowerShell):

```powershell
foreach ($dir in @('apps/client/api','apps/admin/api','apps/client/web','apps/admin/web')) {
  Push-Location $dir
  try { npm ci; if ($LASTEXITCODE -ne 0) { throw "npm ci failed: $dir" } } finally { Pop-Location }
}
```

### 3. Configure local environment files

Copy each application's `.env.example` to its local `.env` (Client Web may use `.env.local`). Keep secrets private and set the same intended `MONGO_DB_NAME` on both APIs. Client Web API origin: `CLIENT_API_URL=http://localhost:5000/api`; Admin Web proxy: `VITE_PROXY_TARGET=http://localhost:5001`. Only use simulator payments in isolated development. If Windows SRV DNS fails, review the existing development-only DNS workaround in the current source and use it only with network-owner approval.

### 4. Start the project

```powershell
.\scripts\start-both.ps1
```

Alternatively, open one terminal per application and run `npm run dev`. Client: [localhost:3000](http://localhost:3000); Admin: [localhost:5173](http://localhost:5173). Check Client API root and Admin API `/api/v1/health`. Do not run reset/seed commands on existing accounts. Detailed instructions: [setup guide](docs/ORIGINAL_SETUP_GUIDE.md).

## Verification and release status

| Evidence | Status |
|---|---|
| Reference source snapshot | 4 apps, 4 manifest/lockfile sets |
| Reference static parser check | 1,014 JS/TS source/test files, zero parse errors |
| Reference literal local import scan | 4,131 references, zero missing targets |
| Landing integration | Documented in the reference snapshot; current browser verification pending |
| Historical isolated tests | See [baseline acceptance report](docs/acceptance/FINAL_ACCEPTANCE_REPORT.md) |
| Live DB / R2 / multi-role E2E and production builds | Not rerun for the current checkout |
| Production release | **Not certified — known blockers remain** |

Known blockers include legacy `/uploads` private-file exposure risk, incomplete exceptional booking/refund workflows, remaining localization/notification/feedback verification and live role-based regression. See the detailed [test plan](docs/graduation/Test_Plan_and_Results.pdf). Use isolated demo accounts; never upload real medical or financial data or private credentials.

## Team

| Member | Contribution |
|---|---|
| Khaled Helaly | Team leader  
| Ahmed Ehab |
| Anan Mohamed | 
| Retaj Sameh | 

**Supervisor:** Mohamed Abdelsalam  
**Program:** Digital Egypt Pioneers Initiative — Software Development / React Frontend Web Developer, 2026  
**Repository:** [nhahub/NHA-5-056](https://github.com/nhahub/NHA-5-056)

---

<div align="center"><b>Tabibi Go — Care that comes to you.</b><br/>Graduation project • DEPI 2026</div>
