# Tabibi Go Client Frontend – Project Structure & Architecture

## 1. System Context & Boundaries

Tabibi Go connects Egyptian Patients with credential-verified home-visit healthcare Providers (**Nurses** and **Physical Therapists**) across an isolated multi-app monorepo:

- **Client Frontend (`apps/client/web`)** — Serves unauthenticated visitors, Patients, and Providers. Communicates exclusively with `apps/client/api` (default `http://localhost:5000`).
- **Admin Application (`apps/admin/`)** — Completely separate frontend and backend (`apps/admin/api` on `:5001`); never imported, shared, or called by `apps/client/web`.

Within `apps/client/web`, four user experiences are separated cleanly using Next.js App Router route groups (`(public)`, `(auth)`, `(patient)`, `(provider)`), guaranteeing separate layouts, navigation, dashboards, and feature responsibilities while sharing infrastructure and UI primitives.

---

## 2. Verified Toolchain Snapshot

Preserved directly from `apps/client/web` configuration:
- **Next.js:** `16.4.6` (`next.config.mjs` enables `cacheComponents: true`, `partialPrefetching: true`, and `@tailwindcss/turbopack`)
- **React:** `19.3.0` (`react`, `react-dom`)
- **Tailwind CSS:** `4.3.3` + `@tailwindcss/turbopack` (`src/app/globals.css`)
- **Language:** Pure JavaScript ES6+ / JSX (`.js`, `.jsx`, `.css` only) with `@/*` -> `./src/*` via `jsconfig.json`
- **Linting:** ESLint `^9` (`eslint.config.mjs` using `eslint-config-next/core-web-vitals`)

---

## 3. Directory Tree

```text
apps/client/web/
├── .env.example                      # Client API public env template
├── .gitignore                        # Preserved create-next-app ignore rules
├── AGENTS.md                         # Preserved Next.js 16 agent rules
├── README.md                         # Project entrypoint & documentation links
├── eslint.config.mjs                 # Preserved ESLint 9 flat config
├── jsconfig.json                     # Preserved @/* alias -> ./src/*
├── next.config.mjs                   # Preserved Next.js 16 config
├── package-lock.json
├── package.json
├── docs/
│   └── client-frontend/
│       ├── PROJECT_STRUCTURE.md      # Directory tree, boundaries & shared infra
│       ├── ROUTES.md                 # App Router layouts & full route inventory
│       ├── FEATURES.md               # Domain feature modules inside src/features/
│       ├── COMPONENTS.md             # Shared UI, layout, shared & form component rules
│       ├── DESIGN_SYSTEM.md          # Brand colors, Tailwind v4 tokens & RTL/LTR
│       ├── API_ARCHITECTURE.md       # Client Backend transport, contracts & gaps
│       └── DEVELOPMENT_GUIDELINES.md # JS rules, RSC/Next 16 patterns, state & roadmap
├── public/
│   ├── fonts/                        # Local typography assets
│   ├── icons/                        # UI & clinical SVG icons
│   ├── images/
│   │   ├── brand/                    # Logos & wordmarks
│   │   ├── illustrations/            # Hero & clinical illustrations
│   │   └── services/                 # Home healthcare category visuals
│   └── (*.svg bootstrap icons preserved)
└── src/
    ├── app/
    │   ├── favicon.ico               # Preserved bootstrap asset
    │   ├── globals.css               # Preserved Tailwind v4 entry & token home
    │   ├── layout.js                 # Preserved root layout
    │   ├── page.js                   # Preserved bootstrap `/` (consolidated in Phase 3)
    │   ├── (public)/                 # Shared header/footer discovery routes
    │   │   ├── services/
    │   │   │   └── [serviceId]/
    │   │   └── providers/
    │   │       └── [providerId]/
    │   ├── (auth)/                   # Distraction-free authentication routes
    │   │   ├── login/
    │   │   ├── register/
    │   │   ├── forgot-password/
    │   │   ├── reset-password/
    │   │   └── verify/
    │   ├── (patient)/patient/        # Dedicated Patient workspace (/patient/*)
    │   │   ├── dashboard/
    │   │   ├── requests/
    │   │   │   ├── new/
    │   │   │   └── [requestId]/
    │   │   ├── bookings/
    │   │   │   └── [bookingId]/
    │   │   ├── chat/[conversationId]/
    │   │   ├── notifications/
    │   │   └── profile/
    │   └── (provider)/provider/      # Dedicated Provider workspace (/provider/*)
    │       ├── dashboard/
    │       ├── applications/
    │       │   └── [applicationId]/
    │       ├── bookings/
    │       │   └── [bookingId]/
    │       ├── chat/[conversationId]/
    │       ├── services/
    │       ├── notifications/
    │       └── profile/
    ├── components/
    │   ├── ui/                       # Domain-agnostic primitives
    │   ├── layout/                   # Role-separated workspace & public shells
    │   ├── shared/                   # Multi-feature reusable UI widgets
    │   └── forms/                    # Accessible form & OTP/location wrappers
    ├── config/                       # Site metadata, env validation & nav trees
    ├── features/                     # Vertical domain modules (see FEATURES.md)
    │   ├── applications/
    │   ├── auth/
    │   ├── bookings/
    │   ├── chat/
    │   ├── notifications/
    │   ├── patient-profile/
    │   ├── provider-profile/
    │   ├── providers/
    │   ├── service-catalog/
    │   └── service-requests/
    ├── hooks/                        # Cross-cutting UI hooks
    ├── lib/
    │   ├── api/                      # HTTP client, serverClient & endpoints
    │   ├── auth/                     # Session helpers & optimistic guard helpers
    │   ├── constants/                # Roles, statuses, governorates, route constants
    │   ├── formatters/               # Pure date, EGP currency & duration formatters
    │   └── utils/                    # cn.js, error extraction & query serialization
    ├── providers/                    # Minimal global Client Context wrappers
    └── styles/                       # Styling reference & logical CSS helpers
```

---

## 4. Major Directory Purposes & Planned Shared Modules

| Directory | Responsibility & Planned Modules |
| --- | --- |
| `public/` | Unbundled static files served at root (`/images/*`, `/icons/*`, `/fonts/*`). |
| `src/app/` | Thin App Router routes, layouts, metadata, and error/loading boundaries. No domain logic; imports feature views from `src/features/*` (see [ROUTES.md](./ROUTES.md)). |
| `src/components/` | Non-feature reusable UI organized across `ui/`, `layout/`, `shared/`, and `forms/` (see [COMPONENTS.md](./COMPONENTS.md)). |
| `src/features/` | Business domain vertical slices owning components, hooks, services, schemas, and utilities (see [FEATURES.md](./FEATURES.md)). |
| `src/config/` | `site.js` (brand metadata and `en`/`ar` defaults—no hard-coded hex palettes), `env.js` (validated `NEXT_PUBLIC_*` public vars), and `navigation.js` (menu trees for Public, Patient, and Provider shells). |
| `src/hooks/` | Cross-feature hooks: `useAuth.js`, `useDebounce.js`, `useToast.js`, `useMediaQuery.js`. Feature-specific hooks remain inside `src/features/<feature>/hooks/`. |
| `src/providers/` | Minimal client wrappers mounted cleanly around server `children`: `Providers.jsx`, `AuthProvider.jsx`, `ToastProvider.jsx`. |
| `src/lib/api/` | Centralized Client Backend HTTP transport and endpoint registry (see [API_ARCHITECTURE.md](./API_ARCHITECTURE.md)). |
| `src/lib/auth/` | `session.js` (Bearer/refresh token & role home helpers: `patient` -> `/patient/dashboard`, `provider` -> `/provider/dashboard`) and `guards.js` (optimistic checks for `src/proxy.js` and Server Components). |
| `src/lib/constants/` | `roles.js` (`USER_ROLES`), `statuses.js` (booking, request, offer, application, document statuses), `locations.js` (Egyptian governorates & cities), and `routes.js` (named path constants). |
| `src/lib/formatters/` | Pure `Intl`-backed formatters: `formatDate.js` (`en-EG` / `ar-EG`), `formatCurrency.js` (EGP visit pricing), and `formatDuration.js`. |
| `src/lib/utils/` | `cn.js` (Tailwind class composer), `errors.js` (maps domain error codes like `TOO_SOON`, `SLOT_TAKEN`, `PROFILE_LOCKED`, `UNDER_MINIMUM_AGE`), and `queryString.js`. |
| `src/styles/` | Design token & logical RTL/LTR reference rules complementing `src/app/globals.css` (see [DESIGN_SYSTEM.md](./DESIGN_SYSTEM.md)). |

---

## 5. Explicit Feature Scope & Bootstrap Notes

- **Deferred Financial Exclusions:** Although `apps/client/api` exposes provider wallet/ledger endpoints (`/api/provider/balance`, `/api/provider/ledger`, `/api/provider/top-up-notices`), **Provider Wallet, Balance displays, Commission Management, Welcome Credits, Financial Ledger History, and Bank Top-Up / Payment Gateway UIs are strictly excluded** from navigation, layouts, routes, and features.
- **Bootstrap Root `/` Consolidation:** The existing `create-next-app` files (`src/app/layout.js`, `src/app/page.js`, `src/app/globals.css`, `src/app/favicon.ico`) are preserved untouched during the structure phase. When feature implementation reaches the Public landing page, `src/app/page.js` must be consolidated into `src/app/(public)/page.js` so `/` resolves from `(public)` without conflicting route entrypoints.
- **Directory Preservation:** Leaf placeholder directories hold `.gitkeep` strictly so Git tracks the clean empty tree until `.js`/`.jsx`/`.css` files are implemented—zero unnecessary `.md` files or dummy `.js`/`.jsx` files live inside `src/`.
