# Architecture

Tabibi Go is **four applications plus a private AI service**, sharing one MongoDB database but not their authentication.

```mermaid
flowchart LR
    CW[Client Web · Next.js] -->|/api/v1 proxy| CA[Client API · Express · /api]
    AW[Admin Web · React/Vite] -->|/api/v1 proxy| AA[Admin API · Express · /api/v1]
    CA --> DB[(Core MongoDB Atlas)]
    AA --> DB
    CA -->|upload · signed URLs| R2[(R2 private documents)]
    AA -->|read-only signed URLs| R2
    CA -->|shared secret| AIV[AI verification · FastAPI · Docker]
    CA -->|AI SDK| LLM[Gemini / Groq / OpenAI / Anthropic]
    CA -->|SMTP| MAIL[Nodemailer]
    AA -. HMAC-signed internal review .-> CA
    CA --> COM[(Community: own Mongo · Redis · BullMQ · R2 media)]
```

## Applications

| App | Path | Port | Responsibility |
| --- | --- | ---: | --- |
| Client Web | `apps/client/web` | 3000 | Next.js App Router with next-intl (Arabic default, English `/en`): public SEO pages, patient and provider workspaces, Jo widget |
| Client API | `apps/client/api` | 5000 | `/api`: auth, profiles, documents, marketplace, bookings and QR visits, chat, notifications, feedback, community, assistant, verification gateway |
| Admin Web | `apps/admin/web` | 5173 | Staff console (React, Vite, TypeScript, Redux Toolkit) |
| Admin API | `apps/admin/api` | 5001 | `/api/v1`: staff auth and MFA, permissions, reviews, catalog, assessments, bookings, finance, moderation, audit |
| AI verification | `apps/ai/verification` | 8000 | FastAPI in Docker: photo quality, OCR, face match, liveness, document intelligence |

## Trust boundaries

- **Same browser path, different backends.** Both web apps call same-origin `/api/v1`; Client Web rewrites to the Client API's `/api`, Admin Web proxies to the Admin API's `/api/v1`. Never point both at one upstream.
- **Separate authentication.** Client JWT/cookie sessions (30-minute server-side idle timeout) and staff sessions with TOTP MFA use different secrets.
- **Private storage.** Documents live in private R2. The Client API writes; the Admin API reads with read-only credentials. Browsers only get short-lived signed URLs. Legacy `/uploads` is served through an authenticated private route, never as static files.
- **Internal calls are signed.** Admin ↔ Client review calls use HMAC-SHA256; the AI service only answers requests carrying `VERIFICATION_AI_SECRET`.
- **AI assists, people decide.** Verification results travel with the file to staff; the assistant can only propose changes that the user confirms.

## AI components

**Verification service** (`apps/ai/verification`): OpenCV/NumPy/Pillow quality gates → PaddleOCR (Arabic) and a digit reader for the national ID → DeepFace (Facenet) face match → MiniFASNet liveness → rules that summarize a verdict. PDFs via `pypdf`/`pypdfium2`. Models are fetched and checked at build time; the container runs offline. The Client API calls it before uploads and from a background `verification:worker`.

**Assistant “Jo”** (`apps/client/api/src/assistant`): guard (limits, rate, emergency words) → model through the Vercel AI SDK with role-based tools → read results as cards; changes only through `propose_*` actions that run the same services as the pages after the user confirms. Replies stream over SSE. The provider and model are chosen in `.env`.

## Business workflow

Provider registration (AI-checked documents) → admin review and interview (stage 1) → per-service application and practical assessment (stage 2) → eligible marketplace → patient request or direct booking (optionally found through Jo) → offers → one selection → pending payment → simulated payment → confirmed booking and chat → QR visit start → server-timed visit → end visit with settlement in one transaction → review or report. Eligible cancellations refund in simulation.

## Further reading

- [Architecture atlas](graduation/Architecture_Atlas.pdf) — 15 views with editable [sources](graduation/architecture/)
- [Shared database](DATABASE_ARCHITECTURE.md) · [Development setup](DEVELOPMENT_SETUP.md)
- [AI setup and photo checks](verification/AI-Setup-and-Photo-Checks.md) · [QR visits](visits/QR-Visit-Workflow.md) · [Community setup](community/SETUP.md)
- Operations: [security deployment](SECURITY-DEPLOYMENT-10.3.md), [multi-replica](MULTI-REPLICA-11.5.md), [upload protection](UPLOAD-PROTECTION-11.4.md)
