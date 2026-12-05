# Feature 07 — Marketplace integration continuation

User authorized moving into Feature 07 after Feature 06. Marketplace, Request Details, Offers and Schedule already exist from Feature 03/04 in the cumulative baseline. Rather than create a second request workflow, this delivery connects their eligibility to the newly repaired service application lifecycle. **IMPLEMENTED — NOT VERIFIED**; no claim that Feature 06 has passed live acceptance or that all Feature 07 requirements are finished.

## Shared lifecycle

General registration approved in Admin (`providerprofiles.isApproved`) → service application from Client with own service-specific documents → Admin review → configured practical assessment only if required → approved `providerserviceaccesses` entry → current published service eligibility → Marketplace request/offer access and incoming Schedule requests. Existing Patient selection and confirmed Booking state remain separate.

## Changes

- `api/src/services/marketplace.service.js`: gate eligible requests, details and offer/selection eligibility on current live catalog and approved access; active provider account; recheck eligibility/coverage inside existing offer transaction. Existing provider profession, coverage and availability rules remain. This does not guarantee full transaction serialization against all concurrent Admin catalog changes; verify races in real database.
- `api/src/services/verification.service.js`: count genuinely approved and live catalog services for readiness.
- `web/src/features/booking/components/ProviderMarketplace.jsx`: use existing approved-services query; guide provider back to registration/services if no approved service; keep historic offers accessible. No fake requests or automatic booking.
- `web/src/features/provider/components/home/HomeView.jsx`, `components/services/ServicesView.jsx`, `hooks/useServiceCatalog.js`, `hooks/useProviderProfile.js`: connect dashboard and approved services navigation and query invalidation to Marketplace and Schedule. Admin changes become visible on normal revalidation/refetch, not guaranteed immediate across tabs.
- Tests in `api/tests/marketplace-feature04.test.cjs`, `api/tests/provider-schedule.test.cjs` preserve the old independent workflow and add published-service eligibility coverage. Actual selected suite output is in `feature06-evidence/backend-all.log` and `frontend-all.log`.

## Remaining acceptance

Real Admin approval to Marketplace eligibility, MongoDB concurrency, R2 and browser runtime all BLOCKED by environment described in Feature 06 report. Withdrawal/direct request endpoints previously unsupported remain untouched; no new booking or financial rules. This is a continuation of the existing Marketplace, not its full redesign or an assertion of complete production coverage. Stop at this integration boundary for review. No subsequent feature started.
