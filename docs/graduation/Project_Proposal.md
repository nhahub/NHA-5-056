# Project Proposal

Problem definition, objectives, scope and implementation plan.

**DEPI 2026 · NHA-5-056 · Submission candidate**

## Problem and proposed solution

Families needing home healthcare may struggle to identify qualified providers, compare services and manage appointments through fragmented communication. Independent clinicians need a controlled channel to reach patients. Administrators need traceable review and operational controls.

### Proposed product

Tabibi Go is a bilingual home-healthcare marketplace for Egypt. It connects patients with credential-reviewed providers through a structured catalog, requests, offers, selection and booking lifecycle, supported by a dedicated staff console.

### Project objectives

| Objective | Measurable acceptance target |
| --- | --- |
| Discoverability | Public catalog and provider discovery in both languages. |
| Trust | Staff can review provider documents and grant approved service access. |
| Coordination | A patient can select one eligible offer and track the resulting booking. |
| Security | Enforce separate role boundaries and private document access. |
| Quality | Demonstrate supported journeys with reproducible evidence. |

> Scope is a graduation software prototype, not proof of clinical licensing, legal compliance, or actual healthcare delivery.

## Stakeholders and requirements

![Figure 1. Role-based product journeys (conceptual).](assets/journeys.png)

| Stakeholder | Primary need |
| --- | --- |
| Patient | Discover, request, compare, book, communicate and review. |
| Provider | Apply, verify credentials, manage service access, offers and visits. |
| Admin / staff | MFA login, verification, catalog, booking and financial oversight. |
| Supervisor / reviewers | Reproducible source, diagrams, test evidence and demonstration. |

### Out of scope

Live card processing, emergency dispatch, medical diagnosis, production-scale clinical operations, and unverified exceptional refund workflows. Payment is a controlled simulator only.

## Approach and feasibility

![Figure 2. Four applications; two authentication domains; one shared data layer.](assets/architecture.png)

| Work package | Approach |
| --- | --- |
| Frontend | Next.js for public/patient/provider and React/Vite for staff; localized responsive design. |
| Backend | Separate Express APIs, REST/JSON, shared MongoDB with private R2 storage. |
| Delivery | Independent lockfiles; milestone integration; isolated functional testing. |
| Risk management | Verify data access, transactional transitions, locale rendering and deployment readiness. |

Development uses Node 22.x (at least 22.22.2), npm, a transaction-capable MongoDB environment and isolated credentials. No production credentials are distributed.

## Eight-week milestone plan

| Weeks | Planned output |
| --- | --- |
| 1–2 | Requirements, UI/UX, repository structure, data and API contracts. |
| 2–5 | Auth, profiles, verification, service catalog and marketplace. |
| 5–7 | Offer selection, booking lifecycle, simulated finance, communication. |
| 7–8 | Localization, feedback, regression testing, documentation and demo. |

### Deliverables

Source repository, project proposal, functional/technical documentation, project tracking, test plan and results, user/technical manual, final presentation and preserved infographic.

### Acceptance and risks

A live demo should cover public discovery, provider approval, patient request, eligible offer, selection, test payment, booking and staff oversight. Record actual evidence; do not substitute static inspection for live testing.

> The timeline is reconstructed from the supplied infographic. It is a proposed milestone view, not a dated attendance or completion log.
