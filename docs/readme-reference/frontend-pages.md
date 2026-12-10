# Frontend route inventory

Source: consolidated Feature 13 archive. File paths are literal source paths, not proof of working browser pages. Locale and route-group directories are Next.js conventions.

## Client Web — Next.js pages

- `apps/client/web/src/app/[locale]/(auth)/auth/forgot/page.js`
- `apps/client/web/src/app/[locale]/(auth)/auth/login/page.js`
- `apps/client/web/src/app/[locale]/(auth)/auth/page.js`
- `apps/client/web/src/app/[locale]/(auth)/auth/register/page.js`
- `apps/client/web/src/app/[locale]/(auth)/auth/reset/page.js`
- `apps/client/web/src/app/[locale]/(auth)/auth/role/page.js`
- `apps/client/web/src/app/[locale]/(auth)/auth/verify/page.js`
- `apps/client/web/src/app/[locale]/(patient)/patient/bookings/[id]/page.js`
- `apps/client/web/src/app/[locale]/(patient)/patient/bookings/page.js`
- `apps/client/web/src/app/[locale]/(patient)/patient/dashboard/page.js`
- `apps/client/web/src/app/[locale]/(patient)/patient/following/page.js`
- `apps/client/web/src/app/[locale]/(patient)/patient/messages/[conversationId]/page.js`
- `apps/client/web/src/app/[locale]/(patient)/patient/messages/booking/[bookingId]/page.js`
- `apps/client/web/src/app/[locale]/(patient)/patient/messages/page.js`
- `apps/client/web/src/app/[locale]/(patient)/patient/notifications/page.js`
- `apps/client/web/src/app/[locale]/(patient)/patient/payments/page.js`
- `apps/client/web/src/app/[locale]/(patient)/patient/profile/page.js`
- `apps/client/web/src/app/[locale]/(patient)/patient/reports/[id]/page.js`
- `apps/client/web/src/app/[locale]/(patient)/patient/reports/page.js`
- `apps/client/web/src/app/[locale]/(patient)/patient/requests/[requestId]/page.js`
- `apps/client/web/src/app/[locale]/(patient)/patient/requests/page.js`
- `apps/client/web/src/app/[locale]/(patient)/patient/verification/page.js`
- `apps/client/web/src/app/[locale]/(provider)/provider/applications/[id]/page.js`
- `apps/client/web/src/app/[locale]/(provider)/provider/applications/page.js`
- `apps/client/web/src/app/[locale]/(provider)/provider/assessments/page.js`
- `apps/client/web/src/app/[locale]/(provider)/provider/availability/page.js`
- `apps/client/web/src/app/[locale]/(provider)/provider/documents/page.js`
- `apps/client/web/src/app/[locale]/(provider)/provider/messages/[conversationId]/page.js`
- `apps/client/web/src/app/[locale]/(provider)/provider/messages/booking/[bookingId]/page.js`
- `apps/client/web/src/app/[locale]/(provider)/provider/messages/page.js`
- `apps/client/web/src/app/[locale]/(provider)/provider/notifications/page.js`
- `apps/client/web/src/app/[locale]/(provider)/provider/page.js`
- `apps/client/web/src/app/[locale]/(provider)/provider/profile/page.js`
- `apps/client/web/src/app/[locale]/(provider)/provider/reports/[id]/page.js`
- `apps/client/web/src/app/[locale]/(provider)/provider/reports/page.js`
- `apps/client/web/src/app/[locale]/(provider)/provider/requests/page.js`
- `apps/client/web/src/app/[locale]/(provider)/provider/reviews/page.js`
- `apps/client/web/src/app/[locale]/(provider)/provider/schedule/page.js`
- `apps/client/web/src/app/[locale]/(provider)/provider/services/[id]/page.js`
- `apps/client/web/src/app/[locale]/(provider)/provider/services/page.js`
- `apps/client/web/src/app/[locale]/(provider)/provider/setup/[step]/page.js`
- `apps/client/web/src/app/[locale]/(provider)/provider/setup/page.js`
- `apps/client/web/src/app/[locale]/(provider)/provider/visits/[id]/page.js`
- `apps/client/web/src/app/[locale]/(provider)/provider/visits/page.js`
- `apps/client/web/src/app/[locale]/(provider)/provider/wallet/page.js`
- `apps/client/web/src/app/[locale]/(public)/providers/[slug]/page.js`
- `apps/client/web/src/app/[locale]/(public)/providers/page.js`
- `apps/client/web/src/app/[locale]/(public)/services/[id]/page.js`
- `apps/client/web/src/app/[locale]/(public)/services/page.js`
- `apps/client/web/src/app/[locale]/page.js`

## Admin Web — route definitions

The following route expressions are extracted from source, with constants resolved by the app at runtime.

### `apps/admin/web/src/routes/AppRoutes.tsx`


### `apps/admin/web/src/routes/audit-logs.routes.tsx`

- `ROUTES.auditLogs`

### `apps/admin/web/src/routes/auth.routes.tsx`

- `ROUTES.login`

### `apps/admin/web/src/routes/bookings.routes.tsx`

- `ROUTES.bookings`

### `apps/admin/web/src/routes/dashboard.routes.tsx`

- `ROUTES.dashboard`

### `apps/admin/web/src/routes/finance.routes.tsx`

- `ROUTES.finance.root`
- `ROUTES.finance.balances`
- `ROUTES.finance.ledger`
- `ROUTES.finance.topups`
- `ROUTES.finance.commission`
- `ROUTES.finance.reconciliation`
- `ROUTES.finance.reports`

### `apps/admin/web/src/routes/index.tsx`

- `ROUTES.notifications`
- `ROUTES.complaints`
- ``${ROUTES.complaints`
- `ROUTES.reviews`
- ``${ROUTES.reviews`

### `apps/admin/web/src/routes/patients.routes.tsx`

- `ROUTES.patients`

### `apps/admin/web/src/routes/profile.routes.tsx`

- `ROUTES.profile`

### `apps/admin/web/src/routes/providers.routes.tsx`

- `ROUTES.providers`
- ``${ROUTES.providers`

### `apps/admin/web/src/routes/services.routes.tsx`

- `ROUTES.services`
- `ROUTES.servicesCategories`
- `ROUTES.serviceApplications`
- `ROUTES.practicalAssessments`
- ``${ROUTES.services`

### `apps/admin/web/src/routes/staff.routes.tsx`

- `ROUTES.staff`

