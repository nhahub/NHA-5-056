# Tabibi Go Admin Dashboard Execution Ledger

Last updated: November 28, 2026

## Status vocabulary

- **VERIFIED** — executed and observed, with evidence.
- **IN PROGRESS** — work has started but is not fully verified.
- **BLOCKED** — genuinely impossible to finish or verify; reason and next action are recorded.
- **NOT STARTED** — no implementation or verification work has begun.

## Current state

- Branch: `fix/admin-dashboard-master-plan`
- Database: development MongoDB database `tabibigo-admin`; 21 collections; API health reports `database: connected`.
- Frontend: React 19, TypeScript 6, Vite 8, React Router 7, Redux Toolkit / RTK Query, Tailwind CSS 4, Radix UI, Lucide, Sonner, Vitest, Testing Library, Playwright.
- Backend: Node 22, Express 4, Mongoose 9, MongoDB; schema-driven models, no separate migration framework.
- Existing uncommitted work was present before this plan. It has been preserved. No commit has been made.
- Temporary `QA-Admin` verification account exists in the development database and must be removed during final cleanup.
- Owner access is not available: the existing Owner account requires MFA and no Owner password or current TOTP/recovery code was supplied.

## Phase status summary

| Phase | Status | Open item |
|---|---|---|
| 0 — Pre-flight | BLOCKED | Owner sign-in cannot be verified without Owner credentials/MFA; all independent Phase 0 work is complete. |
| 1 — Providers Management | NOT STARTED | Includes the baseline React key warning found on `/providers`. |
| 2 — Patients | NOT STARTED | Build blocker fixed; full feature verification remains. |
| 3 — Services | NOT STARTED | Modal and persistence work remain. |
| 4 — Booking preserve | NOT STARTED | Golden master captured. |
| 5 — Finance | NOT STARTED | Baseline report-date and balance-response defects recorded. |
| 6 — Audit Logs | NOT STARTED | Owner-only read path cannot be runtime-verified until Owner access is supplied. |
| 7 — Owner Profile and Settings | NOT STARTED | Owner-specific verification depends on Owner access. |
| 8 — Language and RTL | NOT STARTED | i18n dependencies exist but no localization implementation is present. |
| 9 — Sidebar | NOT STARTED | Golden master captured. |
| 10 — Dashboard | NOT STARTED | Golden master captured. |
| 11 — Status colors | NOT STARTED | Existing semantic status tokens provide the starting point. |
| 12 — Home transition | NOT STARTED | Hero golden master captured. |
| 13 — Global quality | NOT STARTED | Baseline lint findings recorded. |
| 14 — Final verification | NOT STARTED | Includes final cleanup and traceability report. |

## Completion Contract ledger

| ID | Status | Evidence / current note |
|---|---|---|
| 1.1 Ownership | IN PROGRESS | Phase 0 is being completed before feature phases begin. |
| 1.2 Definition of Done | IN PROGRESS | Global Gate and acceptance evidence are tracked per phase. |
| 1.3 Never stop early | IN PROGRESS | Work continues through independent phases despite the Owner-access blocker. |
| 1.4 Fix → Verify | IN PROGRESS | Build blockers were fixed and the build was re-run successfully. |
| 1.5 Blocker protocol | IN PROGRESS | Local database, API, browser automation, tests, and QA Admin access were used before declaring Owner access blocked. |
| 1.6 Decide without interrupting | IN PROGRESS | Conservative decisions are recorded below. |
| 1.7 Forbidden shortcuts | IN PROGRESS | No mock replacement data, lint suppression, destructive database operation, or production access has been used. |
| 1.8 Honest reporting | IN PROGRESS | Only observed command, browser, API, and database results are recorded. |
| 1.9 Quality discipline | IN PROGRESS | Ledger and golden master are retained for later regression checks. |
| 2 Working rules and ledger | VERIFIED | This file records architecture, baseline, decisions, requirements, and evidence. |
| 3 Global Gate | IN PROGRESS | G1–G10 are tracked below and will be re-run per phase. |
| 4 Phase report | IN PROGRESS | Phase 0 report is recorded below; later reports will be appended. |

## Architecture map

### Frontend routing and layouts

- `src/main.tsx` applies the persisted/system theme before first paint and mounts React Strict Mode.
- `src/components/providers.tsx` composes Redux, BrowserRouter, AuthContext, and Sonner.
- `src/routes/index.tsx` is the central route tree with public auth routes, a Home shell at `/`, a Dashboard shell for admin modules, and a catch-all redirect.
- `HomeLayout` owns the Home navbar, hero content outlet, skip link, and side launcher.
- `DashboardLayout` owns the desktop sidebar, mobile drawer, breadcrumbs, top bar, command palette, skip link, and admin content outlet.
- Feature routes are lazy-loaded. Providers already has `/providers/:applicationId`.
- Route guards use `AuthGate`, `RequireRole`, and `RequirePermission`.
- Navigation labels, roles, permissions, icons, and paths are centralized in `nav-config.ts` and `paths.ts`.

### State, data, and authentication

- Authentication is held in `AuthContext`; access tokens are memory-only and refresh tokens use HttpOnly cookies.
- Redux stores server state only through one RTK Query API instance in `src/store/baseApi.ts`.
- `src/lib/api.ts` centralizes auth requests, token refresh, single-flight refresh behavior, and unauthorized handling.
- Vite proxies `/api/v1` to `http://localhost:3000` for same-origin refresh cookies.
- Feature APIs inject endpoints into the shared RTK Query instance and use cache tags.

### Theming, UI, and localization

- Theme state uses a `dark` class on `<html>`, persisted in local storage.
- CSS variables in `src/styles/colors.css` define light/dark surfaces, text, borders, sidebar, charts, and existing status colors.
- Tailwind token mappings live in `src/styles/theme.css`; dashboard aliases live in `dashboard-tokens.css`.
- Shared primitives include Button, Card, Badge, Dialog, Sheet, Dropdown, Select, Table, Tabs, Pagination, Alert, Skeleton, and form controls.
- Dialog uses the Radix Dialog primitive and portal.
- Toasts use Sonner; icons use Lucide.
- `i18next` and `react-i18next` are installed but there is no active localization configuration or translation usage.
- Cairo is imported for Arabic, and an RTL Tailwind variant already exists.

### Backend and database

- Express routes are mounted under `/api/v1` in `src/routes/index.js`.
- Controllers delegate to services; Mongoose schemas define persistence and indexes.
- Roles are `owner`, `super-admin`, and `admin`; permissions are `providers`, `patients`, `services`, `bookings`, `reports`, `balance`, and `commission`.
- Backend authorization uses `protect`, `restrictTo`, and `requirePermission`.
- Audit logging is centralized in `auditService.record`; `auditLogModel` is append-only and restricts metadata keys.
- Audit reads are Owner-only through `/api/v1/audit-logs`.
- Existing backend scripts include Owner creation, MFA/password reset, indexes, and development seed scripts.

## Phase 0 requirements

| ID | Status | Evidence / note |
|---|---|---|
| P0.1 Project map | VERIFIED | Framework, routes, layouts, state, API, auth, themes, i18n, primitives, backend, models, roles, audit infrastructure, tests, and scripts mapped above. |
| P0.2 Verification tools | VERIFIED | Vitest, ESLint, TypeScript, Vite build, Playwright 1.65.1, Browser automation, direct HTTP checks, and Mongoose/database reads are available. |
| P0.3 Baseline | VERIFIED | Dependency trees are installed; build and tests pass after build-blocker fixes; lint baseline is recorded; API and database are running. |
| P0.4 Golden master | VERIFIED | Light/dark Home, Dashboard, Booking, Finance, and Providers screenshots plus visible values and API responses were captured. |
| P0.5 Access and safety | BLOCKED | QA Admin sign-in and refresh were verified. Owner sign-in is blocked by missing Owner password/MFA. Development database confirmed. |
| P0.6 Git hygiene | VERIFIED | Dedicated branch created. Existing work preserved. No secrets, logs, screenshots, or test data committed. Commit is deferred while changes remain under user review. |
| P0.7 Cross-cutting decisions | VERIFIED | Decisions recorded below. |
| P0.8 Forward compatibility | IN PROGRESS | Theme tokens and logical properties are already used in shared layout code; all new Phase 1+ strings must use the chosen localization layer. |

## Phase 0 Global Gate

| Gate | Status | Evidence / note |
|---|---|---|
| G1 Static | VERIFIED | `npm run build` passes; `npm test` passes 19/19; `npm run lint` still reports the same 19 pre-existing errors and no new errors. |
| G2 Runtime | IN PROGRESS | Admin login, refresh, deep navigation, and dashboard runtime are clean. `/providers` has a pre-existing missing-key warning assigned to Phase 1. |
| G3 Network | IN PROGRESS | Admin API requests use expected endpoints and return 200; Finance report 400s and response-shape mismatch are baseline defects assigned to Phase 5. |
| G4 Persistence | IN PROGRESS | No Phase 0 domain mutation was performed. QA account creation was isolated test setup. |
| G5 Themes | VERIFIED | Light and dark golden-master screenshots captured; no theme-specific runtime failure observed. Detailed touched-pair measurements begin with Phase 5. |
| G6 Language/direction | IN PROGRESS | RTL-safe logical properties already exist; full language system begins in Phase 8. |
| G7 Responsive | IN PROGRESS | 1440×900 baseline has no horizontal overflow. Required width matrix begins per feature phase. |
| G8 Accessibility | IN PROGRESS | Existing skip link and semantic shell observed; automated and keyboard audits remain per phase. |
| G9 Regression | IN PROGRESS | Golden master established for Booking, Finance, Sidebar, and Home Hero. |
| G10 Self-review | IN PROGRESS | Phase 0 diff reviewed; only build-blocker fixes were made. |

## Baseline command evidence

### Frontend dependencies

- `npm ls --depth=0` — exit 0; all declared frontend dependencies are installed.

### Initial build

- `npm run build` — failed with 22 TypeScript errors.
- Root causes:
  - `PatientDetail.tsx` imported `useState` twice.
  - `queryErrorMessage` accepted one argument while 16 existing callers passed a feature-specific fallback.
  - Four Finance files had unused `React` namespace imports.

### Build after Phase 0 blocker fixes

- `npm run build` — exit 0.
- Vite transformed 3393 modules and completed the production build successfully.

### Tests

- `npm test` — exit 0.
- 5 test files passed; 19 tests passed.

### Lint baseline

- `npm run lint` — exit 1 with 19 pre-existing errors, 0 warnings:
  - `ServiceAccessDetail.tsx`: 10 `no-explicit-any` errors.
  - `ServiceCatalogDetail.tsx`: 2 `no-explicit-any` errors.
  - `ServiceCatalogTable.tsx`: 4 `no-explicit-any` errors.
  - `ServicesPage.tsx`: 1 `react-hooks/set-state-in-effect` error.
  - `features/services/types/index.ts`: 1 `no-empty-object-type` error.
  - `StaffTable.tsx`: 1 `no-unused-vars` error.

### Backend and database

- `npm --prefix apps/admin/api ls --depth=0` — exit 0.
- `GET http://127.0.0.1:3000/api/v1/health` — HTTP 200:
  - `status: success`
  - `database: connected`
  - `schemaVersion: 2`
- Read-only Mongoose connection — connected to `tabibigo-admin`, 21 collections.
- Proxied health through both localhost and 127.0.0.1 frontend origins — HTTP 200 after API restart.

### Browser baseline

- QA Admin login: `POST /api/v1/auth/login` — HTTP 200.
- On configured `http://localhost:5173`:
  - Initial unauthenticated refresh — HTTP 401, expected.
  - Post-login refresh — HTTP 200.
  - Two hard refreshes and `/dashboard → /providers → /dashboard` kept the session authenticated.
  - No unexpected post-login HTTP failures.
  - No Dashboard console errors.
  - Providers displayed a React missing-key warning from `ProviderApplicationsTable`.
- `http://127.0.0.1:5173` is not in `CORS_ORIGINS`; its refresh 403 was origin-specific. Runtime verification uses localhost.

## Golden master

Screenshots are staged under `.screenshots/.tmp/` and are not committed.

| Route | Light | Dark | Baseline values |
|---|---|---|---|
| Home `/` | `home-light-1440x900.png` | `home-dark-1440x900.png` | Hero preserved; bookings created 0; completed 0; commission 0.00 EGP; no bookings or assessments. |
| Dashboard `/dashboard` | `dashboard-light-1440x900.png` | `dashboard-dark-1440x900.png` | Provider applications 3; patients 0; upcoming bookings 0; pending top-ups 0.00 EGP; commission 10%. |
| Booking `/bookings` | `bookings-light-1440x900.png` | `bookings-dark-1440x900.png` | API total 0; empty state “No bookings found”. |
| Finance `/finance` | `finance-light-1440x900.png` | `finance-dark-1440x900.png` | Total Balance NaN EGP; Avg Balance NaN EGP; Total Providers 4; Pending Top-ups 0.00 EGP; Commission 10%. |
| Providers `/providers` | `providers-light-1440x900.png` | `providers-dark-1440x900.png` | 3 submitted applications; page 1 of 1. |

No horizontal page overflow was observed at 1440×900. Browser screenshots were viewport-normalized because the automation extension exposed a smaller native viewport.

## Known baseline defects

| ID | Defect | Assigned phase |
|---|---|---|
| D0-01 | Existing Owner requires MFA; Owner password and current TOTP/recovery code are unavailable. | Blocks Owner-only verification until access is supplied. |
| D0-02 | `/providers` renders a React missing-key warning from `ProviderApplicationsTable`. | Phase 1 |
| D0-03 | Finance report requests send ISO timestamps, but backend requires `YYYY-MM-DD`; five report endpoints return 400. | Phase 5 |
| D0-04 | Provider balance API items omit `balance` and `provider.isApproved`, producing `NaN EGP` and “Unapproved”. | Phase 5 |
| D0-05 | Lint has 19 pre-existing errors in Services and Staff code. | Phase 3 / Phase 13 |
| D0-06 | 127.0.0.1 frontend origin is not configured for refresh-token origin checks; localhost works. | Environment note; no app change required. |

## Cross-cutting decisions

- **Localization:** reuse the already-installed `i18next` / `react-i18next` packages as the single system; do not introduce a second translation framework.
- **Theme:** retain the existing CSS-variable and `dark`-class system.
- **Modal:** fix and reuse the existing Radix Dialog primitive rather than creating another modal system.
- **Status tokens:** extend the semantic status variables in `src/styles/colors.css` and the shared Badge/status utilities.
- **Locale formatting:** centralize number, currency, and date formatting through the existing `src/lib/format.ts` helper.
- **Arabic typography:** retain Cairo as the chosen Arabic family, with efficient loading and fallback review in Phase 8.
- **Test data:** use only `QA-` prefixed temporary records in the development database and remove them before final completion.
- **Owner access:** do not reset or bypass the existing Owner MFA/password; request valid development Owner access only when Owner-only verification is reached.

## Phase 0 report

- **Phase status:** BLOCKED only for Owner access. All independent discovery, baseline, safety, build recovery, and golden-master work is complete.
- **Requirements:** P0.1–P0.4 and P0.6–P0.7 VERIFIED; P0.5 BLOCKED for Owner only; P0.8 IN PROGRESS.
- **Root causes found:**
  - Duplicate React import caused the Patients build failure.
  - Shared error-helper signature drift caused cross-feature TypeScript failures.
  - Unused React namespace imports caused four Finance build failures.
  - Origin allowlist excluded 127.0.0.1, explaining refresh 403 outside localhost.
- **Files changed:**
  - `src/features/patients/components/PatientDetail.tsx`
  - `src/lib/queryError.ts`
  - `src/features/finance/components/LedgerTable.tsx`
  - `src/features/finance/components/ReconciliationView.tsx`
  - `src/features/finance/components/TopupTable.tsx`
  - `src/features/finance/pages/ReconciliationPage.tsx`
- **Backend/API/database changes:** no application backend changes. One temporary `QA-Admin` staff record was created for verification and remains pending cleanup.
- **Evidence:** command results, API statuses, browser navigation, screenshots, and database facts are recorded above.
- **Regression check:** build and 19 tests pass after restoration; localhost Admin session survives refresh and navigation.
- **Assumptions:** localhost is the canonical development frontend origin; Owner-only checks remain blocked rather than weakening authentication.
- **Next action for Owner access:** provide a valid development Owner password plus current TOTP/recovery code, or an already-authenticated development Owner browser session.

## Remaining phase requirements

| Phase / ID | Status |
|---|---|
| 1.1 Providers filters/actions | NOT STARTED |
| 1.2 Provider review interface | NOT STARTED |
| 1.3 Dashboard content leak | NOT STARTED |
| 1 Acceptance criteria | NOT STARTED |
| 2 Patients | NOT STARTED |
| 3.1 Services modal | NOT STARTED |
| 3.2 Services database integration | NOT STARTED |
| 3 Acceptance criteria | NOT STARTED |
| 4 Booking preservation | NOT STARTED |
| 5.1 Financial status visibility | NOT STARTED |
| 5.2 Finance View Details | NOT STARTED |
| 5 Acceptance criteria | NOT STARTED |
| 6 Audit Logs | NOT STARTED |
| 7.1 Owner Profile | NOT STARTED |
| 7.2 Settings | NOT STARTED |
| 7.3 OWNER styling | NOT STARTED |
| 7 Acceptance criteria | NOT STARTED |
| 8.1 Navbar language selector | NOT STARTED |
| 8.2 Arabic localization | NOT STARTED |
| 8.3 RTL/LTR layouts | NOT STARTED |
| 8.4 Language persistence | NOT STARTED |
| 8 Acceptance criteria | NOT STARTED |
| 9 Sidebar improvements | NOT STARTED |
| 9 Acceptance criteria | NOT STARTED |
| 10.1 Dashboard duplicate removal | NOT STARTED |
| 10.2 Dashboard cards | NOT STARTED |
| 10 Acceptance criteria | NOT STARTED |
| 11 Global status colors | NOT STARTED |
| 11 Acceptance criteria | NOT STARTED |
| 12 Home transition | NOT STARTED |
| 12 Acceptance criteria | NOT STARTED |
| 13.1 UI/UX quality | NOT STARTED |
| 13.2 Themes | NOT STARTED |
| 13.3 Accessibility | NOT STARTED |
| 13.4 Performance | NOT STARTED |
| 13 Acceptance criteria | NOT STARTED |
| 14 Functional testing | NOT STARTED |
| 14 End-to-end walkthrough | NOT STARTED |
| 14 Technical testing | NOT STARTED |
| 14 Final audit | NOT STARTED |
| 14 Final report | NOT STARTED |
