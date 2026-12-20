# Tabibi Go Client Frontend – Development Guidelines

## 1. JavaScript-Only & Naming Standards

- **Strict JS/JSX Policy:** Use `.js` for hooks, services, constants, schemas, utilities, and App Router non-JSX conventions (`loading.js`, `error.js`, `not-found.js`, `proxy.js`), and `.jsx` for React components/layouts/pages containing JSX (note: preserved `create-next-app` `src/app/layout.js` and `page.js` use `.js`, which Next.js also supports). Never introduce `.ts`, `.tsx`, `tsconfig.json`, or TypeScript dependencies.
- **Imports & JSDoc:** Use `@/*` (`./src/*` per `jsconfig.json`) for cross-folder imports; use `./` only for close siblings inside the same feature. Document non-trivial service/utility contracts with JSDoc rather than prose clutter. Avoid exporting giant `index.js` barrels into Client Component trees.

| Item | Convention | Example |
| --- | --- | --- |
| Directories & static route segments | `kebab-case` | `service-requests/`, `forgot-password/` |
| Dynamic route folders | `[camelCase]` | `[serviceId]/`, `[bookingId]/`, `[conversationId]/` |
| React components | `PascalCase.jsx` | `ProposalOfferForm.jsx`, `StatusBadge.jsx` |
| Custom hooks | `use*` (`camelCase.js`) | `useBookings.js`, `useDebounce.js` |
| Feature API services | `<domain>Service.js` | `serviceRequestsService.js` |
| Pure utilities & formatters | `camelCase.js` | `formatCurrency.js`, `queryString.js` |
| Constants | `UPPER_SNAKE_CASE` | `BOOKING_STATUSES`, `USER_ROLES` |
| App Router special files | Official lowercase `.js`/`.jsx` | `layout.js`, `page.js`, `loading.js`, `error.js`, `not-found.js`, `proxy.js` |

---

## 2. Next.js 16 & Server/Client Component Rules

1. **Server Components by Default:** Every `layout.js` and `page.js` starts as an RSC. Never put `"use client"` on root `src/app/layout.js` or entire multi-section pages unless strictly unavoidable.
2. **Isolate Client Islands:** Apply `"use client"` strictly to small interactive leaves (forms, event handlers, Context consumers, browser storage, file inputs).
3. **Composition Over Wrapping:** Pass server-rendered JSX as `children` into Client wrappers (`Providers.jsx`, layout shells) so static content stays off client hydration bundles.
4. **Next.js `16.4.6` Async & Caching Mechanics:**
   - `params`, `searchParams`, `cookies()`, and `headers()` are async Promises (`const { serviceId } = await params`).
   - `next.config.mjs` enables `cacheComponents: true` and `partialPrefetching: true`. Wrap dynamic/uncached server renders in `<Suspense>` boundaries or mark safe public reads with `"use cache"` + `cacheLife`.
   - Use `src/proxy.js` (Next.js 16 replacement for `middleware.js`) only for lightweight optimistic routing checks; enforce real authorization at Server Component / API boundaries.
   - Protect server-only utilities (`src/lib/api/serverClient.js`) with `import "server-only"`.
   - Lazy-load heavy interactive widgets (maps, large dialogs, document uploaders) via `next/dynamic`.

---

## 3. State Management Strategy

Keep state minimal and localized—avoid external global client stores (Redux Toolkit, Zustand, MobX):

1. **Remote Server Data:** Server Components (`fetch` / Cache Components) for public discovery and initial reads; feature hooks (`src/features/*/hooks/`) for authenticated interactive workflows.
2. **URL Query State (`searchParams`):** Filters, tabs, search strings, and pagination on `/services`, `/patient/requests`, `/patient/bookings`, `/provider/applications`, and `/provider/bookings`.
3. **Minimal Global Client Context (`src/providers/`):** `AuthProvider.jsx` (current user/role & refresh triggers) and `ToastProvider.jsx` (`aria-live` status toasts). Switching sessions or signing out must clear client auth context and invoke `router.refresh()`.
4. **Local Component State:** `useState` / `useReducer` for form drafts, modal open states, OTP countdowns, and upload progress.

---

## 4. Code Quality, Security & Environment Hygiene

- **No Silent Errors:** Map caught failures through `src/lib/utils/errors.js` and present accessible user-facing error UI (`aria-live` / `ErrorState`).
- **Accessibility Baseline:** One `<h1>` per page, native form/button/dialog semantics, meaningful `alt` tags (`alt=""` for decorative SVGs), high-contrast `:focus-visible`, and zero `console.log` clutter before commits.
- **Public Env Safety:** Keep secrets (`JWT_SECRET`, `R2_ACCESS_KEY_ID`, database URIs) strictly out of `apps/client/web`. Use `.env.local` locally for `NEXT_PUBLIC_CLIENT_API_URL`. Note that preserved `.gitignore` contains `.env*`, which ignores `.env.example` unless `!.env.example` is explicitly un-ignored later.

---

## 5. Phased Implementation Sequence

Follow this build order after the current documentation-only baseline:
1. **Foundation & Tokens:** Implement `src/config/`, Tailwind v4 `@theme inline` tokens in `src/app/globals.css`, `src/lib/` utilities/formatters/constants/API transport, App Router `loading`/`error`/`not-found` boundaries, and `src/components/{ui,forms,shared}`.
2. **Auth & Session Layer:** Build `src/providers/`, `src/proxy.js`, `src/features/auth/`, and `(auth)/*` pages (`/login`, `/register`, `/verify`, `/forgot-password`, `/reset-password`).
3. **Public Discovery & SEO:** Consolidate bootstrap `src/app/page.js` into `(public)/page.js`, build `PublicHeader`/`PublicFooter`, `/services`, `/services/[serviceId]`, `/providers/[providerId]`, plus `sitemap.js`, `robots.js`, and `generateMetadata`.
4. **Patient Workspace:** Build `PatientLayout`/`PatientSidebar`, `patient-profile` (with identity verification & document uploads), `service-requests`, `bookings`, `notifications`, and `/patient/dashboard`.
5. **Provider Workspace:** Build `ProviderLayout`/`ProviderSidebar` (excluding financial modules), `provider-profile`, `service-catalog` provider tooling (`/provider/services`), `applications`, and `bookings` (once the backend single-booking read gap is resolved).
6. **Chat & Quality Audit:** Unlock `src/features/chat/` after backend conversation APIs are shipped, then verify WCAG 2.2 AA (320px RTL/LTR), `npm run lint`, and `npm run build`.
