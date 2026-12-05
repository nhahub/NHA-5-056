# Tabibi Go — Phase 1 independent implementation audit

**Decision: do not approve full frontend or runtime acceptance.**  
**Scope:** audit only; original `web.zip`, original `api.zip`, delivered `tabibi-go-web-localization-fixed.zip`, `tabibi-go-localization.patch`, delivered reports and tests. The supplied implementation is called Client V2, but the API actually contains v3 routes and retired v2 workflows. No source was edited, no patch applied, no account used, no database accessed, no Git commit or push made in this phase. Archives were extracted into disposable audit directories; dependency attempts affected only those copies. All findings below concern these snapshots, not an unidentified remote branch.

## 1. Executive summary

**The previous delivery was an existing frontend with localization and theme changes, not a complete frontend built for the entire backend.** No new end-to-end booking architecture or complete provider API integration was delivered. The original objective was comprehensive backend-driven development; the delivered work was a narrower stabilization attempt. The previous 15/15 automated test claim is reproducible, with the caveat that those tests are translation/initializer tests, not browser or integration tests. 

Most important newly confirmed static finding: provider application hooks call methods and query-key factories which do not exist. The provider services page still calls a retired endpoint that returns HTTP 410. Direct requests and offer withdrawal also have server-side implementation gaps. These are substantial blockers independent of translations or theme.

### Coverage counts

The companion `BACKEND_FRONTEND_COVERAGE.csv` contains **171 registration/infrastructure rows**, derived from the mounted routers in `api/src/app.js`, including 2 wildcard retired mounts, 1 static-file mount and 1 health route. It also includes shadowed duplicate registrations as separate rows (marked not applicable). It is an endpoint-level source audit, not a count of unique business features. The five categories below are mutually exclusive within this matrix.

| Classification | Rows | % of 171 |
|---|---:|---:|
| Fully integrated (complete acceptance established) | 0 | 0.00% |
| Partially integrated (connected source path; incomplete or runtime unverified) | 62 | 36.26% |
| Not integrated (no usable exact-endpoint frontend chain identified, including absent backend implementations) | 57 | 33.33% |
| Backend-only by design (internal service/operational) | 20 | 11.70% |
| Not applicable (retired, duplicate, alias or alternate technical route) | 32 | 18.71% |
| Total | 171 | 100.00% |

Restricting the denominator to the 119 candidate interactive endpoint rows (62 + 57), source connection is 62/119 = **52.10%** and no usable exact-endpoint connection was established for 57/119 = **47.90%**. These are calculated counts from the companion matrix, not estimates of business-feature completion. Some unused endpoints duplicate another usable route, and five of the candidate rows return 501. They must not be misrepresented as 57 independent missing features. Full integration is deliberately not awarded without workflow evidence: 0 verified full does **not** mean nothing works. Admin routes and deprecated routes are not treated as missing client features. Classification is conservative and requires further contract/runtime review for rows with alternate paths; individual handler names and route locations are provided for verification.

## 2. What was actually implemented

Direct original/delivered byte comparison: **40 modified files, 20 added, 1 removed** (`.env`, excluded from the archive for security). The primary changes are message JSON additions, provider boundaries, booking labels, a local theme provider/bootstrap, system-theme controls, route constants, and audit/testing infrastructure. Existing provider-api.js, provider-endpoints.js, query-keys.js, auth-server.js, booking-api.js, request API services, backend services/models and route registrations are not part of this patch. `FILE_INVENTORY.md` enumerates every file; `CODE_LEVEL_CHANGES.md` shows each actual source diff. `TRANSLATION_INVENTORY.csv` shows every leaf key, both language values, and whether it existed originally. No new page files were added. No complete backend integration was implemented by the previous change set.

## 3. Original problems and root causes

| Issue | Verified original cause | Corrected source | Runtime |
|---|---|---|---|
| patient.catalog.delivery.home | Both locales had home_visit, not home. Original `provider/lib/catalog.js` returned home. | Both patient bundles have home. | BLOCKED |
| patient.profile.body | Missing in both locales; `site/components/PatientHome.jsx:76,87` calls it. | Both locales now have text. | BLOCKED |
| patient.profile.actions.backToProfile | Both lacked this key under profile; equivalent already lived under verification.actions. | Added equivalent profile key, localized navigation/direction. | BLOCKED |
| patient.nav | Namespace and skip key already existed in both languages. Original shell invoked useTranslations before returning nested provider, so only root common bundle was visible to that hook. | Hook moved into PatientShellContent under PatientLocaleProvider. | BLOCKED |
| Provider missing labels | Source uses v3 application/catalog/assessment namespaces absent in original bundles. | Added labels in both languages, removed selected defaultValue fallbacks. | BLOCKED |
| Theme script warning | Original `AppProviders.jsx` uses next-themes 0.4.6 configured with inline initialization. This is a plausible source-level cause; no actual installed package or React browser stack trace was available to prove it. | Local ThemeBootstrap and ThemeProvider replace runtime use. | BLOCKED — warning not reproduced or proven eliminated |

## 4. Files changed and code-level explanations

Paths below are relative to frontend `src/` unless otherwise stated. The full source diff appendix avoids ambiguity about exact changes. All rendering claims remain static unless specified.

| File(s) | Exact substantive change and rationale | Verification |
|---|---|---|
| `messages/{ar,en}/{auth,common,patient,provider}.json` (8 files) | Added missing auth, catalog, profile, provider application/assessment/status and shared booking messages; no prior leaf value changed. Public bundles unchanged. | Independently compared all JSON leaves; tests PASS. |
| `app/[locale]/(patient)/patient/layout.js` | Replaced four hardcoded JSON imports/BUNDLES with getMessages({locale: language}) for routing.locales and pickMessages(common, patient). Centralizes request-config loading. Existing role/session checks unchanged. | Static comparison, picker tests; real next-intl import/render BLOCKED. |
| `i18n/pick-messages.js` | Previously filtered missing namespaces silently; now throws explicit error via Object.hasOwn. No deep merge. | Unit test for valid scopes and missing namespace PASS. |
| `features/patient/components/shell/PatientShell.jsx` | Split PatientShellContent from shell; moved patient.nav hook under provider. | Source boundary verified; React execution BLOCKED. |
| `features/patient/components/shell/PatientLocaleProvider.jsx` | Adds Radix Direction.Provider for active locale; NextIntlClientProvider gets Africa/Cairo timezone; existing history replacement preserved. | Source only. |
| `features/patient-profile/pages/PatientVerificationPage.jsx` | Back action explicitly pushes PATIENT_ROUTES.profile; logical margin and RTL arrow. | Text/key/source PASS; click test BLOCKED. |
| `features/provider/lib/catalog.js`, new `features/provider/lib/delivery-type.mjs` | Extract existing deliveryTypeKey and re-export from original path. Same clinic/online aliases and default home behavior. | Unit tests PASS. |
| `features/service-catalog/components/ServiceProvidersView.jsx` | Replace bilingual inline direct-unavailable message with tf('directUnavailable'). Existing unavailable direct workflow remains. | Static only. |
| `features/providers/components/ProviderCard.jsx` | Replace hardcoded provider/profession/verified labels with patient.serviceDetail messages. | Static key presence PASS, boundary risk on unlocalized providers search remains. |
| `features/service-requests/components/PatientRequestsView.jsx` | Localized status, pagination, booking link and cancellation sheet; removed raw status defaultValue. | Static + finite status tests PASS; API operations untested. |
| `features/booking/components/BookingParts.jsx` | useBookingText now useTranslations('common.booking'); status dictionary moved to common.booking.status; shared retry/pager labels moved. | Static scanner and status tests PASS; dynamic unknown states remain a risk. |
| `features/booking/components/{BookingChat,BookingNotifications,PatientBookingDetail,PatientBookings,PatientOffers,ProviderMarketplace}.jsx` (6 files) | Converted inline English/Arabic text arguments to shared message keys. Existing requests, mutations, chat polling, date formatting and user actions substantially unchanged. | Static key tests PASS; none executed in React. |
| `features/provider/components/applications/{ApplicationCard,ApplicationDetailView,AssessmentsExamsView,PracticalExamPanel}.jsx` | Removed raw defaultValue status/document fallbacks; localized online-session label. | Model enum and selected label checks PASS; application hooks still broken. |
| `features/provider/components/profile/ProfilePhotoCard.jsx`, `features/provider/components/setup/forms/PhotoPicker.jsx` | Move photo title/help/save/success and cancel selection text into provider messages. | Static PASS; upload untested. |
| `features/provider/constants/routes.js` | Added applications and assessments route constants, avoiding undefined hrefs. Existing route files already present. | Source PASS. |
| `app/[locale]/layout.js`, `providers/AppProviders.jsx` | Mount ThemeBootstrap in locale root; replace NextThemesProvider with local ThemeProvider. Preserve query/direction/toast wrappers. | Source PASS; actual framework rendering BLOCKED. |
| `providers/theme/ThemeBootstrap.jsx` (new) | `useServerInsertedHTML` callback emits script; component itself returns null; ref prevents repeat insertion within instance. | No React/Next execution. |
| `providers/theme/theme-runtime.mjs` (new) | Shared self-contained initializer reads tabibi-theme storage, matches OS theme, applies data-theme and returns state. Script source generated via function.toString(). | 9 VM tests PASS. |
| `providers/theme/ThemeProvider.jsx` (new) | React context, hydration-neutral state, preference ref, mount effect, OS/storage event listeners and cleanup, setTheme writes storage, temporary transition suppression. | Initializer only tested, provider itself not executed. |
| `components/layout/ThemeToggle.jsx`, `features/auth/components/GoogleButton.jsx` | Switch useTheme import to new local provider. | Static only. |
| `features/patient/hooks/useSmoothSwitch.js`, `features/patient/components/shell/PatientAccountMenu.jsx` | Switch theme import, stop manual colorScheme write, add system selection and view transition. | Static only. |
| `features/provider/components/shell/AccountMenu.jsx` | Local theme hook; add system menu action and Monitor icon. | Static only. |
| `package.json`, `package-lock.json` | Add localization/theme scripts and make TypeScript direct dev dependency at existing lock resolution 6.0.3. Next/React/next-themes versions not upgraded. | Lockfile review PASS; actual installation BLOCKED. |
| `scripts/check-localization.cjs`, `tests/localization.test.mjs`, `tests/theme-runtime.test.mjs`, `tests/browser_smoke.py` (new) | AST key scan, finite key/namespace assertions, VM initializer tests, actual-app browser smoke harness. | First three executed successfully with global TS; smoke initial connection BLOCKED. |
| 3 reports, changed-file and new-key manifests, 7 runtime evidence files | Document previous work; not additional application functionality. | Read and compared with rerun results. |

The report appendix enumerates the unchanged original files implicitly by excluding them from the change inventory. Git apply validation is read-only; no new patch applied.

## 5. Localization verification

### Counts from two scans and independent structural comparison

| Measurement | Original | Delivered |
|---|---:|---:|
| Arabic leaf messages | 1,008 | 1,314 |
| English leaf messages | 1,008 | 1,314 |
| Added per locale | — | 306 |
| Changed existing values / removed keys | — | 0 / 0 |
| Arabic-only or English-only leaf keys | 0 / 0 | 0 / 0 |
| Literal/finite conditional translation key occurrences | 957 | 975 |
| Unique literal/finite conditional referenced keys | 814 | 831 |
| Missing literal/conditional occurrences per language (independent scanner) | 229 | 0 |
| Missing distinct literal keys per language (independent scanner) | 206 | 0 |
| Dynamic call sites unresolved by literal scan | 101 | 101 |
| Static leaf keys without a detected literal reference | — | 483 per locale |

The supplied scanner independently reran under Node 22.16.0 and global TypeScript 5.8.3, with 338 .js/.jsx/.ts/.tsx sources and 975 checks. A separately written two-pass AST scanner additionally included .mjs files: 340 files, 189 translator bindings, 975 key occurrences, 831 unique keys, 101 dynamic sites, 3 `has` guards, 0 parse errors, 0 missing literal keys. Its exact code and JSON outputs are included. The supplied scanner’s original diagnostic output is retained separately; its count is not interchangeable with the independent scanner’s occurrence count. Both scans recognize useBookingText as common.booking, which is correct for the delivered implementation but not for the original inline bilingual helper. Consequently, original missing-key counts include false positives for the old helper and must not be interpreted as 206 original runtime translation errors. The three specifically reported missing keys and patient.nav boundary were independently confirmed by direct source inspection. The 483 keys not referenced literally are **not verified unused**: dynamic statuses, configuration, server helpers and future/legacy flows may use them. Do not remove them based on this inventory. No blank/non-string leaf was reported by delivered checker. Complete ICU syntax/interpolation semantics and end-to-end fallback behavior were not validated because next-intl is not installed.

### Reported keys and dynamic domains

| Key | Arabic delivered | English delivered |
|---|---|---|
| patient.catalog.delivery.home | زيارة منزلية | Home visit |
| patient.profile.body | أدر بياناتك الشخصية وتحقق من هويتك. | Manage your personal information and identity verification. |
| patient.profile.actions.backToProfile | رجوع للملف الشخصي | Back to Profile |
| patient.nav.skip (pre-existing) | روح للمحتوى | Skip to content |

`MODEL_STATUS_PARITY.csv` compares real arrays extracted from `api/src/models/{PatientRequest,Offer,Booking,ServiceAccess}.js` against the relevant namespace in each language: all 12 checks have no missing enum value. PracticalExam and Interview declare scheduled/confirmed/completed/cancelled/rescheduled/absent; result pending/passed/failed/absent. These values exist in the practical/assessment labels. This does not establish all dynamically returned `history.status`, document states or error codes. See `INDEPENDENT_TRANSLATION_SCAN.json` for every dynamic site with file and line, and `TRANSLATION_INVENTORY.csv` for all message values. The supplied test uses hardcoded finite lists rather than importing the backend models; model checks were performed separately for the listed arrays. It does not cover all arbitrary values stored in MongoDB.

`api/src/services/catalog.service.js:95` sends `doc.pricing?.deliveryType || "home_visit"`; `models/ServiceCatalog.js` defines pricing.deliveryType as String, not enum. The frontend recognizes home/home_visit, clinic/clinic_visit, online/teleconsultation, and maps every unknown input to home. Therefore all frontend-supported outputs exist in both bundles, but the real universe of backend persisted values cannot be enumerated without database access. Unknown values may be mislabeled as home. This behavior existed before the patch.

### Namespace loading and RTL

`i18n/request.js` loads five JSON namespaces dynamically for the chosen locale. Locale root sends only common; auth segment sends common/auth; patient workspace sends common/patient in both languages; provider sends common/provider; localized public layout sends common/public/patient/provider; localized home sends common/public/patient. `pickMessages` selects whole namespace objects; it does not merge the parent provider. The new PatientShellContent is structurally inside the correct next-intl context. Locale switching sets root lang/dir and history, and now wraps children in Radix Direction; however root AppProviders/Toaster still receives server `dir`, so client-only locale changes may leave outer consumers stale until navigation. Server-generated content and localized route context after history.replaceState are unverified.

A pre-existing route inconsistency is not solved: `src/app/(public)/providers/page.js` is outside `[locale]`, while the real html/body and intl/theme providers are inside `[locale]/layout.js`. The top-level `src/app/layout.js` merely returns children. `ProvidersSearchView` uses translations; ProviderCard now also requires patient.serviceDetail. Source suggests the unlocalized search route lacks necessary providers and/or can be intercepted by next-intl rewriting to a nonexistent localized list page. Build/runtime behavior is BLOCKED, not asserted as observed. `RatingsSection.jsx` still contains literal English error text (Could not load reviews / Try again), and server error messages and hardcoded `EGP` remain in booking forms. This proves localization is not a comprehensive all-visible-text audit despite literal-key parity.

## 6. Theme implementation verification

Declared and locked: Next 16.4.6, React/React DOM 19.3.0, next-themes 0.4.6, next-intl 4.16.2. Installed runtime versions: unavailable, not verified. Original one provider; delivered one local provider. Runtime imports of next-themes were replaced, but its dependency remains in package/lock. CSS `globals.css` still controls color-scheme; `data-theme` is root contract. No newly added console warning suppression. Existing html suppressHydrationWarning was retained.

| Area | Actual evidence | Result |
|---|---|---|
| Initial detection from storage/OS | initializeTheme and themeBootstrap VM | PASSED for function |
| Explicit light and dark | VM checks with conflicting OS preferences | PASSED for function |
| System light/dark and invalid/missing storage | VM checks | PASSED for function |
| Storage unavailable | VM catch branch | PASSED for function |
| React provider state/listeners/persistence writes | Code review only: setTheme, effect, storage event, cleanup | NOT TESTED |
| Server script before first paint | ThemeBootstrap server insertion callback; no emitted production HTML examined | BLOCKED |
| Hard refresh/navigation/hydration | No rendered application | BLOCKED |
| Actual theme selection, cross-tab/OS changes | No rendered application | BLOCKED |
| Original warning reproduction and disappearance | No actual browser trace | BLOCKED |
| Exact framework compatibility | Dependencies missing; server insertion API usage is not proof of compatibility or early paint | BLOCKED |

Design risks: replacing next-themes creates a custom compatibility obligation; function.toString() must survive production bundler transformations as a self-contained function. Server insertion ordering/pre-paint and client locale remounts are untested; CSP behavior not validated. Both menus now expose system mode; ThemeToggle remains binary intentionally as in original. In-page transitions disable CSS transitions briefly; no actual flash measurement was performed. Prior report was appropriately qualified about runtime warning; its fix cannot be approved until a baseline and corrected browser run compare the exact warning and first frame.

## 7. Backend-to-frontend coverage matrix

See `BACKEND_FRONTEND_COVERAGE.csv` for the entire per-registration matrix (171 rows), including method, mounted URL, route handler/functionality, frontend consumer/adapter, classification, specific missing work and source route file/line. Router registration and v3 ordering were read directly from the backend archive, not from the earlier reports. In particular `/api/provider` mounts providerWorkspace before provider; same method/path handlers in old router are shadowed. `/api/services/*` and `/api/service-requests/*` are unconditional 410 mounts; older service.routes.js and serviceRequest.routes.js files exist but are not mounted, so they are not counted as active API endpoints. `/api/bookings` POST is 410; booking is created on offer selection. The matrix distinguishes exact endpoint use from alternative endpoints and service-level aliases. It is a static mapping, not independent invocation of every controller or service; detailed payload/ownership checks across every row remain unexecuted. The following actual contracts are decisive:

| Backend contract | Actual frontend chain | Finding |
|---|---|---|
| `GET /provider/service-applications` → providerWorkspace.controller.myApplications → serviceApplication.service.listMyApplications → `{data:{applications}}` | /provider/applications → ApplicationsView → ServiceApplicationList → useMyServiceApplications → providerKeys.serviceApplications(status), providerApi.myServiceApplications(status) | Both referenced functions absent; fails before network. |
| `GET /provider/service-applications/:id` → myApplication → `{data:{application}}` | ApplicationDetailView → useServiceApplication | Missing query-key factory and API method. |
| `POST /provider/service-applications` → apply, 201; documents multipart, info response | useApplyForService/useUploadServiceDocument/useReplaceApplicationDocument/useRespondServiceInfo | No corresponding API methods, even if page exists. |
| `GET /provider/practical-exams` → `{data:{assessments}}`, POST confirm/reschedule | AssessmentsExamsView / PracticalExamPanel → useServiceCatalog/useOnlineExams | Missing API methods; assessment page also uses broken service-applications hook. |
| `GET /provider/services/available` / `.../:catalogId` / `.../approved` | useServiceCatalog hooks reference absent methods; actual ServicesView uses useMyServices | Active UI still calls retired `/services/my-services`. |
| `GET /provider/services` → approvedServices in v3 workspace | Legacy providerApi.myServices uses `/services/my-services` | Wrong endpoint, returns 410. |
| `PATCH /provider/availability` with boolean isAvailable | useSetAvailable/providerApi.setAvailable | Correct method/path/body visible; real persistence untested. |
| `POST /requests` → request.service.createServiceRequest(req.user.id, body) | ServiceProvidersView → useCreatePublicRequest → requestsApi | Actual public path present; no live record or request detail verification. |
| `GET /requests/:id` | Request list cards and offers only | No detail route or matching method. |
| `POST /requests/:id/select` with offerId → marketplace.service.selectOffer → 201 `{data:result}` | PatientOffers confirmation sheet | Actual chain present; atomicity/booking response ownership not verified at runtime. |
| `POST /marketplace/requests/:id/apply` → applyToRequest | ProviderMarketplace.OfferForm sends price, availableDate, availableTime, durationMinutes, message | Requires date/time reentry even when accepting original; alternate workflow not complete. |
| `GET/PATCH /provider/bookings/...` | providerApi → useRequests → RequestCard, VisitsView, VisitDetail | Legacy status adapter maps pending_provider→pending, provider_rejected→rejected; execution action mapping present. Test eligibility and real transitions. |
| `PATCH /bookings/:id/cancel`, POST rating, PATCH time-proposal | PatientBookingDetail shows read-only info/chat | No action or form; actual endpoints missing frontend. |
| `POST /provider/bookings/:id/propose-time` | No consumer found | No proposal UI. |
| Direct request accept/decline/counter/list and offer withdrawal | providerWorkspace.controller defines unsupported() and assigns these five handlers; throws HTTP 501 WORKFLOW_NOT_IMPLEMENTED | Both API and frontend unfinished; not a UI-only issue. |
| `POST /requests/direct` | requestsApi.createDirectRequest exists, but no registered route; ServiceProvidersView disables direct request | No valid route or usable workflow. `request.service.js` sets type public. |
| Notification GET/individual read | BookingNotifications | Polling and individual read mutation present; read-all endpoint unused. |
| Chat by-booking/message list/send/read | BookingChat in patient detail and provider VisitDetail | Polling, read-only gating and send UI present; conversation list/detail endpoints not wired, read errors swallowed. |
| Provider reviews GET | public profile RatingsSection | Existing reviews display; patient rating creation absent. |

Auth and ownership: backend role-specific router middleware, `auth.middleware.js` validates JWT/current user/activity/email and role; request and marketplace controllers pass `req.user.id` to services. Internal routes use `verifyInternalService`, not client role authentication. Actual object-level ownership, invalid transitions, race safety, uploads, permissions and response compatibility must still be exercised against a dedicated database. No new security defect is inferred solely from lack of runtime tests. A separate confirmed backend gap is in `services/request.service.js`, immediately after `PatientRequest.create`: notifying eligible providers is explicitly a TODO, not an implemented notification dispatch. The marketplace feed is not equivalent to a proactive notification. Also, `auth.controller.js:72–85` returns refreshed tokens as JSON without calling setSessionCookie; a cookie-based refresh would need a coherent server/client contract, not simply adding an arbitrary frontend call.

### Admin, complaints, location and financial boundaries

The only supplied backend archive is Client API. `ADMIN_INTEGRATION.md`, internalReview routes (17 registrations) and admin-related models exist; the separate Admin API/frontend source and Git history are absent. These routes are service-to-service, not client UI obligations. No actual Admin frontend coverage percentage can be calculated. No dedicated active complaints or GPS tracking endpoints found in registered routers. Exceptional cancellation internal review exists; older client exceptional-cancel route file is unmounted. The address/coordinates fields and booking status progression are not live GPS. No fabricated feature should be added in Phase 1. Provider balance/ledger/top-up notice endpoints are mounted and not directly connected; they are explicitly out of scope for previous localization and future financial changes until separately authorized.

## 8. Patient workflow coverage

| Journey step | Source evidence | Status |
|---|---|---|
| Registration/login/OTP/password | Auth pages → useAuthMutations/authApi | PARTIAL, live untested |
| Restore session / return destination | proxy and role layouts; getServerSession | PARTIAL; refresh absent, deep returnTo issue |
| Profile and personal details | PatientProfile hooks/API | PARTIAL; lock/completeness/health info persistence untested |
| Identity verification | IdentityVerificationForm, DocumentUploadField, verification API | PARTIAL; upload/approval untested |
| Browse/select services | ServicesCatalogView, ServiceProvidersView, usePublicCatalog | PARTIAL; public list route issue |
| Create public request | Sheet/form mutation with validation, success/error UI | PARTIAL; request creation not tested; no request-detail navigation |
| Direct request | Handler returns unavailable; missing API route | NOT IMPLEMENTED |
| Receive/compare offers | PatientRequestsView/PatientOffers, provider avatar/education/price/date | PARTIAL; original vs proposed appointment not independently verified; real multi-offer comparison not tested |
| Confirm booking | select mutation + conditional confirmation and link | PARTIAL; persistence/race/feedback under refetch untested |
| Track status/history | PatientBookings/PatientBookingDetail | PARTIAL; no patient cancel/time response/rating |
| Chat & notifications | BookingChat, BookingNotifications | PARTIAL; no inbox / mark-all; live polling untested |
| Reviews and complaints | Public reviews display, patient review write not connected; no complaint endpoint | NOT IMPLEMENTED for submission |

Some views use skeletons, empty cards, error alerts and success toasts. Those source UI affordances are not proof that server responses or user outcomes work. No completed real journey was observed.

## 9. Provider workflow coverage

| Journey step | Source evidence | Status |
|---|---|---|
| Registration/login/setup/profile | Auth forms, providerApi.saveProfile/updateProfile | PARTIAL, live untested |
| Photo/general documents | ProfilePhotoCard, DocumentsPanel/DocumentRow, upload hooks | PARTIAL; R2/real document state untested |
| General application/assessment | provider-applications status/submit/assessments | PARTIAL; newer verification/interview actions absent |
| Apply for catalog services | ServicesView uses legacy API; useServiceCatalog missing methods | FAILED source contract |
| Service-specific documents and info responses | ApplicationDetailView mutation hooks reference missing methods | NOT IMPLEMENTED usable connection |
| Service application list/detail | Missing API methods and query-key factories | FAILED source contract |
| Practical assessment management | AssessmentsExamsView + PracticalExamPanel → missing API methods | FAILED source contract |
| Availability | PATCH with boolean | PARTIAL, real persistence untested |
| Opportunities/offers | ProviderMarketplace calls marketplace feed/apply/applications | PARTIAL, no independent request detail or accept-original flow |
| Withdraw/direct request | 501 handlers and absent actions | NOT IMPLEMENTED |
| Confirmed bookings/visits | RequestsView, VisitsView, VisitDetail, useRequestAction | PARTIAL; actual transition validation untested |
| Booking-linked chat/notifications | Existing shared components | PARTIAL; runtime blocked |
| Reviews/financial features | Public reviews; financial endpoints exist but no direct UI connection | PARTIAL / NOT IMPLEMENTED as mapped; preserve financial rules |

The provider application and assessment gaps are not theoretical runtime-only risks: missing object members and legacy 410 calls can be directly proven from source. They were pre-existing and left untouched by the previous stabilization change.

## 10. Architecture and code integrity

- Two role route groups, shared root wrappers, one same-origin browser client (`src/lib/api/client.js`) and Next rewrite `/api/v1/:path*` → CLIENT_API_URL `/api/:path*` are present. Server auth fetch uses absolute API base and forwards cookies. `proxy.js` checks default jwt cookie existence and saves intended URL for missing-cookie redirect; role layouts verify real session and redirect mismatched roles. Backend `sessionCookie.js` sets httpOnly, sameSite lax, secure in production, path `/` with access-token expiry. No actual cookies or credentials inspected beyond source configuration.
- `getServerSession` distinguishes guest vs unavailable with retries, but root `getServerUser` still returns null on API failure. Layouts redirect stale-cookie guests to dashboard/home returnTo, not necessarily the originally requested deep URL. These are pre-existing source limitations. `authApi` has no refresh operation and `apiRequest` doesn't refresh on 401. Backend `refreshTokenController` takes body.refreshToken. Correct refresh contract/session continuity requires coordinated design, not exposing tokens by default.
- Existing profile and booking adapter aliases coexist with v3 hooks. `DISCONNECTED_PROVIDER_API.txt` independently found **19 missing providerApi methods and 9 missing providerKeys factories** in each snapshot (some are deprecated online-exam references, not desired features). The live applications and assessments pages use missing v3 functions. Example `useMyServiceApplications` calls undefined `providerKeys.serviceApplications` synchronously before useQuery; no network required to prove this defect.
- ServicesView links `/provider/services/new`, but only `[id]/page.js` exists and rejects values not ObjectId. The new route resolves to notFound. ServiceEditor still uses legacy create/publish endpoints. The change set did not fix these.
- Static relative/alias path import resolution scan found 0 missing file targets in both snapshots; this is not named-export/type/framework validation. Independent AST scan found no parse diagnostics among scanned source. Full lint/build/type validation blocked. Disconnected methods aren't import path failures.
- Server metadata and sitemap code use browser-oriented apiRequest with a relative `/api/v1` URL; Node server fetch requires an absolute URL absent special runtime behavior. These caught errors can silently fall back and omit real metadata. Existing bug/risk; not runtime reproduced.
- No .git metadata or designated remote branch supplied. `git apply --check` against original returned exit 0; `git apply --reverse --check` against delivered returned exit 0. These confirm forward and reverse patch context applicability, not remote history or actual applied commit. Patch not applied in Phase 1. The archive comparison directly shows 40 changed + 20 new files, with .env omitted; patch only frontend paths. API archive is unchanged input, not an independently delivered backend revision. No evidence of modifications to backend/model/schema/financial business rules in the previous delivery. User's original live files remain untouched.

## 11. Automated test results

| Command | Result | Actual output / scope |
|---|---|---|
| `NODE_PATH=$(npm root -g) npm run test:localization` | PASSED | 975 checks, 338 files, 101 dynamic sites; 6 tests / 6 pass, 0 fail |
| `npm run test:theme` | PASSED | 9 tests / 9 pass, 0 fail |
| Independent AST scanner | PASSED for literal keys | 340 files, 975 occurrences, 831 unique, 0 missing, 101 dynamic sites, 0 parse errors |
| Independent model enum comparisons | PASSED for listed models | 12 comparison rows, 0 missing |
| Original scan | FAILED | Missing original keys in both languages (see logs/JSON) |
| Provider object member scan | FAILED | 19 missing methods, 9 missing key factories in both snapshots |
| Forward/reverse patch check | PASSED | exit 0 each |

The 15/15 claim is true for the two supplied suites. These tests don't instantiate React, exercise real Next locale providers, render provider pages, compile production assets, execute authenticated API calls or demonstrate database persistence. The localization script checks key existence, not all `useTranslations` boundaries, ICU arguments or UI functionality. No coverage percentage for runtime inferred from these tests.

Browser test limitations found by inspection: `tests/browser_smoke.py` checks redirect-to-auth, lang/dir and a filtered console regex, and directly writes localStorage before reload. It can miss error/empty pages that return 200, missing essential data/actions, arbitrary network/console warnings, wrong route redirects, OS/light system changes, first-paint flash and actual UI selection. It only uses one dark OS setting; not an end-to-end booking suite. Screenshots are opt-in and blocked here. More robust browser assertions should be authorized in the next phase.

## 12. Actual runtime and production results

Tests were attempted from disposable delivered snapshot without production credentials. Node v22.16.0, npm 10.9.2; available global TS 5.8.3, not locked TS 6.0.3. See attached command logs.

| Check / exact command | Actual result | Cause and status |
|---|---|---|
| `npm ci --offline --ignore-scripts --no-audit --no-fund` | ENOTCACHED: zod-validation-error-4.0.2.tgz cache mode only-if-cached no cached response | BLOCKED environment/cache. |
| `timeout 18s npm ci --fetch-retries=0 --fetch-timeout=10000 --no-audit --no-fund` | Tool timed out; no npm diagnostic was captured on this attempt | BLOCKED environment/time; prior archived log reports EAI_AGAIN, not a new reproduced DNS error. |
| `npm run lint` | `sh: 1: eslint: not found` | BLOCKED dependencies missing. No lint pass. |
| `tsc --noEmit --allowJs --checkJs --project jsconfig.json --pretty false` | TS2688 cannot find type definitions estree, json-schema, json5 | BLOCKED incomplete dependency installation. No configured project typecheck script; exploratory global TS run only. |
| `npm run build` | `sh: 1: next: not found` | BLOCKED. No build result for application code. |
| `npm run dev` | `sh: 1: next: not found` | BLOCKED. No server started. |
| `CHROMIUM_EXECUTABLE=/usr/bin/chromium TABIBI_TEST_OUTPUT=/tmp/tga/browser-evidence python tests/browser_smoke.py` | `Page.goto: net::ERR_BLOCKED_BY_ADMINISTRATOR at http://localhost:3000/services` | BLOCKED browser environment/initial connection. |

Every listed patient/provider page (public catalog/details, home/dashboard/nav, profile/verification, requests/booking, chat/notifications, provider dashboard/profile/services/applications/assessments/visits) is **BLOCKED** for actual browser acceptance in Arabic and English. Actual light/dark/system selection, persisted themes, hard refresh, in-page navigation, hydration and warning reproduction are BLOCKED. Live account/DB state mutations, authorization attempts, R2 document checks and full booking workflow are NOT TESTED. No real screenshots captured. No application-runtime failure or success fabricated.

## 13. Confirmed bugs (source evidence) and important risks

| Priority | Finding | Evidence / origin |
|---|---|---|
| P0 | Provider application routes reference undefined key factories and API methods | useServiceCatalog.js → provider/api/query-keys.js and provider-api.js; present in original and delivered |
| P0 | Provider services still depend on retired workflow | ServicesView → useMyServices → `/services/my-services`; api/app.js mounts servicesGone; 410. Original and delivered. |
| P0 | Provider practical assessment functionality disconnected | AssessmentsExamsView/useMyPracticalAssessments, PracticalExamPanel/useOnlineExams; methods absent. Original and delivered. |
| P1 | New-service link has no valid route | PROVIDER_ROUTES.newService; `[id]/page.js` rejects non-ObjectId; no `/new/page.js`. Original and delivered. |
| P1 | Direct request and withdrawal not implemented | requests-api.js `/requests/direct` absent; ServiceProvidersView guard; providerWorkspace.controller `unsupported` 501. Original and delivered. |
| P1 | Refresh session not connected; stale-cookie deep route may lose destination | auth-endpoints.js, client.js, role layouts vs backend refresh controller. Original and delivered. |
| P1 | Patient booking actions missing | PatientBookingDetail does not call cancel/rating/time-proposal routes. Original and delivered. |
| P1 | Missing localized providers-list layout | `app/(public)/providers/page.js` outside locale layout; top-level layout lacks context. Source risk; exact build/runtime outcome not established. |
| P2 | Incomplete visible-text localization, unknown dynamic status/domain | RatingsSection English error text, 101 dynamic calls; backend delivery String. Existing and remaining. |
| P2 | Theme warning resolution/first-paint not demonstrated | Custom bootstrap/context tested only via VM, production framework absent. Introduced compatibility risk. |
| P2 | Browser smoke harness insufficient for full acceptance | No page-specific content or data assertions, filtered console errors, direct storage write instead of menu UI. Introduced test coverage limitation. |

## 14. Incomplete features

Provider official catalog/service approval, service-specific document submission/replacement, information responses, application/assessment data, practical confirm/reschedule, interview actions, direct requests and withdrawal are unfinished. Patient request details, cancel booking, answer time proposals, submit rating, complete chat inbox, mark all notifications, robust refresh/session continuation are not fully connected. Location tracking and complaint submission lack active dedicated contracts in supplied API. Provider financial APIs are separately scoped. UI controls already present must be distinguished from working endpoints and real workflows. Admin functionality cannot be audited beyond the supplied internal service contracts.

## 15. Environment blockers and unblocking requirements

Use a development environment with access to npm registry or a complete trusted lockfile-compatible cache, actual Next/React/next-intl dependencies installed, unrestricted local browser access, and an isolated test database/Client API on configured development URL. Provide dedicated patient/provider test accounts with relevant eligibility, service/application/booking fixtures and storage states; do not use production. Supply separate Admin source snapshots only if Admin coverage is requested, plus actual Git branch/commit if remote verification is required. Exact installed framework version compatibility, generated HTML/ICU and production compilation remain unknown. Preserve cookie and environment configuration; no secrets in evidence files. Previous online DNS failure was read from archive; new online attempt timed out without same error confirmed. No destructive database actions.

## 16. Recommended correction plan (not authorized or executed)

1. Approve scope and canonical Client v3 endpoint contracts; agree whether legacy alternate endpoints remain or are phased out. Resolve backend 501 functions and direct request contract with business owner before wiring them. Keep finance/Admin boundaries.
2. Restore a repeatable dev build and baseline real browser logs before further theme changes. Check original warning and corrected warning with exact lockfile; decide whether retain custom theme or a supported library approach only after evidence.
3. Repair provider API client, query-key factories and service navigation against actual v3 endpoints; remove active dependencies on 410 routes only after explicit authorization. Test actual application, document and assessment flows.
4. Implement missing patient/provider interactions on supported contracts: request detail, original/alternative offer date, booking cancellation/time proposal/rating, notification mark-all and chat inbox as applicable. Explicitly distinguish missing backend functionality from missing UI.
5. Review session refresh architecture, role/ownership, deep-link returnTo and API adapters. Use dedicated accounts and prove database persistence, duplicate prevention and state-machine behavior.
6. Complete dynamic status/ICU/namespace and visible text audit, including public routing, in-place locale and full RTL/LTR. Add contract-aware AST/enum checks for method existence and missing route links.
7. Add real page and API integration tests with content assertions, all console/network failures, actual theme controls, hard refresh and initial-paint checks, production build, responsive tests, multi-provider booking workflow and screenshots. Only then mark individual endpoints fully integrated. Repeat counts using the same explicit denominator.

**STOP — audit-only phase complete.** The evidence supports the limited localization/initializer test claims and reveals major pre-existing integration defects. It does not establish complete Client Backend coverage, successful production build or warning-free real application. No new implementation is included in this audit. The coverage matrix remains a source-based first-pass classification requiring contract and live validation, not certification of all controller/service paths.
