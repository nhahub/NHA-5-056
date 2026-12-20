<div align="center">

<img src="docs/graduation/assets/Brand_Logo.png" width="280" alt="Tabibi Go">

# Tabibi Go — AI-Powered Home Healthcare Marketplace

**Verified nurses, physiotherapists and doctors, booked to your home — with AI that checks every identity and an assistant that books for you.**

DEPI · Digital Egypt Pioneers Initiative · Graduation Project 2026  
Software Development — React Frontend Web Developer

![Next.js](https://img.shields.io/badge/Next.js-16-000000?logo=nextdotjs&logoColor=white)
![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)
![Node.js](https://img.shields.io/badge/Node.js-22-339933?logo=nodedotjs&logoColor=white)
![Express](https://img.shields.io/badge/Express-API-000000?logo=express&logoColor=white)
![MongoDB](https://img.shields.io/badge/MongoDB-Atlas-47A248?logo=mongodb&logoColor=white)
![Python](https://img.shields.io/badge/Python-FastAPI-009688?logo=fastapi&logoColor=white)
![Gemini](https://img.shields.io/badge/Google-Gemini-8E75B2?logo=googlegemini&logoColor=white)
![Arabic + English](https://img.shields.io/badge/i18n-Arabic%20RTL%20%2B%20English-00666B)

[Documentation](docs/graduation/Project_Documentation.pdf) · [Architecture atlas](docs/graduation/Architecture_Atlas.pdf) · [Presentation](docs/graduation/Final_Presentation.pdf) · [Manual](docs/graduation/User_and_Technical_Manual.pdf)

</div>

<a href="docs/graduation/assets/Tabibi_Go_Infographic_AI.png"><img src="docs/graduation/assets/Tabibi_Go_Infographic_AI.png" alt="Tabibi Go project infographic: architecture, technology stack, security, the AI layer, user journeys and booking lifecycle" width="100%"></a>

---

## Contents

[Overview](#overview) · [The AI layer](#the-ai-layer) · [User journeys](#user-journeys) · [Architecture](#architecture) · [Tech stack](#tech-stack) · [Security](#security) · [Repository layout](#repository-layout) · [Getting started](#getting-started) · [Quality](#quality-and-evidence) · [Documentation](#documentation)

## Overview

Tabibi Go is a bilingual (Arabic RTL + English) marketplace for care that doesn't need a clinic. Patients find a service or a provider, post a request or book directly, compare offers, and get a verified professional at home. Providers are vetted in two stages: professional approval, then a practical assessment for each service they unlock. Staff run everything from a separate admin console.

**Highlights**

- **Two-stage provider verification**: profile and documents first, then an assessment per service.
- **Open and direct requests**: providers compete with offers, or the patient books one provider directly.
- **QR-verified home visits**: the provider scans to start and to end each visit, with a fallback code.
- **AI identity and document checks**: run in-house before anything reaches staff.
- **AI assistant "Jo" (جو)**: finds providers, checks free times and prepares bookings in Egyptian Arabic or English.
- **Community**: verified providers publish health tips; public pages are built for search engines.
- **Finance**: prepaid provider balance, commission, ledger and simulated payments.

## The AI layer

Two AI systems are built into the product: one protects trust, the other does the work with the user.

### 1. AI identity and document verification

A private **Python + FastAPI** service in **Docker**, running on our own server. ID cards and selfies never go to an outside AI. The checks run **before every upload** (`VERIFICATION_AI_REQUIRED=true` by default). The user gets a specific reason to retake a photo straight away, instead of waiting days for a rejection.

| Step | What runs | What it checks |
| --- | --- | --- |
| 1. Capture | Camera or upload | ID card front/back + selfie, or provider documents (photo or PDF) |
| 2. Photo quality | OpenCV · NumPy · Pillow | Blur, glare, lighting, framing, cut-off, "not a document" |
| 3. Read the card | PaddleOCR (Arabic) | Birth date and gender from the national ID number, expiry, name match |
| 4. Face match | DeepFace · Facenet | Selfie against the ID photo |
| 5. Liveness | MiniFASNet (PyTorch) | Rejects a screen or a printed photo |
| 6. Human decision | Admin console | Results arrive with the file. **The AI never approves anything on its own.** |

PDFs are read with `pypdf` and rendered with `pypdfium2`. Card details the patient confirms fill the profile in one tap. After verification, the name, birth date and gender stay locked to the card. Patients can still choose a display name.

### 2. "Jo" (جو), the AI assistant

A chat assistant for signed-in patients and providers, built on **Google Gemini** through the **Vercel AI SDK**. Switching to Groq, OpenAI or Anthropic is a settings change, not a code change.

- **Acts, not only answers**: 28 tools over the real platform (services, providers, free times, bookings, requests, offers, documents, activation status).
- **Confirm before act**: every change (booking, offer, cancellation) is shown as a confirm card. It then runs through the same services the pages use, so every business rule still applies: 2-hour notice, working hours, ownership.
- **Text, voice notes and photos**: photos are re-encoded and stripped of metadata. Replies stream live over SSE.
- **Guarded**: per-user rate limits, an instant "call 123" answer for emergency words, never a diagnosis, and protection against prompt injection.
- **Page-aware**: it knows which page the user is on, and an animated 3D mascot is built with three.js and React Three Fiber.

## User journeys

| Journey | What they do |
| --- | --- |
| **Patient** | Discover services, request or book a provider, compare offers, simulated payment, chat, review. Verify identity with the camera (AI-checked). Book by chatting with Jo. |
| **Provider** | Register and get approved (stage 1), with AI pre-checked documents. Unlock services by assessment (stage 2). Answer open and direct requests, run visits with QR, manage wallet and ledger, publish in the Community. |
| **Admin** | Separate login with MFA and permissions. Manage the catalog (professions, categories, services). Review patients and providers with AI results. Handle service eligibility, finance, complaints and moderation. |

**Booking lifecycle:** AI checks → provider approval → service eligibility → request → offers → simulated payment → QR visit (start → end) → review.

## Architecture

<img src="docs/graduation/architecture/01_system_context.svg" alt="System context architecture" width="100%">

| Application | Stack | Role |
| --- | --- | --- |
| `apps/client/web` | Next.js 16 · React 19 | Patient and provider web app, public SEO pages |
| `apps/client/api` | Node.js 22 · Express | Client API, AI gateway, assistant, community |
| `apps/admin/web` | React 19 · Vite · TypeScript | Staff console |
| `apps/admin/api` | Node.js 22 · Express | Admin API (independent auth and policies) |
| `apps/ai/verification` | Python · FastAPI · Docker | Private AI verification service |

Both APIs share a core **MongoDB Atlas** database. Private documents live in **Cloudflare R2** behind signed URLs, and email goes out through **Nodemailer**. The optional Community runs on separate data and storage: its own MongoDB, a Redis cache and queue, a BullMQ worker, and Sharp → WebP media in a separate R2 bucket. See [all 15 architecture views](docs/graduation/Architecture_Atlas.pdf).

## Tech stack

| Area | Technologies |
| --- | --- |
| Client frontend | React 19, Next.js 16, JavaScript/JSX, TanStack Query, next-intl, next-themes |
| Admin frontend | React 19, Vite, TypeScript, React Router 7, Redux Toolkit, TanStack Table, i18next, Recharts |
| Shared UI | Tailwind CSS 4, Radix UI / shadcn, React Hook Form, Zod, Lucide, Sonner |
| Backend and data | Node.js 22, Express 5/4, MongoDB Atlas, Mongoose, REST/JSON, AWS SDK (S3/R2), Multer, Nodemailer |
| Community | Redis / ioredis, BullMQ, Sharp, WebP, Cloudflare R2, Next.js SSR/SEO |
| AI verification | Python, FastAPI, Uvicorn, DeepFace (Facenet), MiniFASNet (PyTorch), TensorFlow, PaddleOCR (Arabic), OpenCV, NumPy, Pillow, pypdf, pypdfium2, Docker |
| AI assistant | Google Gemini, Vercel AI SDK, tool calling with Zod, SSE streaming, sharp, three.js, React Three Fiber |

## Security

JWT · HttpOnly cookies · RBAC with custom permissions · ownership checks · staff MFA (TOTP) · bcrypt · AES-256-GCM · HMAC-SHA256 · Helmet / CORS · rate limiting · signed R2 URLs · 30-minute idle timeout · audit logs.

**AI safety:** identity data stays in-house. The AI service only answers calls that carry a shared secret. Staff make every approval. The assistant can only propose; the user confirms each change.

## Repository layout

```text
apps/
  client/web          Next.js app (patients, providers, public pages)
  client/api          Express API (+ assistant, community, verification gateway)
  admin/web           React/Vite staff console
  admin/api           Express admin API
  ai/verification     FastAPI AI service (Dockerfile, models, rules, tests)
docs/                 Graduation package, architecture, verification, community, acceptance
scripts/              Dev start script, dependency and health checks
```

## Getting started

**Prerequisites:** Node.js 22, Docker Desktop, a transaction-capable MongoDB (Atlas works), and Python 3.11 only if you run the AI service outside Docker.

1. **Environment.** Copy every `.env.example` to `.env` in its app folder and fill it in. Real `.env` files are git-ignored: never commit them. The assistant needs `GOOGLE_GENERATIVE_AI_API_KEY`. The AI service shares `VERIFICATION_AI_SECRET` with the Client API.
2. **AI service.** Build and create the container once, following [AI setup and photo checks](docs/verification/AI-Setup-and-Photo-Checks.md).
3. **Install** dependencies in each app: `npm install` in `apps/client/api`, `apps/admin/api`, `apps/client/web` and `apps/admin/web`.
4. **Run everything** (Windows), from the repository root:

   ```powershell
   powershell -ExecutionPolicy Bypass -File scripts\start-dev.ps1
   ```

   This starts the AI container and opens the four apps. Client web: `http://localhost:3000`. Admin: `http://localhost:5173`.

   To run them by hand instead, use `npm run dev` in each of the four app folders. Optional workers: `npm run community:worker` and `npm run verification:worker` in `apps/client/api`.
5. **Check the AI.** In `apps/client/api`, run `npm run verification:doctor`.

Open the admin console from an origin listed in `CORS_ORIGINS` (for example `localhost`, not `127.0.0.1`). Use synthetic, consented test identities, never real patient data.

## Quality and evidence

- The recorded Task 13 acceptance run gave **826 passing results and 16 dependency-blocked results**, including 11 local AI HTTP tests. This is earlier evidence, not code coverage.
- **Community: 52/52 local checks** (43 tests + 9 infrastructure probes).
- The AI service has its own tests and self-test (`apps/ai/verification/tests`, `selftest`), and the doctor checks it end to end.
- Payments are **simulated**. Human review is authoritative. No medical or identity-issuer certification is claimed, and real-world AI accuracy has not been formally measured.

## Documentation

| Deliverable | Reference |
| --- | --- |
| Project documentation | [PDF](docs/graduation/Project_Documentation.pdf) · [DOCX](docs/graduation/Project_Documentation.docx) |
| Proposal | [PDF](docs/graduation/Project_Proposal.pdf) · [DOCX](docs/graduation/Project_Proposal.docx) |
| Final presentation | [PDF](docs/graduation/Final_Presentation.pdf) · [PPTX](docs/graduation/Final_Presentation.pptx) |
| Architecture | [Atlas PDF](docs/graduation/Architecture_Atlas.pdf) · [SVG/PNG/DOT sources](docs/graduation/architecture/) |
| Technical reference | [API, models, environment](docs/graduation/Technical_Reference.pdf) · [schema fields](docs/graduation/Schema_Field_Reference.pdf) |
| User and technical manual | [PDF](docs/graduation/User_and_Technical_Manual.pdf) |
| Test plan | [PDF](docs/graduation/Test_Plan_and_Results.pdf) · [acceptance matrix](docs/graduation/reference/Acceptance_Matrix.csv) |
| Graduation handoff | [Index](docs/graduation/README.md) · [Arabic demo script](docs/graduation/DEMO_SCRIPT_AR.md) · [submission checklist](docs/graduation/SUBMISSION_CHECKLIST.md) |
| Engineering notes | [Community](docs/community/) · [Verification](docs/verification/) · [Acceptance](docs/acceptance/) · [Audit](docs/audit/) |

The original infographic is kept at [`docs/graduation/11_Project_Infographic.png`](docs/graduation/11_Project_Infographic.png).

---

<div align="center">

**Tabibi Go** · Home Healthcare Marketplace · DEPI 2026 · Development candidate · Payments simulated

</div>
