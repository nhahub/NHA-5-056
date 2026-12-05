# Tabibi Go Client Frontend – API & Data Architecture

## 1. Transport Rules & Security Boundaries

1. **Single Backend Target:** `apps/client/web` communicates exclusively with the Client Backend (`apps/client/api`, default `http://localhost:5000`) via `NEXT_PUBLIC_CLIENT_API_URL`. Never connect to `apps/admin/api` (`:5001`) or `/api/internal/reviews/*`.
2. **Centralized Transport (`src/lib/api/`):**
   - `client.js`: Browser/shared HTTP wrapper injecting JSON headers and `Authorization: Bearer <accessToken>`, serializing concurrent `401` refreshes via `POST /api/auth/refresh` (`/refresh-token`), and normalizing backend errors (`{ success, code, message }`).
   - `serverClient.js`: Server-only helper (guarded with `import "server-only"`) for RSC reads of public catalog, discovery services, and approved public provider profiles.
   - `endpoints.js`: Canonical path constants eliminating duplicate URL strings across features.
3. **Layer Separation:** UI components never call `fetch` directly; pages and hooks call `*Service.js` inside `src/features/<feature>/services/`.
4. **Data Privacy & Authoritative Locks:** Treat backend domain error codes (`PROFILE_LOCKED`, `PROFESSION_LOCKED`, `PROFILE_INCOMPLETE`, `UNDER_MINIMUM_AGE`, `TOO_SOON`, `SLOT_TAKEN`) as authoritative. Never expose R2 keys or server secrets via `NEXT_PUBLIC_*`. Respect `CLIENT-API-OBLIGATIONS` rules masking admin internal notes and staff names from client notifications/assessments.

---

## 2. Verified `apps/client/api` Endpoint Catalog

Verified directly against `apps/client/api/src/app.js` and `src/routes/*.js`:

### Authentication (`/api/auth`)
- `POST /api/auth/register` (`{ email, password, role }`)
- `POST /api/auth/login` (`{ email, password }` -> `{ user, tokens: { accessToken, refreshToken } }`)
- `POST /api/auth/google` (`{ idToken, role? }`)
- `POST /api/auth/refresh` (alias `/refresh-token`)
- `POST /api/auth/logout`
- `GET /api/auth/me`
- `POST /api/auth/send-verification-otp` (alias `/otp/request`)
- `POST /api/auth/verify-email` (alias `/otp/verify`)
- `POST /api/auth/forgot-password`
- `POST /api/auth/verify-password-reset` (`{ email, code }` -> `{ resetToken }`)
- `POST /api/auth/reset-password` (`{ resetToken, newPassword }`)

### Public Catalog, Discovery & Providers
- `GET /api/profiles/professions` — Active healthcare professions
- `GET /api/catalog/professions` — Professions with active catalog items
- `GET /api/catalog/service-types` — Active catalog services (filterable by `professionId`)
- `GET /api/services/categories` — Service categories
- `GET /api/services/discover` (and `GET /api/services`) — Public approved published services
- `GET /api/services/:id` — Single published service details
- `GET /api/providers/:id` — Approved public provider profile & active published services

### Patient Profile, Verification & Shared Documents (`/api/patient`, `/api/documents`)
- `GET /api/patient/profile` (`{ profile, completeness, missingFields, identityStatus, bookingEligible }`)
- `PATCH /api/patient/profile` (partial update; respects `PROFILE_LOCKED` & `UNDER_MINIMUM_AGE`)
- `GET /api/patient/verification`
- `POST /api/patient/verification` (`{ idDocumentUrl, selfieUrl }`)
- Shared Document Pipeline (Patient & Provider): `GET /api/documents/requirements`, `GET /api/documents/my-documents`, `POST /api/documents/upload-url`, `POST /api/documents/complete-upload`, `POST /api/documents/upload`, `GET /api/documents/:documentId/download-url`, `GET /api/documents/:documentId/download`, `DELETE /api/documents/:documentId`

### Patient Requests & Bookings (`/api/requests`, `/api/bookings`)
- Requests: `POST /api/requests` (`>= 2h` preferred time), `GET /api/requests`, `GET /api/requests/:id` (`{ request, offers }`), `PATCH /api/requests/:id/cancel` (`{ reason }`), `POST /api/requests/:id/offers/:offerId/accept`
- Bookings: `POST /api/bookings` (`>= 2h` lead time), `GET /api/bookings`, `GET /api/bookings/:id`, `PATCH /api/bookings/:id/cancel`, `PATCH /api/bookings/:id/time-proposal` (`{ action: "accept" | "decline" | "cancel", reason? }`), `POST /api/bookings/:id/rating` (`{ stars: 1..5, comment }`)

### Provider Profile, Catalog Access, Applications & Bookings (`/api/provider`)
- Onboarding & Credentials: `GET /api/provider/profile`, `PATCH /api/provider/profile`, `GET /api/provider/application`, `PUT /api/provider/application`, `POST /api/provider/application/submit`, `GET /api/provider/documents`, `DELETE /api/provider/documents/:id`, `GET /api/provider/assessments`
- Services: `GET /api/provider/services/available`, `POST /api/provider/service-requests` (`{ catalogIds }`), `GET /api/provider/services`, `PATCH /api/provider/services/:id`, `POST /api/provider/services/:id/publish`, `POST /api/provider/services/:id/unpublish`
- Requests & Offers: `GET /api/provider/requests` (anonymized `governorate`/`city`), `GET /api/provider/requests/:id` (`{ request, myOffer }`), `POST /api/provider/requests/:id/offers` (`>= 2h` lead time), `GET /api/provider/offers`, `PATCH /api/provider/offers/:id/withdraw`
- Bookings: `GET /api/provider/bookings`, `PATCH /api/provider/bookings/:id/accept`, `PATCH /api/provider/bookings/:id/reject`, `PATCH /api/provider/bookings/:id/start`, `PATCH /api/provider/bookings/:id/complete`, `PATCH /api/provider/bookings/:id/cancel`, `POST /api/provider/bookings/:id/propose-time`

### Notifications (`/api/notifications`)
- `GET /api/notifications` (`notifications`, `unreadCount`, `pagination`), `PATCH /api/notifications/:id/read`, `PATCH /api/notifications/read-all`

---

## 3. Verified Exclusions & Backend Contract Gaps

1. **Intentionally Excluded Financial Endpoints:** `/api/provider/balance`, `/api/provider/ledger`, and `/api/provider/top-up-notices` exist in `provider.routes.js` but are deferred and must not be wired into the frontend.
2. **Missing Chat Endpoints (`BLOCKED`):** Zero booking conversation or messaging HTTP/WebSocket routes exist in `apps/client/api`. Do not guess URLs; keep `features/chat/` and `/chat/[conversationId]` pages paused until the backend exposes verified endpoints.
3. **Provider Single-Booking Read Gap:** `GET /api/bookings/:id` checks `authorizeRoles("patient")` in `booking.routes.js`, while `provider.routes.js` only exposes `GET /api/provider/bookings` (list) without `GET /api/provider/bookings/:id`. Resolve this backend gap (or confirm list hydration strategy) before implementing `/provider/bookings/[bookingId]`.
4. **Legacy Direct Requests (`serviceRequest.routes.js`):** Exists alongside marketplace `request.routes.js`. Primary frontend flows target `/api/requests` + `/api/provider/requests` + `/api/bookings` unless legacy compatibility is requested later.
