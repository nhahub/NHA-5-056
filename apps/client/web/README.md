# Tabibi Go – Client Frontend (`apps/client/web`)

Client-facing Next.js web application for **Tabibi Go**, a licensed home-visit healthcare platform in Egypt connecting **Patients** with credential-verified **Nurses** and **Physical Therapists**.

> **Current Phase:** Foundation structure & centralized architecture documentation only. Preserved `create-next-app` bootstrap files remain intact until feature implementation begins.

## Verified Stack
- **Framework:** Next.js `16.4.6` (App Router, Turbopack, `cacheComponents: true`, `partialPrefetching: true`)
- **UI Library:** React `19.3.0` & React DOM `19.3.0`
- **Language:** JavaScript (ES6+) / JSX with `@/*` path alias in `jsconfig.json` (no TypeScript)
- **Styling:** Tailwind CSS `4.3.3` with `@tailwindcss/turbopack`
- **Linting:** ESLint `^9` + `eslint-config-next` `16.4.6` (`core-web-vitals`)

## Scripts (`package.json`)
- `npm run dev` — Start development server (`next dev`)
- `npm run build` — Create production build (`next build`)
- `npm run start` — Start production server (`next start`)
- `npm run lint` — Run ESLint (`eslint`)

## Environment Setup
1. Copy `.env.example` to `.env.local`.
2. Configure `NEXT_PUBLIC_CLIENT_API_URL=http://localhost:5000` (pointing exclusively to `apps/client/api`).
3. Never commit `.env` files or secrets.

## Centralized Architecture Documentation
All frontend documentation is centralized under [docs/client-frontend/](./docs/client-frontend/):
- [PROJECT_STRUCTURE.md](./docs/client-frontend/PROJECT_STRUCTURE.md) — Directory tree, boundaries, shared infrastructure & deferred financial exclusions
- [ROUTES.md](./docs/client-frontend/ROUTES.md) — Route groups, layouts & complete page inventory
- [FEATURES.md](./docs/client-frontend/FEATURES.md) — Domain feature modules (`src/features/*`)
- [COMPONENTS.md](./docs/client-frontend/COMPONENTS.md) — Shared component tiers (`ui`, `layout`, `shared`, `forms`)
- [DESIGN_SYSTEM.md](./docs/client-frontend/DESIGN_SYSTEM.md) — Brand palette, Light/Dark tokens, Tailwind v4 `@theme inline` classes, effects & RTL/LTR rules
- [API_ARCHITECTURE.md](./docs/client-frontend/API_ARCHITECTURE.md) — `apps/client/api` transport, endpoint catalog & contract gaps
- [DEVELOPMENT_GUIDELINES.md](./docs/client-frontend/DEVELOPMENT_GUIDELINES.md) — JavaScript conventions, Next.js 16 / RSC patterns, state management & implementation phases
