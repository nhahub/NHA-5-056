# Tabibi Go — Feature 00: Technical Foundation & API Infrastructure

**Decision: source implementation delivered; acceptance remains BLOCKED.** No Feature 01 or business feature implementation has started. This report distinguishes executed isolated tests, static verification, and actual application checks. The patch applies to `tabibi-go-web-localization-fixed.zip`, not directly to `web.zip`.

## 1. Actual project architecture

The supplied Client Frontend is a Next.js App Router JavaScript application, with the document-level locale layout in `src/app/[locale]/layout.js`, Arabic (default, no prefix) and English (`/en`), and `(public)`, `(auth)`, `(patient)/patient`, `(provider)/provider` route groups. Root `AppProviders.jsx` supplies one TanStack Query client, the existing custom theme provider, Radix direction and Sonner. Patient and Provider layouts check `getServerSession` and role before mounting their existing shells. `src/proxy.js` is a cookie-presence UX guard and locale middleware, not the authorization authority. The existing Client API is Express 5 / Mongoose 9, with MongoDB and Cloudflare R2, and separate route/controller/service/model layers. No Admin frontend or Admin API source was supplied.

Frontend package-lock versions: Next 16.4.6, React and React DOM 19.3.0, TanStack React Query 5.108.4, next-intl 4.16.2, next-themes 0.4.6 (the preceding fix uses its own provider), ESLint 9.39.5 and TypeScript 6.0.3. Runtime tools available: Node 22.16.0 and npm 10.9.2. These are locked versions, not evidence of a successful installation. No dependency versions changed.

## 2. Frontend and Client API source identification

Input: original `web.zip` (451 files), prior localization-fixed archive (470 files), original `api.zip` (155 files). The audited fixed archive was selected as the implementation base to retain previous changes. Prior delta: 40 modified, 20 added, one removed (.env excluded). The source hashes and exact backend equality check are recorded in `documentation/feature00/SOURCE_INTEGRITY.md`. Both archives lack `.git`; branch, HEAD and uncommitted working-tree status are **BLOCKED**. No Git commit/push was made. Work was isolated in extracted copies. Original environment configuration remains untouched; only the example changed. The delivered archive deliberately omits secrets and node_modules.

## 3. Backend connection architecture

Browser calls `/api/v1/<endpoint>` → Next rewrite → `<CLIENT_API_URL>/<endpoint>` (the configured URL includes `/api`); e.g. `/api/v1/catalog/categories` → Client `/api/catalog/categories`. `/uploads/*` maps to the same upstream origin's legacy `/uploads/*`. Server requests resolve the same upstream, but use absolute URLs directly, avoiding browser-only relative fetch calls. Authenticated server calls forward only the configured session cookie and disable cache; public server requests may supply Next revalidation tags. `src/lib/api/config.mjs` is the common configuration source for Next, proxy and server transport.

Mount evidence: `api/src/app.js`, `documentation/feature00/MOUNTED_CLIENT_ROUTES.md`. `providerWorkspace.routes.js` is mounted before the older `/api/provider` router. `/api/services` and `/api/service-requests` are mounted `legacyGone.routes.js` routers returning 410, not active V2 workflows. The source files `service.routes.js` and `serviceRequest.routes.js` do not override these mounts. `/api/provider/services/available`, `/approved`, `/service-applications`, `/practical-exams` remain active; missing business integration is explicitly deferred. All backend route, controller, service, validation and model files are unmodified. No Admin requests are made.

## 4. Shared API client implementation

Original defects: `src/lib/api/client.js` always serialized a body as JSON, ignored successful text, could lose stream errors, accepted only ad hoc query strings, and offered a relative browser base only. Separate server fetches had inconsistent environment fallback; `sitemap.js` and service detail metadata invoked browser-relative fetch from the server, then silently fell back. Upload implementations decoded errors differently.

`src/lib/api/client.js` keeps `apiRequest(path, options)` and `ApiError` as the existing public interfaces. A shared `requestApi(base, path, options)` transport implements method, headers (`Headers`), query serialization, JSON and FormData, credentials, signal, default no-store, and public Next revalidation. `buildApiUrl` accepts endpoint-relative paths only, preserving embedded query strings; supplied query values override matching parameters, omit null/undefined, retain false/zero and support repeated array values. Absolute and traversal paths are rejected. `decodeApiResponse` returns the actual JSON envelope/array/scalar, text (not HTML masquerading as API success), or null for empty successful responses. It does not unwrap all endpoints or treat every response as `{data}`. Non-2xx errors keep HTTP status, code, retry-after (seconds/date/body), and raw backend details; 5xx messages exposed to UI are generic. Fetch network failure is status 0 / NETWORK_ERROR, while abort/timeout remain distinguishable. Fetch redirects are rejected rather than interpreting a login/HTML redirect as successful JSON; binary downloads and public R2 photo redirects are handled by their pre-existing URL/navigation paths, not this JSON/text client. A redirected fetch is reported as a transport error (browser fetch does not expose the redirect status in this mode).

`src/lib/api/server.js` is server-only and uses `server-options.mjs` for explicit cookie and cache behavior. `provider-server.js` uses it for public provider data; genuine provider detail 404 retains null, server transport errors propagate. `src/app/[locale]/(public)/services/[id]/page.js` metadata now uses server transport; its existing best-effort SEO fallback is retained. `src/app/sitemap.js` uses server transport and the actual catalog pagination contract (`httpError.js: pageOf` caps limit at 50; `publicCatalog.controller.js` sends top-level total/page/limit and `data.services`). It validates the paging response and loads each page rather than silently returning zero or at most 50 services. It deliberately propagates transport errors; a production build that prerenders the sitemap may require a reachable development/staging backend. No service discovery UI was rewritten.

Executed: native Node tests with fetch/XHR doubles and a real isolated loopback HTTP server. The latter proves native HTTP transport only, NOT the Tabibi API/Next rewrite. Next server module runtime and actual browser fetch remain BLOCKED.

## 5. Authentication integration contract

| Backend operation | Actual contract (mounted in `auth.routes.js`) | Feature 00 handling |
|---|---|---|
| POST `/api/auth/register` | Validated account fields; 201 `data.user`, no session cookie until verified | Existing screen unchanged |
| POST `/api/auth/login` | `{identifier,password}` (legacy phone/email accepted); `data.user`, `data.tokens.accessToken`, `data.tokens.refreshToken`; sets access cookie | Existing first-party proxy; no token storage introduced |
| POST `/api/auth/google` | Google `idToken` + optional role; successful login/signup sets access cookie | Unchanged |
| POST `/api/auth/otp/verify` (alias `/verify-email`) | `{email,code}`; sets access cookie, returns user/tokens | Unchanged |
| GET `/api/auth/me` | `authenticate`; 200 `data.user`, 401 missing/expired/invalid, 403 inactive/unverified | Explicit named cookie, no-store; distinguishes unavailable API from guest in protected server layouts |
| POST `/api/auth/refresh` or `/refresh-token` | Body `{refreshToken}`; returns `data.accessToken`, `data.refreshToken`, `data.user`; rotates stored refresh hash | NOT automated: controller does not set a new access cookie; no secure browser refresh-cookie contract exists in supplied backend |
| POST `/api/auth/logout` | Optional body `{refreshToken}` revokes supplied refresh; clears access cookie | Existing request/redirect contract; cache reset strengthened |
| Password reset / OTP request | Actual validated routes remain present | Deferred Feature 01 |

`api/src/utils/sessionCookie.js`: cookie name defaults to `jwt`, HttpOnly, SameSite=Lax, path `/`, Secure in production, access expiry follows configured JWT lifetime (source default 15m). `getSessionTokenFromRequest` accepts bearer header first, otherwise cookie. `auth.middleware.js` verifies JWT, looks up `User`, checks active and verified email, attaches trusted user/role. `token.service.js` generates opaque refresh tokens and stores their hashes in `RefreshToken`; rotation/revocation stays server-side. These are source facts, not a live authentication test. Refresh returns tokens in the body but does not set a replacement cookie, while existing browser adapters discard tokens. Automatic secure refresh cannot be claimed without an authorized backend/session decision in Feature 01. Do not put refresh or access tokens into localStorage.

`auth-server.js` now delegates to `checkSession` (`session.mjs`), sends only named access cookie, returns guest for missing cookie/401/403, unavailable for malformed response, timeout, network, 429 or 5xx. Only network/502/503/504/timeout gets one bounded read retry. `auth-api.js:getMe` accepts Query abort signal and rejects malformed successful user payload instead of assuming a guest. `useMe` is stale immediately and rechecks on focus. `useFinishAuth` cancels/clears old cache before fetching `/auth/me` with no retry. Proxy reads the same cookie name resolver. Existing account routing, registration, OTP, password and Google screens unchanged. `getServerUser` still exposes user/null for optional public callers; public landing/auth screens can still collapse unavailable to guest. Existing logout redirects on settled even on failure, and unused `useRequireAuth` conflates error and guest; these are Feature 01 debts, not claimed fixed. No auto refresh, write retry, new login flow or auth backend change.

## 6. Query management implementation

`AppProviders.jsx` retains exactly one mounted root QueryClientProvider. `src/lib/query/client.js` creates the existing QueryClient with centralized `policy.mjs`: staleTime 30s, no default refetch on focus, no mutation retries, max one query retry for NETWORK_ERROR/502/503/504, no retry for cancellation, 4xx/429, malformed or other statuses. Existing feature-specific overrides (e.g. `retry:1` in patient-profile and unread messages hooks) remain; they are not silently rewritten. `useMe` is the explicit security-sensitive exception to focus behavior. Existing key factories remain (`patientKeys`, `providerKeys`, `patientProfileQueryKeys`), not a second state store.

`SessionQueryBoundary.jsx` mounts workspace children only after `resetSessionCache` cancels queries and clears the shared cache when the server-verified role/user scope differs. Private layouts pass role + user ID and key by user ID; a localized existing `common.loading` label is rendered until the scope is established. Login completion and logout cancel then clear the entire cache (queries and mutations). The initial private workspace waits until client hydration to establish its scope; browser behavior, SSR loading and transitions must be checked in a real Next runtime. Public query data may be discarded on identity changes; correctness takes precedence over keeping cache. An already-mounted tab whose cookie changes outside the app is not fully isolated until session revalidation/navigation; old in-flight mutations cannot be undone client-side. Do not infer full cross-tab session isolation from the unit test.

Conventions for later features:
- Use a single feature root key, with explicit list filters/page/limit and detail ID; stable serializable keys, no tokens/secrets in keys. Existing factory names kept.
- Query functions receive `{signal}` and pass through to API methods; distinguish query `isPending`, `isFetching`, `isError`, real successful empty data; do not catch network errors into empty arrays.
- Mutation functions never automatically retry. Invalidate precise detail/list root keys on successful/settled state changes according to actual business contract, not all unrelated queries; pending actions must not be duplicated. Do not cancel a mutation assuming server rollback.
- Use server-verified identity scope, not a user-controlled role parameter. Keep private results out of persistent browser cache. API remains final authorization authority.
- Feature-specific pagination fields and response adapters remain in feature code; infrastructure only serializes query values. Use the backend page limit, not a guessed limit.

Executed: retry policy and reset protocol tests with a test double. Added `tests/feature00-query-runtime.test.mjs` with two tests using actual TanStack Query (defaults, key stability, independent caches, reset, dedup, invalidation, cancellation, no mutation retry). BLOCKED: import fails because library is not installed. No runtime claims for React provider or cache behavior.

## 7. File upload infrastructure

Existing frontend had separate Patient `documents.js` XHR and Provider `api/upload.js` XHR (already-aborted signal could leave promise unsettled, abort listener not removed after completion). Shared `src/lib/api/upload.js` now builds multipart with field order, repeated fields/arrays for endpoints supporting them, fetch when no progress callback, XHR when progress requested, shared URL and decoder, session credentials, automatic boundary, progress, abort precheck, cancellation and cleanup. Existing Provider import is a compatibility re-export. `documents.js:uploadDocument` keeps existing return shape, supports optional signal, uses actual proxy endpoint `/documents/proxy-upload`, and validates a real response document ID. Frontend document validation checks JPEG/PNG/WebP/PDF and 5 MiB; `memoryUpload.middleware.js` limits one `file`, checks MIME/extension and byte signature. Existing `prepareUpload` image compression and R2/cloud storage logic preserved. Photo route `/profiles/me/photo` uses field `photo` (image-only); existing provider-specific file validation stays. Multipart helper can encode multiple files but no current one-file endpoint is changed to accept multiple. No R2 writes or live uploads tested. Note: previous Patient upload UI expects an optional `storageKey` not present in this controller response; document feature integration deferred. Existing metadata/download/delete wrappers and UI remain.

## 8. Environment configuration

| Name | Usage / requirement |
|---|---|
| `CLIENT_API_URL` | Server upstream; required in production unless legacy public fallback is set. Absolute HTTP(S) origin ending `/api`, no credentials/query/fragment. Dev default localhost:5000/api. Must be Client API, not Admin. |
| `NEXT_PUBLIC_CLIENT_API_URL` | Optional legacy fallback / browser photo host hint; never a secret. Prefer server URL; align hint with upstream if set. |
| `SESSION_COOKIE_NAME` | Must match backend, default jwt. Valid cookie-name token. |
| `NEXT_PUBLIC_SITE_URL` | Canonical public web origin, required in production (legacy accepted). |
| `NEXT_PUBLIC_APP_URL` | Legacy canonical site variable, now accepted if canonical variable absent. |
| `NEXT_PUBLIC_APP_NAME` | Present in original env but not consumed by inspected frontend runtime; existing localized app name unchanged. |
| `NEXT_PUBLIC_GOOGLE_CLIENT_ID` | Optional public OAuth client ID, existing screens. Not a secret. |
| `NEXT_PUBLIC_PHOTO_HOSTS` | Optional comma-separated HTTPS image optimizer hosts. |

`next.config.mjs` validates upstream before returning rewrite rules; `src/lib/site.js` validates site origin; `src/proxy.js` validates cookie name. Browser never requires a private upstream setting; server-only request utility uses private env. Original environment was inspected without printing values; actual original upstream is loopback and URL shape valid, site legacy origin valid, cookie name matches backend defaults (`environment-inspection.txt`). Do not replace `.env` or `.env.local`. Do not copy Client API secrets into frontend variables. Source `package-lock.json` byte-for-byte unchanged. No npm dependency upgrades.

## 9. Files modified and added

See `documentation/feature00/FILE_CHANGES.md` for exact per-file explanations and source delta. Source delta: 20 modified existing files, 10 new implementation/test files, zero removed, plus this report and new evidence documents. No new pages or business workflow. `src/app` modifications are only layout/cache wiring and server URL/pagination infrastructure for existing metadata/sitemap. All original backend files (including environment and models) verified byte-identical. The delivery has no backend copy or secrets, so apply to the existing frontend only.

## 10. Automated test results

| Executed command | Result | Scope |
|---|---|---|
| `npm run test:infrastructure` | **21/21 PASSED** | Config, URL, query serialization, method, credentials, JSON/form, response and error, abort, retry, session classification, multipart/XHR, query reset contract, real isolated HTTP roundtrip |
| `npm run test:localization` | **6/6 PASSED** | 976 literal/conditional keys across 342 source files, 101 dynamic call sites; no new missing literal key; existing validation suite |
| `npm run test:theme` | **9/9 PASSED** | Existing simulated theme bootstrap, not React or browser |
| `node --test tests/photo-url.test.mjs` | **4/4 PASSED** | Existing photo URL regression including configured upstream |
| `npm run test:query-runtime` | **BLOCKED** | `ERR_MODULE_NOT_FOUND` for `@tanstack/react-query`; neither actual-library subtest executed |
| Global TypeScript parser and local import check | **PASSED** | 355 JS/JSX/MJS/CJS files, zero parse errors; 1,419 local import references, zero missing file targets; not type checking or lint |

40 executed dependency-free/regression tests passed; real QueryClient tests blocked. The tests use synthetic data only for isolated units and loopback transport. Actual API integration, auth, R2, DB persistence and browser UI remain unverified. Logs under `documentation/feature00/`. Node prints the existing package-type warning (`MODULE_TYPELESS_PACKAGE_JSON`) for JS ES modules; left visible rather than changing package module type or suppressing warning.

## 11. Real backend connectivity results

Executed read-only `curl --noproxy '*' --connect-timeout 2 --max-time 4 -sS -o /dev/null -w '%{http_code}'` against `http://127.0.0.1:5000/`, `/api/catalog/categories`, and `http://127.0.0.1:3000/api/v1/catalog/categories`. All returned HTTP 000, curl exit 7 / `Could not connect to server`. Both services unavailable here. **BLOCKED**, not a verified connection failure in application code. Client API startup not attempted using the supplied `.env`: `app.js:startServer` connects to MongoDB and seeds initial professions, and the supplied DB's non-production status is not proven. No real API response fabricated, no database access or writes attempted. The isolated HTTP test ran against a test server bound to 127.0.0.1, not the Client API. Next rewrite rules inspected statically only. To unblock: run the existing API with a dedicated development database and verify `/`, `/api/catalog/categories`, then Next `/api/v1/catalog/categories` with same data; test a dedicated cookie session and uploads.

## 12. Lint and type check results

`npm run lint` exited 127 (`sh: 1: eslint: not found`). `tsc --noEmit --allowJs --checkJs --skipLibCheck -p jsconfig.json` using globally available TypeScript exited 2 (`TS2688: Cannot find type definition file for 'estree'`, `'json-schema'`, `'json5'`). Neither is an application lint/type pass or verified app defect. The project has `jsconfig.json`, no package typecheck script. Source syntax/import checks passed but cannot substitute for installed dependency checks. Re-run using the locked dependency environment and a deliberate JS type-check baseline.

## 13. Production build results

`npm run build` and `npm run dev`: both exit 127, `next: not found`. Actual build **BLOCKED**; dev server **BLOCKED**. No production runtime or hydration validation. Browser smoke attempt with default Chromium failed `Executable doesn't exist at .../chromium_headless_shell-1200/...`. Retried with system Chromium (`CHROMIUM_EXECUTABLE=/usr/bin/chromium` and `TABIBI_BASE_URL=http://127.0.0.1:3000`): initial public probe `Page.goto: net::ERR_BLOCKED_BY_ADMINISTRATOR`, exit 2. Existing script stopped before private route checks; no screenshots generated. No claim that prior localization/theme runtime issues are gone. Build will also need valid configuration and reachable read-only non-production API for static sitemap generation.

## 14. Confirmed defects and decisions

| Finding | Source evidence | Disposition |
|---|---|---|
| Browser-relative server fetch, divergent upstream defaults | original `sitemap.js`, service detail metadata, `provider-server.js`, `auth-server.js`, `next.config.mjs` | Source corrected, shared URL tests pass; Next runtime blocked |
| JSON-only transport, multipart boundary, inconsistent errors | original `client.js`, `documents.js`, provider `upload.js` | Shared transport/decoder and upload implemented; isolated tests pass |
| Provider abort listener leak/pre-aborted XHR | original provider `upload.js` | Source corrected; mock XHR test passes |
| Session API error/guest conflation | original `getServerUser`, `getServerSession`, `auth-api` | Protected session classification corrected; optional public user/null interface remains; browser blocked |
| Cache reused across confirmed identities, all query errors retried | original `AppProviders.jsx`, `useFinishAuth` | Scoped reset and default retry policy; real QueryClient/React test blocked |
| Canonical URL variable mismatch | original `.env` used legacy NEXT_PUBLIC_APP_URL, original `site.js` used NEXT_PUBLIC_SITE_URL only | Alias and validation implemented; test passes |
| Catalog sitemap cap | `api/src/utils/httpError.js:pageOf` max 50, original `limit=10000` | Server paging implemented, live catalog and build blocked |
| Refresh does not set access cookie; refresh in response body | `auth.controller.js:refreshTokenController`, `token.service.js`, `sessionCookie.js` | Documented, no unauthorized backend fix or insecure token storage |
| Provider gaps / retired service methods | `provider-api.js`, `query-keys.js`, `providerWorkspace.routes.js`, `legacyGone.routes.js` | Explicitly unchanged: dedicated Provider features, prior 19 methods and 9 key factories not implemented |
| Five unsupported Provider operations | `providerWorkspace.controller.js:unsupported` (501, WORKFLOW_NOT_IMPLEMENTED) | Backend defect/deferred; no backend edits |

## 15. Environment blockers

- `npm ci --offline --ignore-scripts --no-audit --no-fund`: exit 1, `ENOTCACHED` (zod-validation-error 4.0.2 tarball not cached). The installed dependency graph is not available here.
- `timeout 18s npm ci --fetch-retries=0 --fetch-timeout=10000 --no-audit --no-fund`: exit 124 (process exceeded timeout, no terminal error text emitted). Online installation did not complete; exact registry/network cause of this timed-out attempt is not established. Do not claim dependency incompatibility from it. A registry-accessible environment with the supplied lockfile is necessary.
- Lint/build/dev and real QueryClient tests blocked by incomplete install; type check blocked by missing type libraries. See actual logs.
- Client API/Next loopback health refused, no approved test database/session accounts, browser access blocked by administrator. Run with approved non-production endpoints and dedicated test accounts. No production mutation allowed.
- No `.git` metadata or separate Admin application in supplied inputs. Branch/commit verification unavailable. Patch is against the hashed prior archive, not an asserted remote branch.

## 16. Remaining technical debt

Do not interpret this foundation task as a complete frontend. Existing V2 service hooks still call retired V3 workflows; missing Provider API methods and query-key factories are intentionally unchanged. Existing feature adapters can catch errors/404 into empty results; route-specific contracts, loading/error/empty/success UI, request invalidation and cancellation must be verified as each feature is implemented. No claim of complete query retry coverage while feature overrides exist. The actual Client API refresh contract lacks a cookie refresh mechanism and logout does not revoke refresh tokens unless supplied; account lifecycle and cross-tab identity change/session cache invalidation require Feature 01 review. Auth screens and optional public `getServerUser` still need outage/guest differentiation and return-to preservation tests. Session scope loader, SSR/hydration, real cache cancellation, query retry timing, multipart browser behavior and real proxy/network headers are unverified. Public API transport failures now surface rather than create an incomplete sitemap silently; test build deployment behavior. Next/React dependency compatibility and existing theme warning remain unverified. No performance improvement measured, and no wallet, commission, booking or database changes made.

## 17. Feature 01 readiness assessment

**Source implementation: DELIVERED. Runtime foundation acceptance: BLOCKED. Feature 01: NOT STARTED / do not authorize automatically.**

Definition of done: architecture understood at source level, shared transport/config/error/JSON/multipart/session/query infrastructure implemented and 21 focused tests passed. Existing regression tests passed. Source integrity confirmed. Actual backend connectivity, Next production build, real query runtime/cache isolation, browser rendering and live cookie/upload behavior not passed. Existing functionality preservation cannot be certified in a non-running application.

Recommended acceptance commands (from the patched frontend; retain existing local env, use dedicated non-production API):

```bash
npm ci
npm run test:infrastructure
npm run test:query-runtime
npm run test:localization
npm run test:theme
node --test tests/photo-url.test.mjs
npm run lint
npm run build
npm run dev
```

Verify read-only Client API health and same-origin proxy, then with a dedicated dev account validate cookie set/read, role protection, cache reset on account switch, 401/403/429/5xx, multipart progress/abort and actual response shapes; run existing browser smoke in both locales. Do not proceed with Feature 01 until review/explicit authorization. No GitHub push or backend/database change was performed.
