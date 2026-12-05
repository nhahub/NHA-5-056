<!--
Backlog: what was postponed or cut on purpose, with the reason. Do not build or install anything for these until
Khaled asks.
-->

# Backlog (postponed on purpose)

## For the Admin API

- Two-factor for EVERY admin (ADR-025). Today it is required for owner and super-admin, optional for admin
  (`MFA.requiredRoles` in `src/constants/security.js`: one line when the team agrees).
- A QR code image from the API: the API returns the `otpauth://` link and the key; the web draws the QR.
- Argon2id instead of bcryptjs (cost 12): bcryptjs is enough for the MVP.
- A separate Owner collection, token or secret: one Staff collection + the rank rule + the unique owner index cover it.
- zod / joi / express-validator: the validators in `src/validators` (no package) cover it.
- express-mongo-sanitize / xss-clean / hpp: `sanitizeFilter` + `typeof` checks cover it.
- Session limits read from .env (ADR-028 says configurable): today `SESSION_POLICY` in `src/constants/security.js`.
- Password reset by email, and a forced password change flow.
- A version check (`__v` or `If-Match`) on the edits that are last-write-wins today: staff permissions / role /
  active flag, profession edits, catalog field edits, the commission rate (`docs/SECURITY-REVIEW-ADMIN.md` item 9).
- A structured logger that keeps only name, message and stack of an unexpected error (today the whole error object).
- Admin cancel or refund of bookings: decision 9 (cancellation rules) is still open.
- Commission per profession or per service: one platform rate in the MVP.
- Deactivating client accounts: decision 52 is still open.
- Searching patients by phone or by name: needs an index and a privacy decision.
- CSV or PDF export of reports: the reports answer JSON for the admin web.
- Reinstating a revoked service: decision 22 is still open.
- Withdrawing a provider approval: `approved` is final in the MVP.
- Support view of the booking address, only if disputes appear (the Admin API never returns it today).
- Per-service uploaded documents: the catalog `requirements` text is shown instead.
- Indexes for growth (propose them in SCHEMA.md first): `providerprofiles { balance: 1 }`,
  `bookings { status: 1, completedAt: -1 }`, `ledgerentries { createdAt: -1 }`.
- Automated tests (`tests/unit`, `tests/integration` with the built-in `node:test`): the team decided Postman only.
- TypeScript.

## For the Client API

- An `/internal` API with a service token (ADR-005): replaced by the shared schema (`docs/database/SCHEMA.md`).
- Email, SMS or push delivery of notifications: the MVP has in-app rows only (both APIs).
- Everything it must do for the Admin API is in `docs/database/CLIENT-API-OBLIGATIONS.md` (not postponed: required).

## For the web

- The Admin web must call the API on its own site (Vercel rewrite), because the refresh cookie is SameSite=Strict
  (`docs/DEPLOY-ADMIN.md` section 3).

## For operations

- Splitting into two databases: needs two connections and cross-database populate.
- A Redis store for the rate limiters: needed only if more than one API instance runs.
- The two Atlas custom roles of `docs/database/ATLAS-HARDENING.md` (written, not applied yet).
- Docker and CI.
