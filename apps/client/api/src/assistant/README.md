# AI assistant (`/api/assistant`)

The chat assistant of the client app, for signed-in patients and providers. Everything it needs is in this folder;
`app.js` only mounts the router and creates the indexes. `ASSISTANT_ENABLED=false` turns it off.

## How one message works

1. `POST /api/assistant/messages { text, files?, locale, context }` → `controller.message`
2. `guard.js`: text limits, per-user rate limit (shared counters), emergency words (a fixed "call 123" answer, no model call)
3. `store.acquire`: one answer at a time per user; loads the saved model context
4. `ai/run.js`: the model (`ai/model.js`, chosen in `.env`) gets the rules (`ai/prompt.js`), the history and the tools
   for the user's role (`tools/`). Text streams to the widget as SSE (`stream.js`); every tool result is a card.
5. `store.saveTurn`: the transcript (for the widget) and the model context (last turns, tool calls included).

## Changes need the user's click

The model can only *propose* a change (`propose_*` tools → `actions.createAction` → a confirm card).
`POST /api/assistant/actions/:id/confirm` runs it with the same service the page uses (`actions.js`, `EXECUTORS`),
so every rule (eligibility, 2-hour lead time, working hours, ownership, transactions) still applies.
A confirmation is valid for `ASSISTANT_ACTION_TTL_MINUTES`.

## Endpoints (all need a patient or provider session)

| Method | Path | |
|---|---|---|
| GET | `/status` | `{ enabled, reason?, files }` (the widget shows only when enabled; `files`: `image`, `audio` it may send) |
| GET | `/conversation` | last 40 messages, confirm cards with their current status |
| DELETE | `/conversation` | start over (waiting confirmations are cancelled) |
| POST | `/messages` | `text/event-stream`: `meta`, `activity`, `delta`, `card`, `done`, `error` |
| POST | `/actions/:id/confirm` | `{ action, message }` |
| POST | `/actions/:id/cancel` | `{ action }` |
| POST | `/files` | multipart `file`: a photo (JPG/PNG/WebP) or a WAV voice note → `{ id, kind, ... }` |
| GET | `/files/:id` | the owner's own file only (404 for anyone else) |

## Photos and voice notes (`files.js`)

- The widget makes photos smaller and turns voice notes into 16 kHz mono WAV, uploads them (`POST /files`), then sends
  their ids with the message (at most 3).
- The API checks the real bytes (not the name), re-encodes every photo with `sharp` (upright, ≤ 1600 px, JPEG, no
  location or other metadata), accepts only plain PCM WAV up to 75 s, and keeps them in `assistantfiles`
  (owner only, deleted after `ASSISTANT_FILE_DAYS`, or at once on "new chat"). Uploads have their own limits.
- The model gets them as file parts (Gemini reads photos and listens to voice notes). The saved history keeps only
  `assistant-file:<id>` references: the last two turns with files are sent again, older ones become a short note.
- Rules for photos and voice notes are in `ai/prompt.js` (describe neutrally, never diagnose, point to the platform's
  service or say it is not available, danger signs → `emergency_help`).
- `ASSISTANT_FILES=false` turns them off; they are also off when a model in the chain cannot read them
  (`config.fileKinds`). With Gemini's free tier Google may use what is sent to improve its products: use test files,
  and a paid (billing) project before real patients' photos.

## Add a tool

1. Add it in `tools/patient.js` or `tools/provider.js` with `define(name, { description, input, run })`.
   `run` calls an existing service with `user._id` / `user`, shows a card with `turn.card(...)` (shapes in `cards.js`)
   and returns a short summary for the model.
2. For a change, call `createAction({ type, payload, card })` and add the type to `EXECUTORS` in `actions.js`.
3. Add the tool's "working…" label in `apps/client/web/src/messages/*/assistant.json` → `activity`.

## Switch the model

`.env` only: `AI_PROVIDER` (google | groq | openai | anthropic), `AI_MODEL`, `AI_FALLBACK_MODELS`, and the key.
The AI SDK packages are ES modules, loaded on the first message (`ai/model.js`); Node.js 22 or newer is required.
