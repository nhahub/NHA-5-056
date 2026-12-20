# Tabibi Go Client Frontend – Feature Modules (`src/features/`)

Every business domain lives as a self-contained vertical slice inside `src/features/<feature-name>/`. Feature internals (`components/`, `hooks/`, `services/`, `schemas/`, `utils/`) stay private to their domain unless an intentional public entry point is imported by an App Router page in `src/app/`. UI components never call `fetch` directly; they delegate to feature services, which wrap `src/lib/api/`.

Deferred financial domains (**Provider Wallet, Balance, Commission Management, Welcome Credits, Financial Ledger History, Bank Top-Ups, Payment Gateway**) are intentionally absent across all feature modules.

---

## 1. `auth/`
- **Ownership:** Patient and Provider email/password login, registration, Google Sign-In/Up, 6-digit email OTP verification, and forgot/reset password workflows. Serves `(auth)/*` routes and synchronizes `AuthProvider`.
- **Components (`components/`):** `LoginForm.jsx`, `RegisterForm.jsx`, `VerifyOtpForm.jsx`, `ForgotPasswordForm.jsx`, `ResetPasswordForm.jsx`.
- **Hooks (`hooks/`):** `useAuthSession.js`, `useOtpResendTimer.js`.
- **Services (`services/`):** `authService.js` (wrapping `/api/auth/register`, `/login`, `/google`, `/refresh`, `/logout`, `/me`, `/send-verification-otp`, `/verify-email`, `/forgot-password`, `/verify-password-reset`, `/reset-password`).
- **Schemas (`schemas/`):** `authSchemas.js` — email validation, strong password policy (>= 8 chars, upper, lower, digit), explicit `patient` / `provider` role selection, and 6-digit OTP format.
- **Dependencies:** `src/components/forms/` (`FormField`, `PasswordInput`, `OtpInput`), `src/lib/api/`, `src/lib/auth/`, `src/providers/AuthProvider.jsx`, `src/hooks/useToast.js`.

---

## 2. `service-catalog/`
- **Ownership:** Dual-surface feature owning (a) public home-healthcare discovery & single-service detail pages (`/`, `/services`, `/services/[serviceId]`) and (b) approved Provider catalog access requests, clinical assessment status views, and service card publishing (`/provider/services`).
- **Components (`components/`):** `ServiceCard.jsx`, `ServiceFiltersBar.jsx`, `ServiceDiscoveryGrid.jsx`, `ServiceDetailContent.jsx`, `ProviderServicesManager.jsx`.
- **Hooks (`hooks/`):** `useServiceDiscoveryFilters.js` (syncs filters with URL `searchParams`), `useProviderServices.js`.
- **Services (`services/`):** `serviceCatalogService.js` (public catalog/discovery endpoints) and `providerServicesService.js` (provider available catalog, access requests, assessments, card updates, publish/unpublish).
- **Schemas (`schemas/`):** `serviceCardSchemas.js` — validates provider service `description`, EGP `price` within catalog `priceReference`, and allowed `durationOptions`.
- **Dependencies:** `src/components/ui/`, `src/components/shared/` (`SearchInput`, `Pagination`, `StatusBadge`), `src/lib/api/` (`serverClient.js` for RSC discovery, `client.js` for provider mutations), `src/lib/formatters/` (`formatCurrency`, `formatDuration`).

---

## 3. `providers/`
- **Ownership:** Public read-only practitioner profile experience (`/providers/[providerId]`) displaying approved clinician credentials, rating summary, coverage areas, and active published services. Distinct from `provider-profile/` (authenticated self-management) so private onboarding/documents never leak into public views.
- **Components (`components/`):** `PublicProviderProfile.jsx`, `ProviderOverviewCard.jsx`, `ProviderPublishedServices.jsx`.
- **Hooks (`hooks/`):** `usePublicProvider.js`.
- **Services (`services/`):** `providersService.js` (`GET /api/providers/:id`).
- **Schemas (`schemas/`):** None needed (read-only profile view).
- **Dependencies:** `src/lib/api/` (`serverClient.js`), `src/components/shared/` (`RatingStars`), `src/features/service-catalog/` (`ServiceCard` or summary view).

---

## 4. `service-requests/`
- **Ownership:** Patient custom home-care marketplace requests (`/patient/requests`, `/patient/requests/new`, `/patient/requests/[requestId]`) including creation, listing, open request cancellation, offer comparison, and offer acceptance (which generates a booking).
- **Components (`components/`):** `CreateServiceRequestForm.jsx`, `PatientRequestCard.jsx`, `RequestDetailHeader.jsx`, `RequestOffersList.jsx`.
- **Hooks (`hooks/`):** `usePatientRequests.js`, `usePatientRequestDetail.js`.
- **Services (`services/`):** `serviceRequestsService.js` (`/api/requests`, `/api/requests/:id`, `/cancel`, `/offers/:offerId/accept`, plus catalog lookup dependencies).
- **Schemas (`schemas/`) & Utils (`utils/`):**
  - `schemas/serviceRequestSchemas.js` — enforces `>= 2h` minimum lead time, required `address.governorate` & `address.city`, and positive optional EGP budget.
  - `utils/requestStatusHelpers.js` — expiry status calculations and offer sorting/comparison helpers.
- **Dependencies:** `src/components/forms/` (`EgyptianLocationFields`), `src/components/shared/` (`StatusBadge`, `ConfirmationDialog`, `Pagination`), `src/lib/api/`, `src/lib/utils/errors.js` (`PROFILE_INCOMPLETE`, `TOO_SOON`), transitions into `/patient/bookings/[bookingId]` on offer acceptance.

---

## 5. `applications/`
- **Ownership:** Approved Provider marketplace browsing & offer lifecycle (`/provider/applications`, `/provider/applications/[applicationId]`): browsing anonymized open requests matching the provider's area, submitting priced time proposals (`availableAt`), tracking sent offers, and withdrawing `sent` offers. *(Credential onboarding belongs in `provider-profile/`, not here.)*
- **Components (`components/`):** `OpenRequestsFeed.jsx`, `ApplicationDetailView.jsx`, `ProposalOfferForm.jsx`, `SubmittedOffersList.jsx`.
- **Hooks (`hooks/`):** `useProviderApplications.js`, `useProviderOfferDetail.js`.
- **Services (`services/`):** `applicationsService.js` (`/api/provider/requests`, `/api/provider/requests/:id`, `/offers`, `GET /api/provider/offers`, `PATCH /api/provider/offers/:id/withdraw`).
- **Schemas (`schemas/`):** `offerSchemas.js` — enforces `>= 2h` lead time, preferred time window alignment, and EGP `price` <= request budget / catalog max.
- **Dependencies:** `src/components/ui/`, `src/components/shared/`, `src/lib/api/`, `src/lib/formatters/`.

---

## 6. `bookings/`
- **Ownership:** Complete Patient & Provider home-visit booking lifecycle across `/services/[serviceId]` (direct booking creation), `/patient/bookings/*`, and `/provider/bookings/*`: listing, detail views, accept/reject/start/complete/cancel state transitions, reschedule time proposals, and post-visit ratings.
- **Components (`components/`):** `BookingsList.jsx`, `BookingDetailCard.jsx`, `BookingActionsPanel.jsx`, `TimeProposalBanner.jsx`, `RatingDialog.jsx`.
- **Hooks (`hooks/`):** `useBookings.js`, `useBookingDetail.js`.
- **Services (`services/`):** `bookingsService.js` (covers Patient `/api/bookings/*` and Provider `/api/provider/bookings/*` actions; respects documented single-booking provider GET contract gap).
- **Schemas (`schemas/`) & Utils (`utils/`):**
  - `schemas/bookingSchemas.js` — booking creation lead time, cancellation reason validation, reschedule date rules, 1–5 star rating schema.
  - `utils/bookingTransitions.js` — deterministic role/status state-machine helper governing allowed actions per status (`pending_provider`, `confirmed`, `upcoming`, `in_progress`, `completed`, `cancelled`, `provider_rejected`).
- **Dependencies:** `src/components/forms/` (`EgyptianLocationFields`), `src/components/shared/` (`StatusBadge`, `ConfirmationDialog`, `RatingStars`, `Pagination`), `src/lib/api/`, `src/lib/formatters/`.

---

## 7. `chat/` *(Gated Pending Backend Endpoints)*
- **Ownership:** Planned booking-scoped patient–provider conversation threads (`/patient/chat/[conversationId]` and `/provider/chat/[conversationId]`).
- **Components (`components/`):** `ConversationView.jsx`, `MessageBubble.jsx`, `MessageComposer.jsx`.
- **Hooks (`hooks/`):** `useBookingConversation.js`.
- **Services (`services/`):** `chatService.js`.
- **Schemas (`schemas/`):** None yet (deferred until backend payload contracts are specified).
- **Dependencies & Status:** **BLOCKED ON BACKEND.** Verified audit of `apps/client/api/src/routes/` confirms zero chat/message HTTP or WebSocket routes exist yet. Do not invent endpoint paths or render simulated chat threads.

---

## 8. `notifications/`
- **Ownership:** Shared authenticated in-app notifications center (`/patient/notifications`, `/provider/notifications`) and header unread-count synchronization.
- **Components (`components/`):** `NotificationsFeed.jsx`, `NotificationCard.jsx`.
- **Hooks (`hooks/`):** `useNotifications.js`.
- **Services (`services/`):** `notificationsService.js` (`GET /api/notifications`, `PATCH /:id/read`, `PATCH /read-all`).
- **Schemas (`schemas/`):** None required.
- **Dependencies:** `src/components/shared/` (`Pagination`, `EmptyState`), `src/components/layout/` (`AppHeader` badge consumer), `src/lib/formatters/` (`formatDate`).

---

## 9. `patient-profile/`
- **Ownership:** Authenticated Patient profile management, health notes, identity-lock enforcement, required document uploads, and identity verification submissions (`/patient/profile`).
- **Components (`components/`):** `PatientProfileForm.jsx`, `PatientHealthInfoForm.jsx`, `PatientIdentityVerificationPanel.jsx`.
- **Hooks (`hooks/`):** `usePatientProfile.js`, `usePatientDocuments.js`.
- **Services (`services/`):** `patientProfileService.js` (`/api/patient/profile`, `/api/patient/verification`, and shared `/api/documents/*` upload/download flows).
- **Schemas (`schemas/`):** `patientProfileSchemas.js` — validates age `>= 16`, Egyptian location fields, health fields, and verification URLs while respecting `PROFILE_LOCKED` on verified accounts.
- **Dependencies:** `src/components/forms/` (`FormField`, `EgyptianLocationFields`), `src/components/shared/` (`StatusBadge`, `ConfirmationDialog`), `src/lib/api/`, `src/hooks/useAuth.js`.

---

## 10. `provider-profile/`
- **Ownership:** Consolidated Healthcare Provider clinical profile, service coverage areas, weekly availability schedule, credential document uploads, and onboarding application lifecycle (`/provider/profile`).
- **Components (`components/`):** `ProviderProfileForm.jsx`, `ServiceAreaManager.jsx`, `WeeklyAvailabilityEditor.jsx`, `ProviderDocumentsChecklist.jsx`, `OnboardingApplicationCard.jsx`.
- **Hooks (`hooks/`):** `useProviderProfile.js`, `useProviderApplication.js`.
- **Services (`services/`):** `providerProfileService.js` (`/api/provider/profile`, `/api/profiles/professions`, `/api/provider/application/*`, `/api/provider/assessments`, `/api/documents/*`, `/api/provider/documents`).
- **Schemas (`schemas/`):** `providerProfileSchemas.js` — clinical bio, experience, profession lock handling (`PROFESSION_LOCKED`), service areas, weekly schedule slot rules, and credential file size/type constraints.
- **Dependencies:** `src/components/forms/`, `src/components/shared/` (`StatusBadge`, `ConfirmationDialog`), `src/lib/api/`, `src/lib/constants/locations.js`. Strictly excludes provider balance/ledger/top-up endpoints.
