# Actual Client API mounted routes

Evidence: `api/src/app.js`; source route files are not active unless mounted. The v3 provider workspace router is mounted before the older provider router. The separate Admin API is not included.

| Mount | Actual route module | Notes |
|---|---|---|
| `/api/auth` | `src/routes/auth.routes.js` | Active mount |
| `/api/profiles` | `src/routes/profile.routes.js` | Active mount |
| `/api/documents` | `src/routes/document.routes.js` | Active mount |
| `/api/provider-applications` | `src/routes/providerApplication.routes.js` | Active mount |
| `/api/internal/reviews` | `src/routes/internalReview.routes.js` | Internal service authorization; not browser-facing |
| `/api/services` | `src/routes/legacyGone.routes.js` | Retired: 410 all subpaths |
| `/api/service-requests` | `src/routes/legacyGone.routes.js` | Retired: 410 all subpaths |
| `/api/uploads` | `src/routes/upload.routes.js` | Active mount |
| `/api/patient` | `src/routes/patient.routes.js` | Active mount |
| `/api/provider` | `src/routes/providerWorkspace.routes.js` | V3 precedence |
| `/api/provider` | `src/routes/provider.routes.js` | Compatibility router; shadowed where v3 handles path |
| `/api/catalog` | `src/routes/catalog.routes.js` | Active mount |
| `/api/bookings` | `src/routes/booking.routes.js` | Active mount |
| `/api/requests` | `src/routes/request.routes.js` | Active mount |
| `/api/marketplace` | `src/routes/marketplace.routes.js` | Active mount |
| `/api/notifications` | `src/routes/notification.routes.js` | Active mount |
| `/api/providers` | `src/routes/publicProvider.routes.js` | Active mount |
| `/api/chat` | `src/routes/chat.routes.js` | Active mount |
| `/uploads` | Express static | Legacy document/photo paths; no new writes |
| `/` | `app.get` | Read-only health |

Unregistered `service.routes.js` / `serviceRequest.routes.js` do not make legacy `/api/services` or `/api/service-requests` active business routes.

## Infrastructure contract sources
- `auth.routes.js` → `auth.controller.js`, `otp.controller.js`, `googleAuth.controller.js`, `auth.validation.js`, `otpRateLimit.js`, `auth.middleware.js`, `sessionCookie.js`, `auth.service.js`, `token.service.js`, `User.js`, `RefreshToken.js`.
- `document.routes.js` → `documentUpload.controller.js`, `document.controller.js`, `memoryUpload.middleware.js`, `upload.middleware.js` and existing R2-backed document services.
- `profile.routes.js` → `providerPhoto.controller.js` and avatar upload middleware; public photo route redirects to an R2 URL.
- `catalog.routes.js` and `publicProvider.routes.js` → `publicCatalog.controller.js` → `catalog.service.js` and `httpError.js` (actual paginated envelope, max 50).
- `providerWorkspace.routes.js` → `providerWorkspace.controller.js` and existing workspace service/model contracts; no business integration added in Feature 00.
- `request.routes.js`, `marketplace.routes.js`, `booking.routes.js`, `notification.routes.js`, `chat.routes.js`, `patient.routes.js` remain untouched; prior Phase 1 matrix describes their incomplete feature integration.
