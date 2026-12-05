# Tabibi Go — Session management enhancement

**Decision:** IMPLEMENTED — UNIT VERIFIED; REAL APPLICATION ACCEPTANCE BLOCKED. 30-minute idle policy defaults on the Client API. Coordinated web/API deployment required. No feature work beyond session lifetime and persistence was performed.

## 1. Existing architecture

- Baselines: `tabibi-go-feature00-web.zip` (latest delivered Feature 00) and `api.zip` (unchanged Client backend snapshot). The archive snapshots have no Git history. The previous audit and Feature 00 reports remain historical, not fresh acceptance evidence.
- Frontend: Next.js 16.4.6, React 19.3.0, next-intl, TanStack Query; browser `/api/v1/*` rewrites to Client API `/api/*`. SSR reads the existing `SESSION_COOKIE_NAME` (default `jwt`) and forwards it through `src/lib/api/server.js`. `src/proxy.js` remains a cookie-presence UX guard; protected layouts and API verify authorization.
- Backend: Express, Mongoose, shared MongoDB architecture. `src/app.js` mounts `/api/auth` and protected Client modules; `authenticate` is shared. `authorizeRoles` continues to enforce the role. Admin sources were not supplied or modified.

## 2. Original behavior and root cause

`api/src/services/token.service.js` signed access JWTs (code default 15m), generated a random refresh token (code default 7d), and stored its SHA-256 hash in the `refreshtokens` collection. `sessionCookie.js` gave the access cookie the access JWT's expiry. `auth.controller.js` accepted `{refreshToken}` at `/api/auth/refresh` and `/api/auth/refresh-token`, returned rotated tokens in JSON, and did not update the browser's cookie. `auth.service.js`, OTP verification and Google sign-in issued independent access/refresh credentials. The original rotation used a read then save/revoke followed by insert; concurrent requests were not atomic. The shared auth middleware checked JWT/user but did not enforce an idle deadline or session revocation. Cookie logout without body refresh token only cleared a browser cookie; copied access credentials could remain valid until JWT expiry. The web `authApi` ignored token fields, so automatic secure browser refresh was not connected. A JS timer alone cannot fix these gaps.

Actual supplied `.env` was preserved byte-for-byte in the working copy and is not distributed. Configuration values and credentials were not printed. Access and refresh duration settings are present and use supported explicit-unit strings. `SESSION_IDLE_TIMEOUT` was not previously configured; the default now applies. `CLIENT_PUBLIC_URL` was not configured in the supplied API environment.

## 3. Implemented inactivity policy

At issuance, server time determines `idleExpiresAt = min(now + SESSION_IDLE_TIMEOUT, credentialExpiresAt)`. `SESSION_IDLE_TIMEOUT` is an integer **minutes** setting on the API (default/example 30), validated at server startup. The browser reads deadline, server time, credential expiry and timeout from the API rather than a second hardcoded 30-minute policy. Authentication requires the signed credential's session ID and user ID to match a nonrevoked existing record with both deadlines strictly greater than server time. At the exact idle deadline the record fails authorization; expired records cannot be revived by either refresh mode. Passive GETs, background polling, timers, visibility changes, page reload and reopen do not write the idle field. An already authorized operation may finish after the deadline; subsequent authentication is denied.

The browser sends an explicit activity renewal to the existing refresh endpoint on trusted DOM pointer/click, key, input, wheel and touch activity. Repeated keys and synthetic events are ignored. Activity is coalesced within five seconds (pending events are discarded after eight seconds or on suspension). The server uses receipt time, not client-provided timestamps. As with networked idle policies, timing follows the last server-accepted interaction; coalescing/network delays and activity that cannot reach the server may slightly affect the wall-clock time relative to the last physical event. Browser back/reopen/focus and automatic route changes only revalidate; UI navigation clicks/keyboard interactions count. A malicious client in possession of a valid credential can imitate user activity; DOM events are UX heuristics, not a proof of human presence. Server-side expiry is the security boundary.

## 4. Backend changes and justification

`RefreshToken` already owns token hash, user, credential expiry, revocation and TTL index. An independent idle deadline cannot be reliably represented by the existing `expiresAt` without changing refresh expiry semantics and the shared TTL contract. Added exactly one required Date field, `idleExpiresAt`, to the Client model source; no collection, index, User schema, Patient/Provider/Booking model, migration script or database record was modified. Legacy session records lacking this field and legacy JWTs without session IDs fail closed; users must sign in once after deploying both applications. No automatic backfill is safe because old records do not provide trustworthy recent-activity evidence. Existing TTL cleanup remains tied to credential expiry.

`issueSession` creates one row and signs two purpose-scoped credentials. `authenticate` validates the signed credential and its row on all shared protected routes; legacy access cookie/API bearer compatibility remains for newly issued tokens. `renewSessionActivity` uses atomic `findOneAndUpdate` with live-row conditions and `$max` for monotonically increasing deadlines, never creating a second session. `rotateRefreshToken` uses an atomic compare-and-swap on the old hash so only one concurrent legacy rotation can succeed. The row ID and original owner survive rotation. `logout` revokes the row before clearing the cookie; it also supports old explicit body-token logout. A browser replacement login revokes the preceding browser session but not other independently issued device sessions. The existing role/status checks are preserved. The extra DB session lookup per authenticated request and write per accepted activity batch are intentional security costs; real performance is not measured.

## 5. Frontend changes

`src/providers/AppProviders.jsx` mounts `SessionLifecycle` inside the existing locale and Query providers, covering Patient, Provider and public signed-in pages. The coordinator reads `/auth/me` without activity side effects, renews only on real recent interaction, polls status every 30 seconds while an authenticated tab is visible, stops routine polling for confirmed guests, and revalidates on visibility/focus/pageshow/online. Only one operation is in flight per coordinator. HTTP errors or account-switch signals trigger a current-cookie check instead of blindly redirecting a possibly newly signed-in user. A verified ending clears query/cache state and hard-navigates to localized login with a safe relative return destination (provider intent retained); auth destinations are excluded from redirects. Protected SSR layouts attach the expired reason for dead cookies. Login flows still use their existing post-login redirect resolver; provider return handling was not redesigned. A known expired but unconfirmed session is blocked rather than displayed as authenticated if connectivity is lost. No business request is automatically replayed.

`auth-api.js` sends `X-Tabibi-Client: web` on existing auth calls. `apiRequest` and progress-enabled XHR observe session rejection and add a known expected session ID to non-auth operations and logout, preventing stale UI from issuing actions with a changed cookie. The existing logout hook now navigates only after server-confirmed logout; on failure it shows a localized error. The root adds Arabic/English session-expired and unavailable feedback using existing next-intl messages, semantic `tokens`, Sonner and current RTL/LTR direction. The visual references were reviewed for concise status hierarchy, spacing and card treatment; no reference colors, sample data, progress percentages, profile layouts, new widgets or login-screen redesign were copied. Existing theme/CSS design tokens remain untouched.

## 6. Cookie and token configuration

| Configuration | Behavior |
|---|---|
| `SESSION_IDLE_TIMEOUT` | 30 minutes default, validated server-side, controlled test override permitted |
| `JWT_ACCESS_EXPIRY` | Existing short bearer access credential lifetime retained; explicit positive s/m/h/d values |
| `JWT_REFRESH_EXPIRY` | Existing rolling refresh-credential lifetime retained (code default 7d); not an absolute per-login limit |
| `JWT_ACCESS_SECRET` | Existing signing secret; production refuses missing/default development secret |
| `SESSION_COOKIE_NAME` | Existing name/default and path `/` retained |
| `CLIENT_PUBLIC_URL` | Exact public web origin recommended/required for older browsers without Fetch Metadata when proxy Host differs |

Browser session uses one persistent HttpOnly signed ticket in the existing cookie name. It is a distinct `client-browser-session` purpose, not accepted as a bearer access JWT, with a cryptographic expiry bounded by the current refresh window and mandatory live DB validation on every protected API. It allows SSR restoration without relying on a browser JS refresh loop or exposing a refresh secret. Secure remains enabled in production, SameSite remains Lax, no new domain scope. Browser cookie lifetime alone never authorizes a session. Direct legacy callers without the web header retain short-lived access cookie and JSON `{accessToken,refreshToken}` responses. Normal web login/OTP/Google responses exclude both tokens and return user + nonsecret session metadata. Browser refresh returns metadata only. Existing raw-token JSON contract remains for non-web clients.

Previous refresh rotations reset the refresh expiry; there was no hard absolute maximum from login. The browser renews its persistent ticket near the current credential expiry (within the smaller of idle duration or half the credential lifetime) on explicit activity; normal activity only extends the idle deadline. Legacy raw-token rotation renews its credential window while preserving idle; explicit activity header can slide idle for direct clients. No new hard absolute limit was imposed. If the credential expires without renewal it is denied. An idle-expired persistent cookie may physically remain until replacement, explicit logout, or credential expiry: it is unusable, and it deliberately is not cleared by arbitrary late 401 responses that might erase a newer login cookie. Explicit logout clears it and revokes the row. An absolute credential expiry that removes the cookie may be indistinguishable from an ordinary guest on a direct server navigation.

## 7. Existing refresh contract

Mounted endpoints are unchanged. `/api/auth/refresh` and `/api/auth/refresh-token` still dispatch `refreshTokenController`.

| Operation | Browser contract |
|---|---|
| POST `/api/auth/login`, `/api/auth/otp/verify`, `/api/auth/google` | Same existing bodies, `X-Tabibi-Client: web`, persistent cookie + `data.user` and `data.session` (Google retains `isNew`) |
| GET `/api/auth/me` | Cookie, read-only; `data.user` + `data.session` |
| POST `/api/auth/refresh` | Cookie, `X-Tabibi-Client: web`, `X-Tabibi-Session-Activity: 1`, `X-Tabibi-Session-ID: <current id>`, no refresh-token body; `data.session` and new cookie only near credential expiry |
| POST `/api/auth/logout` | Cookie, web header, expected session ID if known; revoke + clear cookie; existing response |
| Protected API | Cookie/bearer and existing role checks; 401 `SESSION_EXPIRED` on invalid/expired/revoked session, 409 `SESSION_CHANGED` for stale expected ID, 403 for role/origin denial |

Session metadata: `id`, `idleExpiresAt`, `credentialExpiresAt`, `serverNow` (ISO dates) and `idleTimeoutMs`. ID is a non-secret row identifier, not an authentication credential. Browser response cache is no-store. Legacy raw refresh mode remains `POST {refreshToken}` with legacy JSON tokens; passive raw rotations do not extend idle. Explicit direct-client activity may send the activity header. No new API route was invented.

## 8. Multi-tab synchronization

Web Locks serializes cookie-writing auth calls and activity renewal on supporting browsers; wait is bounded. Without Web Locks, browser activity updates still cannot double-rotate the raw token or create a second session; DB operations are conditional and atomic. Late responses from a superseded browser session cannot authorize access because its row is revoked. Rare cookie-response ordering without Web Locks may still require a fresh sign-in; actual browser verification is outstanding. `localStorage` stores only a session-change signal type and random nonce (no token, user or session ID). Other tabs revalidate on storage events, even when hidden if JS is running. Logout/expiry triggers shared backend denial and cache reset. Storage-disabled/suspended tabs fall back to status/visibility checks and server enforcement. Different identities in another tab cause a full reload, not reused private state.

## 9. Mobile/browser persistence

Cookie maxAge persists across ordinary browser close/reopen; a read-only session restoration never slides idle. Private browsing/browser clear-on-close may discard persistent cookies; no unsupported persistence claim. Hidden/suspended tabs drop queued interactions; visibility/pageshow/focus/online events recheck backend deadlines. Monotonic clock plus wall elapsed are used only to schedule server verification, not to authorize or extend. On resume if the known deadline elapsed, the UI blocks pending verification; a failed confirmation also blocks the known session. Uses baseline AbortController with a bounded request instead of relying on newer AbortSignal.any/timeout. Native Web Locks is optional. Device-clock changes, mobile BFCache, backgrounding and device sleep require real browser validation; simulated clock tests passed only.

## 10. Security verification

Source/isolated tests confirm signed purpose separation, exact deadline filter, no legacy token bypass, atomic compare-and-swap, role separation, explicit same-origin browser renewal/logout guards, stale ID checks, no web token JSON/storage exposure, and copied credential revocation on logout. Browser session auth with Origin or unsafe Fetch Metadata also checks same-origin; server-forwarded cookie requests without browser Origin remain supported. Browser origin uses trustworthy Fetch Metadata or configured public URL fallback for older browsers. Existing broad API CORS policy for non-session routes and pre-issued storage signed URLs are outside scope; presigned URLs have their own existing short validity. No claim that all app security was audited. Actual Express/jsonwebtoken/Mongoose/browser behavior and concurrency on real MongoDB are BLOCKED. A persistent cookie remains a sensitive credential; HTTPS, secret protection, server clock synchronization and all Client API instances using the updated middleware are deployment prerequisites.

## 11. Automated results (actual execution)

| Suite | Result | Evidence |
|---|---|---|
| API session policy/service/middleware/controller | 14/14 PASSED, isolated | `evidence/backend-session-tests.log` |
| Web session coordinator/clock/signals | 16/16 PASSED, isolated | `evidence/frontend-session-tests.log` |
| Feature 00 infrastructure | 21/21 PASSED | `evidence/web-infrastructure.log` |
| Localization | 6/6 PASSED + static scanner | `evidence/web-localization.log` |
| Theme initialization | 9/9 PASSED | `evidence/web-theme.log` |
| Photo URL | 4/4 PASSED | `evidence/web-photo.log` |
| **Total executed passing tests** | **70** (30 new, 40 existing) | No real application acceptance implied |
| Actual TanStack Query runtime | BLOCKED | `evidence/web-query-runtime.log` |
| JS/JSX/MJS/CJS source syntax parse | 487 files; 0 syntax diagnostics | `evidence/syntax-check.log` |

Backend session suite executes actual project service/controller/middleware source with in-memory Mongo model and an explicitly labeled HS256 test double because installed `jsonwebtoken` was unavailable. It uses accelerated mock Date. It is not a cryptographic-library certification or actual DB transaction test. Web coordinator suite uses injected simulated clocks, server deadlines, timers and signals, not a rendered React tree. The tests cover 30-minute expiry, active >30 minutes, read-only polling, reopen, hidden-tab revocation, failed renewal, identity switch, localized redirects and token-free storage. A two-tab test initially failed because its clock jumped without advancing the harness timers; the harness was corrected to execute scheduled reads before the interaction. Final run passed. Existing tests were rerun after implementation; the previous Module-type warning is not suppressed.

## 12. Actual integration and regression results

| Required scenario | Isolated test | Actual application |
|---|---|---|
| Both roles active beyond 30 minutes | PASSED (accelerated policy simulation) | BLOCKED |
| Idle exactly 30 minutes | PASSED (mock server clock) | BLOCKED |
| Hard refresh / persistent reopen | PASSED (restoration logic simulation) | BLOCKED |
| Multiple tabs idle and logout | PASSED (shared simulated state, hidden signal) | BLOCKED |
| Suspended mobile tab / device clock change | PASSED (simulation) | BLOCKED |
| Protected request after expiry | PASSED (actual middleware with doubles) | BLOCKED |
| Refresh after expiry and concurrent rotations | PASSED (actual service with doubles) | BLOCKED |
| Failed refresh / no infinite loop | PASSED (coordinator simulation) | BLOCKED |
| Login, OTP, Google session issuance | Source tracing; cookie issuance helper passed isolated tests | BLOCKED |
| Registration, OTP email delivery, forgot/reset, real login/logout, role redirects and persisted account sessions | Source paths preserved; no actual account test | BLOCKED / NOT TESTED |
| Arabic/English session messages | Static parity passed | BLOCKED |
| Real browser console, screenshots, mobile/desktop | No application rendered | BLOCKED |
| Actual Mongo persistence/atomicity, real JWT verification | In-memory simulation only | BLOCKED |

No dedicated development accounts or verified non-production DB were supplied. Backend startup connects and seeds professions; it was not run using unverified supplied database credentials. No production operations, live account mutations, DB changes or screenshots were fabricated. `SESSION_RUNTIME_CHECKLIST.md` describes the real acceptance steps.

## 13. Files modified and added

22 existing files modified (11 web, 11 API), 8 files added (5 web, 3 API), zero application files removed, before delivery documentation. Exact baseline comparisons and hashes in `evidence/web-file-inventory.json` and `evidence/api-file-inventory.json`. Lockfiles byte-identical; only test script additions to package manifests. Environment source copy unchanged; `.env` excluded from delivery. No Git commit or push.

| API path | Purpose |
|---|---|
| `.env.example`, `src/app.js` | Idle config reference and startup validation |
| `src/models/RefreshToken.js` | Add idle deadline to existing row |
| `src/utils/sessionPolicy.js` (new) | Single authoritative policy, deadline filter, metadata |
| `src/services/token.service.js` | Issue bound credentials, atomic renew/rotate/revoke |
| `src/utils/sessionCookie.js` | Persistent maxAge bounded by ticket expiry, cookie vs bearer extraction |
| `src/utils/browserSession.js` (new) | Browser-origin validation, safe cookie issuance, preserve legacy contract |
| `src/middleware/auth.middleware.js` | Signed purpose, live-row check, expected identity, original role guard |
| `src/services/auth.service.js` | Replace separate login token generation with one anchored session |
| `src/controllers/auth.controller.js` | Session-aware existing login/refresh/logout/me |
| `src/controllers/otp.controller.js`, `src/controllers/googleAuth.controller.js` | Session issuance only, existing workflows preserved |
| `package.json`, `tests/session-policy.test.cjs` (new test) | Runnable isolated API test suite |

| Web path | Purpose |
|---|---|
| `src/lib/auth/session-clock.mjs` (new) | Server-derived deadlines, trusted event filtering, safe login URL |
| `src/lib/auth/session-coordinator.mjs` (new) | Single-flight lifecycle, suspension and failure handling |
| `src/lib/auth/session-events.mjs` (new) | Token-free cross-tab signals, expected ID, Web Locks |
| `src/lib/auth/SessionLifecycle.jsx` (new) | Root lifecycle, localized status, server verification, cache invalidation |
| `src/providers/AppProviders.jsx` | Mount shared lifecycle once |
| `src/features/auth/services/auth-api.js` | Existing web auth mode header |
| `src/features/auth/hooks/useAuthMutations.js` | Logout requires server success; localized failure |
| `src/lib/api/client.js`, `src/lib/api/upload.js` | Session error signal and expected ID; no mutation replay |
| `src/lib/api/session.mjs` | Distinguish confirmed expiration in SSR |
| `src/app/[locale]/(patient)/patient/layout.js`, `src/app/[locale]/(provider)/provider/layout.js` | Expired reason and existing localized role login |
| `src/messages/ar/common.json`, `src/messages/en/common.json` | Session feedback translations |
| `package.json`, `tests/session-coordinator.test.mjs` (new test) | Runnable coordinator test suite |

## 14. Remaining blockers and acceptance decision

| Actual command | Result | Classification |
|---|---|---|
| `npm ci --offline --ignore-scripts --no-audit --no-fund` (both) | `ENOTCACHED` for missing registry tarballs | BLOCKED — dependency cache |
| Bounded online `npm ci --ignore-scripts --no-audit --no-fund --fetch-retries=0 --fetch-timeout=5000` (both) | API timeout exit 124; web outer attempt timed out, remaining process stopped | BLOCKED — dependency installation |
| `npm run test:query-runtime` | ERR_MODULE_NOT_FOUND (`@tanstack/react-query`) | BLOCKED |
| `npm run lint` | `eslint: not found` | BLOCKED |
| `tsc --noEmit -p jsconfig.json` | Exit 0, baseline config does not enable checkJs | PASSED only configured command, not meaningful full JS type check |
| `tsc --noEmit --allowJs --checkJs --jsx preserve -p jsconfig.json` | TS2688 missing type definitions incl. estree/json-schema | BLOCKED |
| `npm run build`; `npm run dev` | `next: not found` | BLOCKED |
| `node -e 'require("./src/app")'` (API load only) | Cannot find module `express` | BLOCKED |
| `curl --max-time 5 http://localhost:5000/` / frontend proxy | Connection refused exit 7 | BLOCKED |
| Python Playwright Chromium -> `http://localhost:3000/auth/login` | `net::ERR_BLOCKED_BY_ADMINISTRATOR` | BLOCKED |

Unblock by installing lockfile dependencies in the actual development environment, configuring a dedicated non-production API/database and both roles' test accounts, deploying web and API together, configuring browser origin and matching cookie name, then running the actual acceptance checklist. Important design tradeoffs: one-time login for pre-change sessions; extra DB read per authorization; five-second activity coalescing; deliberate persistence of a dead cookie until cleanup; rolling credential window distinct from idle; Web Locks fallback needs real multi-browser concurrency testing. No Admin, wallet, financial, registration UI, profile/identity, landing-page, catalog or booking feature implementation was started.

**Acceptance:** source implementation and isolated checks PASSED; production build, live application, both real account workflows, browser console, and actual database security/concurrency remain BLOCKED. Do not mark complete or deploy to production until verified. Stop here for review.
