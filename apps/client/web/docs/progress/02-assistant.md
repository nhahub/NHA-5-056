# Feature 02 — AI Assistant (patients and providers)

## Done (eslint ✓, localization check ✓, `next build` ✓, backend checks with a scripted model ✓, browser run ✓)

A chat assistant, **جو** (Go), inside the patient and provider workspaces. It does what the user does by hand: find a service or provider from symptoms, show free times, prepare a booking or a public request, list bookings, requests and offers, cancel, accept or decline direct requests, send or withdraw offers, and check documents and verification. The user can also send a photo or a voice note: جو looks or listens, then points to the service on Tabibi Go that fits, or says plainly that it is not offered yet. **Every change waits for the user's Confirm button.**

### How it works

- The model (Vercel AI SDK v7) reads through tools and only *proposes* changes. A `propose_*` tool saves an `AssistantAction` (pending, 10 minutes) and shows a confirm card; the user's **Confirm** runs the platform's existing service for the signed-in user. The user id always comes from the session, never from the model.
- Answers stream as Server-Sent Events through the existing `/api/v1` proxy (checked with `next start`: events arrive one by one, no buffering or compression).
- Safety: an acute-emergency message gets the "call 123" card without calling the model; no diagnosis; tool results are treated as data, not instructions; per-user limits (10 messages a minute, 150 a day by default).
- Model switch with no code change: `AI_PROVIDER` / `AI_MODEL` / `AI_FALLBACK_MODELS` in `api/.env` (google, groq, openai, anthropic). Default: `gemini-3.8-flash`, then `gemini-3.5-flash-lite` if the first fails before answering.

### Backend — `apps/client/api/src/assistant/`

| File | Role |
|---|---|
| `config.js` | env → model chain, limits, why the assistant is off (`disabled`, `node_version`, `no_api_key`, `missing_packages`) |
| `ai/model.js` | loads `ai` and the provider packages lazily (they are ESM-only) |
| `ai/prompt.js` | instructions: language, rules, role flow, the page the user is on |
| `ai/run.js` | one turn: tries the model chain, streams text, collects cards |
| `tools/patient.js` (15 tools), `tools/provider.js` (11), `tools/shared.js` (`open_page`, `emergency_help`, both roles) | read data through existing services, build cards |
| `files.js` | photo and voice note uploads: checks, clean copy, storage, what the model receives |
| `actions.js` | confirm / cancel; executors call the existing request, booking and offer services |
| `store.js` | one conversation per user, busy lock, history kept for the model |
| `guard.js` | rate limit (existing `AuthRateCounter` collection), input and page-context checks, emergency patterns |
| `stream.js`, `cards.js`, `i18n.js` | SSE, card shapes, Arabic/English text, Cairo time |
| `models/AssistantConversation.js`, `models/AssistantAction.js`, `models/AssistantFile.js` | collections `assistantconversations` (deleted after `ASSISTANT_RETENTION_DAYS`), `assistantactions`, `assistantfiles` (deleted after `ASSISTANT_FILE_DAYS`) |

Module notes for developers: `apps/client/api/src/assistant/README.md`.

### Name and colors

- Name: **جو** in Arabic, **Go** in English (`src/messages/{ar,en}/assistant.json` → `name`, plus the intro line in `api/src/assistant/ai/prompt.js`).
- Colors: orange from the swirl of the logo by default. One switch: `src/features/assistant/theme.js` → `ASSISTANT_TONE` (`'orange'` or `'teal'`). The color sets are in `src/features/assistant/components/tones.css`; `--asst-hue` is the main color and the rest is derived from it. The mascot uses the logo's bright orange; the header, teaser and buttons use deeper shades of it with white text, and the user's messages a soft peach. The 3D mascot, the chat, the cards and the teaser all read from there, in light and dark mode.

### Photos and voice notes

- In the chat: the photo button (up to 3 photos, also by paste or by dropping them on the chat), and the mic button when the box is empty (a voice note up to 1 minute, with a live level meter, cancel and send). Sent photos open full size; voice notes play inside the message.
- In the browser (`lib/media.js`, `hooks/useAttachments.js`, `hooks/useVoiceRecorder.js`): photos are made smaller before upload (≤ 1600 px, JPEG) and voice is turned into a small 16 kHz mono WAV. Uploads show their progress and can be retried or removed.
- In the API (`files.js`): the real bytes are checked (not the file name), every photo is saved again with `sharp` (upright, ≤ 1600 px, no location or camera data), and only plain WAV up to 75 s is accepted. Files are kept for their owner only, deleted after `ASSISTANT_FILE_DAYS` (7) or at once on "new chat". Limits: 3 per message, 8 uploads a minute, 40 a day.
- What جو answers (`ai/prompt.js`): it describes what it sees in neutral words and never names a disease or judges how serious it is; when a service fits it says it is on Tabibi Go and shows providers or the service; when nothing fits it says it is not offered yet and suggests a specialist at a clinic; danger signs show the emergency card (`emergency_help`); a prescription or referral is used only to find the service; ID and certificate photos are sent to the documents or verification page.
- The model gets the photo or voice itself (Gemini reads photos and listens to voice notes). The saved history keeps only references: the last two turns with files are sent again, older ones become a short note.
- Off switch: `ASSISTANT_FILES=false`. They are also off by themselves when a model in the chain cannot read them (Groq: none; OpenAI and Anthropic: photos only), and the buttons are hidden.
- Privacy: with a free Gemini key, Google may use what is sent to improve its products and people may read it. Use test photos and voices, and a paid (billing) key before real patients send theirs.

### Frontend — `apps/client/web/src/features/assistant/`

- `AssistantLauncher` is the only part in the page's first load. After the page is idle it loads the API client, asks `/assistant/status`, and only then loads the widget (`next/dynamic`, no SSR). Measured on the patient dashboard (production build): the first-load chunks hold the launcher only; the widget, its CSS, the chat panel and three.js load later and on demand.
- Widget: 3D mascot (three.js; 2D fallback when WebGL is missing, on Save-Data or low memory), teaser bubble, chat panel, cards (providers, services, free times, lists, confirm, result, documents, progress, links, emergency), Markdown subset, Stop / Retry, unread badge, Escape to close, full screen on phones, RTL/LTR, light/dark.
- Proactive help: one greeting per browser session (after 6 s), and an offer on some pages after the user stays still: patient dashboard 25 s, new request 35 s, request detail 30 s, bookings 40 s, verification 30 s, profile 45 s; provider home 30 s, setup 30 s, documents 30 s, requests 35 s, services 35 s, visits 40 s (`lib/proactive.js`).
- The mascot can be dragged anywhere (mouse or finger; a short press is still a click). The spot is kept per role in `localStorage` (`tabibi-assistant:spot:<role>`); dropping it near its default corner puts it back. The teaser and, on wide screens, the chat open next to it toward the middle of the screen (`hooks/useDraggableDock.js`).
- While an answer is written the list follows it until the user's question reaches the top, then the rest waits behind the "latest" button, so long answers read from their start.
- Styling: plain CSS files with a prefix (`asst-panel-…`, `asst-card-…`) read through `*.styles.js` (`s.composer` → `asst-panel-composer`). Not CSS modules on purpose: see "Project note" below.
- Text: `src/messages/{ar,en}/assistant.json`. The activity line for a tool is `activity.<toolName>`.

### Existing files changed

- `apps/client/api/src/app.js`: mounts `/api/assistant` and creates the assistant indexes at startup (2 lines).
- `apps/client/api/package.json`: `ai`, `@ai-sdk/google`, `@ai-sdk/groq`, `@ai-sdk/openai`, `@ai-sdk/anthropic`, `zod`.
- `apps/client/api/.env.example`: "AI assistant" section.
- `apps/client/web/package.json`: `three`, `@react-three/fiber`.
- `apps/client/web/src/i18n/request.js` and `scripts/check-localization.cjs`: the `assistant` namespace.
- `apps/client/web/src/app/[locale]/(patient)/patient/layout.js` and `(provider)/provider/layout.js`: pass the `assistant` messages and render `<AssistantLauncher>`.

### Decisions taken (easy to change)

- The assistant can cancel a booking, only through a confirm card.
- Conversations are kept 30 days (`ASSISTANT_RETENTION_DAYS`).
- Signed-in patients and providers only; public pages and guests never load it.
- No wallet or balance tools (the project excludes financial UI).
- Photos and voice notes in the chat are for health questions. Documents (ID, certificates) still go through `/patient/verification` and `/provider/documents`, where consent, expiry date and camera are handled (phase 2 brings them into the chat).

## Setup

1. Node.js 22 or newer (`node -v`).
2. `npm install` in `apps/client/api` and in `apps/client/web` (adds the new packages and updates both lockfiles). Photos and voice notes need no new package (`multer` and `sharp` are already in the API).
3. In `apps/client/api/.env`: `GOOGLE_GENERATIVE_AI_API_KEY=<key from Google AI Studio>`. The other settings have defaults (see `.env.example`).
4. Restart the API and the web app. The mascot appears in the patient and provider workspaces a moment after the page loads.
5. The mic asks the browser's permission the first time, and works on `localhost` or HTTPS only.

## Endpoints used (session cookie, roles patient / provider)

- `GET /api/assistant/status` → `{ enabled, reason?, files }` (`disabled`, `node_version`, `no_api_key`, `missing_packages` = npm install not run; `files`: `image`, `audio` that can be sent)
- `GET /api/assistant/conversation` → `{ id, busy, messages[] }` (last 40)
- `DELETE /api/assistant/conversation` → start over (pending confirmations are dropped)
- `POST /api/assistant/messages` `{ text, files?: [id], locale, context: { path } }` → `text/event-stream`: `meta`, `activity`, `card`, `delta`, `done`, `error` (text may be empty when files are sent)
- `POST /api/assistant/files` multipart `file` (photo or WAV) → `201 { id, kind, mediaType, size, width, height | durationMs }`
- `GET /api/assistant/files/:id` → the file, for its owner only (`404` for anyone else)
- `POST /api/assistant/actions/:id/confirm` `{ locale }`, `POST /api/assistant/actions/:id/cancel`
- Errors: `401`, `403` (other roles), `400 VALIDATION_ERROR`, `429 RATE_LIMITED` (+ `retryAfter`), `409 ASSISTANT_BUSY`, `410 ACTION_EXPIRED`, `409 ACTION_HANDLED`, `503 ASSISTANT_UNAVAILABLE` (`reason`); files: `413 FILE_TOO_LARGE` / `VOICE_TOO_LONG`, `415 FILE_TYPE`, `400 FILE_INVALID` / `FILE_MISSING` / `VOICE_TOO_SHORT` / `FILE_EXPIRED`, `403 ASSISTANT_FILES_OFF`.

## Adding a tool

1. Read-only: add `define('name', { description, input: z.object(...), run })` in `tools/patient.js` or `tools/provider.js`. Return small plain JSON for the model, and show data with `turn.card({...})` (shapes in `cards.js`).
2. A change: add a `propose_*` tool that calls `createAction(...)`, and an executor in `actions.js` (`EXECUTORS['<role>.<type>']`) that calls the existing service.
3. Add the activity line `activity.<name>` in both `assistant.json` files and any new text in `i18n.js`.

## Verified

- Backend with a scripted model: tool calls and JSON results, cards, SSE events, confirm → existing service payload, second confirm refused, fallback model on a 429, emergency path, validation, `401` without a session, app startup with the route mounted.
- Browser (Chrome, production build + `next start`, scripted API with sample data): Arabic and English, light and dark, desktop and phone, patient and provider, booking flow end to end (symptoms → providers → free times → confirm → done), bookings, emergency, documents, verification, error banner + retry, page help offer.
- Photos and voice notes, backend: photo saved again as JPEG with its camera data removed, WAV length checks, wrong or fake files refused, the model receives the photo while the history keeps a reference, another user can neither open nor send someone else's file, more than 3 files refused.
- Photos and voice notes, browser (Chrome with a test mic): photo upload with progress, send with a caption, answer with the nurses card, full-size viewer, recording bar, voice note sent and answered, playback, drop zone, "photos only" notice; Arabic and English, light and dark, phone.
- Not run here: real Gemini calls and the real database (no network to them from the test machine). The first live run is on your machine.

## Project note (not changed)

`next.config.mjs` → `turbopack.rules['*.css']` has `as: '*.css'`. It turns every `*.module.css` into global CSS with empty class names, so `src/features/booking/components/SimulationCheckout.module.css` does not style the checkout card today. Removing the `as: '*.css'` line keeps Tailwind working and makes CSS modules work again (tested in dev). The assistant does not depend on this.

In development, the Next.js dev indicator sits bottom-left, over the mascot in Arabic. Production is not affected.

## Next

- First live run with a real key (AR/EN, both roles), then Postman checks of the endpoints above.
- Phase 2: documents and verification through the chat (the user sends the ID or certificate in the chat, it goes to its place after the user confirms, then the existing verification AI is checked).
- Optional later: more providers in `AI_FALLBACK_MODELS` (Groq is free, text only).
