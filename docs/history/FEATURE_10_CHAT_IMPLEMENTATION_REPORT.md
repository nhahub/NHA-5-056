# Tabibi Go — Feature 10: Booking-scoped Chat & Messaging

## 1. Scope and provenance
Baseline: `tabibi-go-feature08-integrated.zip`, 1,379 files. This is the latest cumulative source available here. All four applications (`api`, `web`, `adminapi`, `adminweb`) are preserved. No distinct Feature 09 implementation archive was available; the implementation uses the actual existing Booking model and lifecycle, not imagined Feature 09 endpoints. No separate cancellation-request state machine exists in this baseline. The new messaging feature does not close conversations for proposals or other non-final booking activity, and does not implement missing Feature 09 operations. If a newer booking implementation exists locally, reconcile its lifecycle before acceptance.

The pre-existing backend had `Conversation`, `ChatMessage`, mounted `/api/chat` routes and a booking-specific chat component. The old write policy permitted completed bookings; there was no complete inbox, per-message delivery/read timestamps, or change notification channel. The new implementation extends the existing models, routes and UI infrastructure. No competing server, database or authentication system was created.

## 2. Booking lifecycle
`api/src/utils/chatPolicy.js` uses actual `Booking` enum values: `confirmed`, `upcoming`, `provider_on_the_way`, `arrived`, `in_progress` permit sending. `completed`, `cancelled`, and historical `provider_rejected` do not permit new messages. A rejected or cancelled pre-confirmation direct booking is not entitled to a newly created conversation unless there is evidence of an earlier confirmation or an existing conversation. `pending_provider` does not allow chat. Existing conversation history remains accessible to authorized participants after a terminal booking state. Status is derived from the authoritative booking at read and write time; there is no separately mutable conversation status that could diverge. Read acknowledgements on historical messages remain permitted; message content is never changed or deleted on closure. The existing marketplace selection path creates/ensures a conversation; the existing direct booking acceptance path now also ensures it, with lazy repair on authorized read if the post-commit operation failed. This does not implement a new direct-booking workflow.

## 3. Data model and concurrency
Existing collections `conversations`, `chatmessages`, `bookings`, `notifications` are reused. `Conversation` retains the unique `bookingId` index and adds `revision`. `ChatMessage` adds optional `clientMessageId`, `sequence`, `deliveredAt`, `readAt`; new compound indexes support idempotent writes, chronological cursor reads, and unread counts. The partial unique index scopes a client message ID to a sender and conversation. `Booking.chatWriteVersion` is an internal, normally excluded ordinal/fence. The application creates the chat unique indexes before listening. The send transaction validates both participants and updates the active booking row conditionally, stores the message, updates preview/revision and persists a generic recipient notification. Concurrent changes to that same booking row conflict with the send transaction, rather than allowing a stale snapshot to bypass closure. Transactions require a replica-set or sharded MongoDB deployment. Unsupported deployments fail closed; no unsafe nontransactional fallback. Index creation and actual concurrent transaction behavior are not verified against Atlas. Check for pre-existing duplicate conversation records before deployment; the archive does not delete any.

Legacy messages are preserved; if old delivery/read timestamps do not exist, receipts are unknown and unread counts are recalculated from message-level state. Consequently some historical messages can appear unread until the recipient views them. No fabricated historical read timestamps. Legacy send consumers without an idempotency key remain compatible; the new UI always sends a cryptographically generated UUID. The same key/body can return a previously committed message after closure but cannot append a new one. A conflicting body for an existing UUID is rejected. Receipt calls now require explicit `messageIds`; external consumers of the former bodyless read-all route must be updated. The included frontend uses the new contract.

## 4. API contracts
All paths below are mounted under `/api/chat`, protected by existing session authentication and patient/provider role middleware. Responses use `{success:true,data:...}`. Errors use the existing HTTP error envelope; foreign booking/conversation access returns 404, invalid inputs 400, inactive/closed send 409. Messages are plain text, trimmed, 1–2000 characters. No arbitrary participant IDs are accepted from the browser.

| Method | Relative path | Function |
|---|---|---|
| GET | `/conversations?page=1&limit=20&scope=all&search=` | Owned inbox, active/closed filters, server-side pagination and counterpart/service search |
| GET | `/unread-count` | Actual unread messages for authenticated role |
| GET | `/by-booking/:bookingId` | Owned booking conversation, idempotent lazy creation where eligible |
| GET | `/conversations/:id` | Authorized counterpart, service, booking status/schedule, canSend and unread |
| GET | `/conversations/:id/messages?limit=50&before=<id>` | Chronological history, bounded cursor pagination; optional forward `after` cursor |
| POST | `/conversations/:id/messages` | `{body,clientMessageId}`; 201 on new message, 200 on exact replay |
| POST | `/conversations/:id/read` | `{messageIds:[...]}` (1–100); acknowledges received messages as read and delivered |
| POST | `/conversations/:id/delivered` | New; `{messageIds:[...]}` records delivery only |
| GET | `/changes?since=<revision>` | New; authenticated, content-free live change signal |

Inbox and message APIs scope on actual authenticated booking participation and verify conversation participant mappings. Counterpart output is limited to name, permitted provider photo, service label and booking context. No contact details, credentials or private documents are returned. Notification bodies do not contain message contents.

## 5. Live communication
Implemented **native HTTP long polling**, rather than adding Socket.IO or a second service. A visible workspace tab opens a bounded 15-second request to `/changes`. A committed send or receipt wakes affected local waiters immediately; a two-second database revision check detects cross-process/Admin changes. The endpoint returns only a revision hash and change flag; normal authenticated APIs retrieve the data. Session authorization is checked again before returning the response. AbortSignal cleans up abandoned waits. Frontend hides/aborts the connection when the tab is not visible, offline or logging out, and revalidates on reconnect; a session rejection stops the loop. Existing inactivity policy does not treat background requests as user activity. This is not WebSocket push, and live latency, reverse-proxy timeout behavior, multi-instance throughput and large-history query cost have not been measured. A deployment proxy must permit the bounded long-poll duration. Database aggregation scans the current user's relevant bookings; consider execution plans and a shared pub/sub system only after load tests.

## 6. Patient and Provider interfaces
The supplied images were used for their split conversation list/thread composition, avatar placement, search, selected-row state, message bubbles and timestamps. Existing Tabibi Go semantic tokens, Next.js locale routing, next-intl, shared API transport and TanStack Query are retained. No screenshot sample names or mock messages are included. On mobile the selected conversation replaces the inbox; a back action returns to the list. UI includes active/closed filters, paginated inbox, older-message loading, message delivery/read labels, unread badges, connection status, text composer, pending/error states and read-only closed history. Read receipts are acknowledged for incoming messages visible in the focused conversation, while delivery is acknowledged when retrieved by that recipient's thread. This does not claim device-wide receipt delivery when the application is closed. No calls, audio recording or file-upload controls were added: existing chat has no authorized attachment contract, and such unsupported actions are intentionally omitted. Real browser rendering and accessibility remain unverified.

Routes (default Arabic and `/en` English):
- `/patient/messages`, `/patient/messages/:conversationId`, `/patient/messages/booking/:bookingId`
- `/provider/messages`, `/provider/messages/:conversationId`, `/provider/messages/booking/:bookingId`

Booking details and provider visit details link to the same canonical booking conversation. The role shells, desktop/mobile navigation, patient dashboard unread query and existing booking notification links integrate the new chat. The real backend owns the unread count and booking permissions. The notification center itself is not redesigned (Feature 11 remains outside scope).

## 7. Source changes
See `feature10-evidence/file-inventory.json` for exact paths. Main backend changes: models, chat policy, live-change utility, controller, route registration, chat service, startup indexes and existing booking acceptance hook. Main frontend changes: chat API adapter, state helpers, hooks, `ChatLive`, `ChatWorkspace`, `ChatNavButton`, six role-localized page files, booking entry and notification links, shell navigation and translation files. Existing `api/package.json` and `web/package.json` add `test:chat` scripts only. Both Admin apps and all four lockfiles remain byte-identical to the supplied baseline. No financial, provider approval, marketplace eligibility or session-policy changes. No Git commit or push.

## 8. Automated test evidence
Node v22.16.0. Working directory for these checks: extracted Feature 10 snapshot. Logs in `feature10-evidence/`.

| Check | Command | Observed result |
|---|---|---|
| Backend Feature 10 | `cd api && npm run test:chat` | 14/14 isolated tests passed |
| Frontend Feature 10 | `cd web && npm run test:chat` | 7/7 isolated tests passed |
| Selected backend regression + feature tests | `cd api && node --test tests/*.test.cjs tests/*.test.js` | 118/118 passed (includes the 14 above) |
| Selected frontend regression + feature tests | `cd web && NODE_PATH=$(npm root -g) node --test $(find tests -maxdepth 1 -name '*.test.mjs' ! -name 'feature00-query-runtime.test.mjs' \| sort)` | 106/106 passed (includes the 7 above) |
| Actual TanStack Query runtime test | `cd web && node --test tests/feature00-query-runtime.test.mjs` | FAILED to load installed library: dependency installation incomplete |
| Static syntax/local import target scan | `NODE_PATH=$(npm root -g) node feature08-evidence/check-source.cjs` | 956 files, 3,849 import targets, 0 errors; not a build |
| Locale checker | `cd web && NODE_PATH=$(npm root -g) node scripts/check-localization.cjs` | 1,287 static/conditional references in 362 files; parity PASS; 128 dynamic call sites require separate review |
| Real MongoDB/HTTP integration | `cd api && node --test tests/chat-feature10-live.integration.cjs` | 1 skipped, TEST_MONGO_URI absent |
| Two-role browser test | `cd web && python tests/chat-feature10-browser.py` | Skipped, exit 77: explicit isolated fixture authorization absent |
| Dependency installs | `npm ci --offline --no-audit --no-fund` (api/web) | ENOTCACHED; bounded online installation attempts timed out, incomplete node_modules |
| Backend startup | `cd api && node src/app.js` | MODULE_NOT_FOUND: express |
| Lint | `cd web && npm run lint` | eslint: not found |
| Type check | `cd web && tsc --noEmit` | TS2688: missing type definitions |
| Production build | `cd web && npm run build` | next: not found |

The 224 passing selected tests include mocks/model doubles and source-contract tests; they are not evidence of Atlas persistence, actual transaction concurrency, live browser message delivery or production readiness. The separate query-runtime test did not pass. The real integration test is provided but unexecuted (skipped), and its completion scenario uses a controlled terminal-state fixture rather than running the entire financial completion workflow. No credentials, production data, or live MongoDB writes were used. No actual application screenshots were generated.

## 9. Acceptance matrix
| Requirement | Status |
|---|---|
| Booking-based conversation, authorization, text validation | IMPLEMENTED — NOT VERIFIED on real DB |
| Send, persistence and idempotency | IMPLEMENTED — isolated service tests passed |
| Live receipt and read status synchronization | IMPLEMENTED — live transport not verified |
| History and pagination | IMPLEMENTED — isolated tests passed |
| Active throughout rescheduling/pending non-final activity | IMPLEMENTED — policy tests passed; missing separate Feature 09 cancellation request workflow |
| Terminal close and read-only history | IMPLEMENTED — isolated service tests passed; real DB and full completion/cancellation integration blocked |
| Patient and Provider inbox/navigation, AR/EN | IMPLEMENTED — static tests passed; browser blocked |
| MongoDB Atlas integration, unique indexes, transaction concurrency | BLOCKED |
| Actual two-role real-time message roundtrip | BLOCKED |
| Admin booking-state synchronization | IMPLEMENTED by authoritative booking reads; real cross-app integration blocked |
| Attachments and calls | NOT IMPLEMENTED (no approved existing contract) |
| Full production acceptance | NOT VERIFIED |

## 10. Local verification / next developer
Preserve existing `.env` files and local Git history; do not overwrite a newer Feature 09 implementation. Install with unchanged lockfiles. Run the two `test:chat` suites and regressions. Start an isolated local MongoDB replica set (not production). Run `TEST_MONGO_URI='mongodb://127.0.0.1:27017/?replicaSet=rs0' node --test tests/chat-feature10-live.integration.cjs` from `api`; test generates and drops a randomly named isolated database and requires replica-set support. Verify actual deployed Atlas on an authorized nonproduction database separately. Start Client API and web with existing development scripts after checking DB/environment safety. For browser test, set `CHAT_TEST_ALLOW_MUTATION=1`, `CHAT_TEST_WEB_URL`, `CHAT_TEST_BOOKING_ID`, `CHAT_TEST_PATIENT_STATE`, `CHAT_TEST_PROVIDER_STATE` using dedicated test accounts and loopback development URL; storage-state files must remain private and outside archives. Run `python tests/chat-feature10-browser.py` from web. Then verify cancellation, completion, rescheduling, logout/login, multiple tabs, unauthorized requests, duplicate concurrent sends and send-versus-terminal-status races against actual MongoDB. Run lint/typecheck/build after dependency install, inspect actual browser console and RTL/mobile layouts. Test actual Feature 09 compatibility before release. No Feature 11 work started.
