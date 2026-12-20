# Feature 01 — Auth (Classic Login + Register + Google + Reset)

## Done (web build ✓, eslint ✓, API startup ✓)

- **Backend (`apps/client/api`):**
  - `src/utils/phone.js` & `src/utils/sessionCookie.js` — Egyptian mobile normalization (`01[0125]` + Arabic digits → E.164 `+201xxxxxxxxx`) and `httpOnly` cookie helpers (`SESSION_COOKIE_NAME`, default `jwt`, `sameSite: lax`).
  - `src/models/User.js` — added `fullName`; email required only when phone absent; `role` `["patient", "provider"]` defaulting to `"patient"`.
  - `src/middleware/auth.middleware.js` — reads `Authorization: Bearer` or session cookie; allows phone-registered accounts without blocking on `emailVerified`.
  - `src/middleware/auth.validation.js` — validates `register` (`fullName` ≥ 3 words, `email`, `phone`, password policy, `role`) and `login` (`identifier` or `email`); returns `VALIDATION_ERROR` with `field`.
  - `src/services/auth.service.js` & `src/controllers/auth.controller.js` — `POST /api/auth/register` (`EMAIL_TAKEN`/`PHONE_TAKEN` 409 + cookie), `POST /api/auth/login` (`identifier` email/phone, `INVALID_CREDENTIALS` + cookie), `GET /api/auth/me`, `POST /api/auth/logout` (clears cookie).
  - `src/controllers/googleAuth.controller.js` & `src/app.js` — CORS `credentials: true`; Google accepts `credential`/`idToken` and sets session cookie.

- **Frontend (`apps/client/web`):**
  - Routes: `/auth` → redirects to `/auth/login`; `/auth/login`, `/auth/register`, `/auth/role` (Google new-user role), `/auth/forgot`, `/auth/reset`. Deleted phone-first entry/check-phone/OTP-verify routes.
  - `src/proxy.js` — redirects unauthenticated protected routes to `/auth/login?returnTo=...`.
  - `src/features/auth/services/auth-endpoints.js` & `constants.js` (`PHONE_API_FORMAT = 'e164'`), `schemas/auth-schemas.js`, `components/PasswordChecklist.jsx`, `utils/error-message.js` (`PHONE_TAKEN` → `phone`, `EMAIL_TAKEN` → `email`, `INVALID_CREDENTIALS` → `password`), `messages/{ar,en}/auth.json`.
  - `.env.example` updated with `CLIENT_API_URL`, `SESSION_COOKIE_NAME`, `NEXT_PUBLIC_GOOGLE_CLIENT_ID`.

## Endpoints used

- `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/google`, `GET /api/auth/me`, `POST /api/auth/logout`, `POST /api/auth/forgot-password`, `POST /api/auth/verify-password-reset`, `POST /api/auth/reset-password`.

## Next

- Manual Postman & browser QA across AR/EN, Light/Dark, and redirect flows.
