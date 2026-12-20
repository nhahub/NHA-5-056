# Tabibi Go Client Frontend – Routes & Layout Architecture

Next.js App Router parenthesized groups `(public)`, `(auth)`, `(patient)`, and `(provider)` isolate UI layouts, authentication boundaries, and role navigation without altering URL segments (for example, `src/app/(patient)/patient/dashboard/` resolves to `/patient/dashboard`).

When feature implementation begins, route groups also host App Router special boundaries (`loading.js`, `error.js`, `global-error.js`, `not-found.js`) and SEO metadata (`sitemap.js`, `robots.js`, `manifest.js`, dynamic `generateMetadata`).

---

## 1. Layout Groups

| Route Group Directory | Layout Purpose & Responsibilities | Shell & Guards |
| --- | --- | --- |
| `src/app/(public)/` | Unauthenticated discovery chrome: brand header, catalog navigation, patient/provider auth CTAs, locale/direction switch hook, main landmark, and public footer. | `PublicHeader`, `PageContainer`, `PublicFooter` (RSC default wrapping small menu toggles). Strictly isolated from authenticated dashboards. |
| `src/app/(auth)/` | Distraction-free authentication wrapper shared across login, registration, OTP verification, and password recovery/reset. Renders Tabibi Go mark, back-to-home link, centered card container, and trust cues. | `AuthLayout` + guest redirect guard routing authenticated sessions to role home. |
| `src/app/(patient)/patient/` | Dedicated authenticated workspace chrome for Patients across `/patient/*`. Cleanly separated from Provider navigation and layout. | `PatientLayout`, `PatientSidebar`, `AppHeader` (notification badge & profile menu), `MobileNavigation`, `PageContainer`, plus `patient` role guard. |
| `src/app/(provider)/provider/` | Dedicated authenticated clinical workspace for Healthcare Providers across `/provider/*`. | `ProviderLayout`, `ProviderSidebar`, `AppHeader` (notification bell & approval badge), `MobileNavigation`, `PageContainer`, plus `provider` role guard. Financial links (Wallet/Ledger/Commission/Top-Up) are excluded. |

---

## 2. Public Routes (`(public)`)

### `/` — Public Home / Landing Page
- **Purpose:** Serves as the primary public entry landing page introducing verified home-visit healthcare in Egypt.
- **Main Responsibilities:**
  - Present the Tabibi Go hero value proposition and clinical trust highlights.
  - Explain dual journeys for Patients seeking home care and Providers offering services.
  - Showcase active clinical professions (`Nurse`, `Physical Therapist`) and featured approved services.
  - Direct visitors toward `/services`, `/register`, or `/login`.
- **Expected Features & Notes:** Uses `service-catalog` preview queries (`GET /api/profiles/professions`, `GET /api/services/discover`). Server Component page with static/ISR-friendly editorial sections and `<Suspense>` around featured service cards. Currently preserved bootstrap `src/app/page.js` merges into `(public)/page.js` during Phase 3.

### `/services` — Service Discovery Catalog
- **Purpose:** Enables visitors and patients to browse and filter published home healthcare services across Egypt.
- **Main Responsibilities:**
  - Provide keyword search plus filters for profession, category, governorate/city, price, and duration.
  - Display published, provider-approved service cards with paginated navigation.
  - Navigate users to `/services/[serviceId]` details or initiate direct care requests.
- **Expected Features & Notes:** Uses `service-catalog` feature; synchronizes filter/query/page state with URL `searchParams` so links are shareable and server-rendered. Backed by `/api/services/discover`, `/api/catalog/*`, and `/api/services/categories`.

### `/services/[serviceId]` — Public Service Details
- **Purpose:** Displays full clinical details for a single published service and lets eligible patients start a direct booking.
- **Main Responsibilities:**
  - Present full clinical description, EGP price, session duration, and covered Egyptian governorates/cities.
  - Show the linked approved practitioner summary card (with link to `/providers/[providerId]`).
  - Render the direct booking initiation flow (redirecting unauthenticated guests to `/login` or checking patient booking eligibility when signed in).
- **Expected Features & Notes:** Uses `service-catalog` (`GET /api/services/:id`) and `bookings` (`POST /api/bookings`). Server Component fetches metadata/details while booking trigger/form mounts in a leaf Client Component.

### `/providers/[providerId]` — Public Provider Profile
- **Purpose:** Displays the public clinical profile of an approved healthcare provider so patients can verify background and published services.
- **Main Responsibilities:**
  - Present provider name, portrait, bio, clinical specialty, years of experience, coverage areas, and aggregate rating summary.
  - List active published services offered by the provider.
  - Strictly omit private documents, internal verification notes, and contact PII.
- **Expected Features & Notes:** Uses `providers` (`GET /api/providers/:id`). No `/providers` directory route is planned because `apps/client/api` intentionally only exposes individual approved profile lookup (`GET /api/providers/:id`). Uses RSC + dynamic `generateMetadata`.

---

## 3. Authentication Routes (`(auth)`)

### `/login` — Sign In Page
- **Purpose:** Authenticates existing Patients and Healthcare Providers into their respective workspaces.
- **Main Responsibilities:**
  - Render accessible email/password form and optional Google Sign-In trigger.
  - Surface verification-required redirects to `/verify` when an account is unverified.
  - Persist client session tokens via auth layer and redirect to `/patient/dashboard` or `/provider/dashboard` based on role.
- **Expected Features:** `auth` (`LoginForm`, `/api/auth/login`, `/api/auth/google`, `/api/auth/me`, `/api/auth/refresh`).

### `/register` — Account Registration Page
- **Purpose:** Enables new users to create a Patient or Healthcare Provider account.
- **Main Responsibilities:**
  - Provide explicit role selector (`patient` or `provider`).
  - Enforce client-side email and password policy checks matching backend requirements (>= 8 chars, uppercase, lowercase, digit).
  - Support Google Sign-Up with role assignment or transition email sign-ups to `/verify`.
- **Expected Features:** `auth` (`RegisterForm`, `/api/auth/register`, `/api/auth/google`).

### `/verify` — Email OTP Verification Page
- **Purpose:** Verifies a user's email ownership via a 6-digit One-Time Password before activation.
- **Main Responsibilities:**
  - Collect registered email and 6-digit OTP input (`OtpInput`).
  - Provide cooldown-aware OTP resend controls and display attempt/error feedback.
  - Route verified accounts smoothly onward to `/login`.
- **Expected Features:** `auth` (`VerifyOtpForm`, `/api/auth/verify-email` / `/api/auth/otp/verify`, `/api/auth/send-verification-otp` / `/api/auth/otp/request`). Can optionally support reset-OTP confirmation before transitioning to `/reset-password`.

### `/forgot-password` — Forgot Password Request Page
- **Purpose:** Initiates password recovery by sending a 6-digit reset OTP to a registered user's email.
- **Main Responsibilities:**
  - Validate email format and submit the reset request.
  - Enforce cooldown feedback to prevent repeat submissions.
  - Advance user into the reset OTP/password completion flow (`/verify` or `/reset-password`).
- **Expected Features:** `auth` (`ForgotPasswordForm`, `/api/auth/forgot-password`).

### `/reset-password` — Reset Password Page
- **Purpose:** Completes password recovery by validating the reset OTP/token and saving a new password.
- **Main Responsibilities:**
  - Exchange 6-digit reset OTP (`email`, `code`) for a short-lived `resetToken` if not already verified.
  - Validate matching strong `newPassword`, submit update, and redirect to `/login`.
- **Expected Features:** `auth` (`ResetPasswordForm`, `/api/auth/verify-password-reset`, `/api/auth/reset-password`).

---

## 4. Patient Routes (`(patient)/patient/`)

### `/patient/dashboard` — Patient Dashboard
- **Purpose:** Summarizes the patient's care readiness, active open requests, upcoming visits, and unread alerts.
- **Main Responsibilities:**
  - Display profile completeness & identity verification status banner (`identityStatus`, `bookingEligible`).
  - Offer quick CTAs to post a custom request (`/patient/requests/new`) or browse published services (`/services`).
  - Surface counts and previews of active requests with pending offers, upcoming bookings, and recent notifications.
- **Expected Features:** Aggregates summary queries across `patient-profile`, `service-requests`, `bookings`, and `notifications`.

### `/patient/requests` — Patient Service Requests List
- **Purpose:** Displays all custom home-care service requests posted by the patient.
- **Main Responsibilities:**
  - List requests with catalog service title, schedule window, status badge (`open`, `assigned`, `cancelled`, `expired`), and `offersCount`.
  - Support status filtering, pagination, quick request creation link, and navigation to `/patient/requests/[requestId]`.
- **Expected Features:** `service-requests` (`GET /api/requests`; legacy `/api/service-requests/my-requests` excluded unless compatibility is requested).

### `/patient/requests/new` — Create New Service Request
- **Purpose:** Allows an authenticated patient to publish a custom open care request for eligible providers to apply to.
- **Main Responsibilities:**
  - Load active clinical professions and catalog service types (`Nurse` / `Physical Therapist` items).
  - Pre-fill saved location where available and warn clearly when profile is incomplete (`PROFILE_INCOMPLETE`).
  - Validate care description, service address (`governorate`, `city`, `street`), preferred time (`>= 2h` ahead), and optional EGP budget before submission.
- **Expected Features:** `service-requests` (`CreateServiceRequestForm`, `/api/catalog/*`, `/api/patient/profile`, `POST /api/requests`).

### `/patient/requests/[requestId]` — Request Details & Incoming Offers
- **Purpose:** Displays a specific care request and incoming provider offers so the patient can compare and accept one practitioner.
- **Main Responsibilities:**
  - Show request clinical details, address, budget, and expiry/status.
  - Compare incoming provider offers (rating, years of experience, EGP `price`, proposed `availableAt`, duration, message).
  - Allow accepting a single offer (atomically creating a confirmed booking and marking request `assigned`) or cancelling an open request with reason.
- **Expected Features:** `service-requests` (`/api/requests/:id`, `PATCH /api/requests/:id/cancel`, `POST /api/requests/:id/offers/:offerId/accept`).

### `/patient/bookings` — Patient Bookings List
- **Purpose:** Displays the patient's scheduled, active, completed, and cancelled home-visit bookings.
- **Main Responsibilities:**
  - Filter bookings by status (`pending_provider`, `confirmed`, `upcoming`, `in_progress`, `completed`, `cancelled`, `provider_rejected`) with pagination.
  - Display provider summary, service name, scheduled timestamp, EGP price snapshot, and link to `[bookingId]`.
- **Expected Features:** `bookings` (`GET /api/bookings`).

### `/patient/bookings/[bookingId]` — Patient Booking Details
- **Purpose:** Shows full appointment details and interactive lifecycle actions for a single patient booking.
- **Main Responsibilities:**
  - Display practitioner card, home-visit address, scheduled time, price, and status timeline.
  - Handle pending provider reschedule proposals (`accept`, `decline`, `cancel` via `TimeProposalBanner`).
  - Provide cancellation dialog with required reason and post-completion 1–5 star rating/review submission.
  - Link to booking chat once backend chat endpoints are implemented.
- **Expected Features:** `bookings` (`/api/bookings/:id`, `/cancel`, `/time-proposal`, `/rating`).

### `/patient/chat/[conversationId]` — Patient Booking Chat *(Pending Backend Contract)*
- **Purpose:** Provides a booking-scoped conversation thread between the patient and their assigned healthcare provider.
- **Main Responsibilities:**
  - Display provider header, booking reference context, chronological messages, and accessible message composer.
- **Expected Features & Contract Status:** **PENDING BACKEND ENDPOINTS.** Verified audit of `apps/client/api` shows no chat, message, or WebSocket endpoints exist yet; do not invent endpoints or mock threads. Implementation of `chat` feature stays paused until backend conversation routes are defined.

### `/patient/notifications` — Patient Notifications
- **Purpose:** Presents the patient's chronological feed of offer, booking, reschedule, and identity verification alerts.
- **Main Responsibilities:**
  - Paginated unread/read list, unread counter badge synchronization, single mark-as-read, mark-all-as-read, and deep links to requests/bookings.
- **Expected Features:** `notifications` (`/api/notifications`, `/:id/read`, `/read-all`).

### `/patient/profile` — Patient Profile & Identity Verification
- **Purpose:** Enables patients to maintain personal data, home address, health notes, and identity verification documents.
- **Main Responsibilities:**
  - Manage `fullName`, `dateOfBirth` (`>= 16` years), `gender`, Egyptian `location`, and `healthInfo`.
  - Enforce identity lock UX once `identityStatus === "verified"` (`PROFILE_LOCKED` protects `fullName`/`dateOfBirth`).
  - Guide required document uploads (`profile_photo`, `national_id_front`, `national_id_back`, `proof_of_address`) and submit verification (`idDocumentUrl`, `selfieUrl`).
- **Expected Features:** `patient-profile` (`/api/patient/profile`, `/api/patient/verification`, `/api/documents/*`).

---

## 5. Provider Routes (`(provider)/provider/`)

### `/provider/dashboard` — Provider Clinical Dashboard
- **Purpose:** Gives Healthcare Providers an operational home view of onboarding status, matching open requests, upcoming visits, and published services.
- **Main Responsibilities:**
  - Show onboarding/approval readiness banner (`draft`, `submitted`, `under_review`, `interview_required`, `approved`, `rejected`).
  - Highlight open marketplace requests in the provider's coverage areas, active bookings needing accept/start/complete actions, published service count, and unread alerts.
  - Strictly omit wallet balances, ledger entries, commissions, and top-up calls.
- **Expected Features:** Summarizes data from `provider-profile`, `applications`, `bookings`, `service-catalog`, and `notifications`.

### `/provider/applications` — Open Requests & Sent Offers
- **Purpose:** Lets approved providers discover eligible incoming patient care requests and track their submitted offers.
- **Main Responsibilities:**
  - Filter anonymized incoming requests matching the provider's area (`governorate`, `city`), schedule, and specialty.
  - List submitted offers (`sent`, `accepted`, `rejected`, `withdrawn`) with quick withdraw action on pending `sent` offers.
  - Link into `[applicationId]` for full details and offer submission.
- **Expected Features:** `applications` (`/api/provider/requests`, `/api/provider/offers`, `PATCH /api/provider/offers/:id/withdraw`). Note: credential onboarding sits on `/provider/profile`, while this route manages marketplace request applications/offers.

### `/provider/applications/[applicationId]` — Request Detail & Offer Proposal
- **Purpose:** Displays a single patient request or offer thread so the provider can submit, inspect, or withdraw a care proposal.
- **Main Responsibilities:**
  - Display anonymized patient request specs (full street address masked until offer accepted), catalog pricing limits, and existing `myOffer` state.
  - Provide proposal form (`price` in EGP, `availableAt` respecting `>= 2h` lead time, `durationMinutes`, `message`) and withdrawal control.
- **Expected Features:** `applications` (`GET /api/provider/requests/:id`, `POST /api/provider/requests/:id/offers`, `PATCH /api/provider/offers/:id/withdraw`).

### `/provider/bookings` — Provider Assigned Bookings List
- **Purpose:** Lists all home-visit bookings assigned to the provider across pending, confirmed, active, and completed states.
- **Main Responsibilities:**
  - Filter bookings by lifecycle state and inspect patient details (`fullName`, `gender`, `dateOfBirth`, `location`, `healthInfo`), service, time, and EGP snapshot.
  - Trigger quick booking lifecycle actions or navigate into `[bookingId]`.
- **Expected Features:** `bookings` (`GET /api/provider/bookings`).

### `/provider/bookings/[bookingId]` — Provider Booking Details *(Contract Gap Noted)*
- **Purpose:** Displays full visit details and clinical workflow actions for an assigned booking.
- **Main Responsibilities:**
  - Render patient info, exact visit address, schedule, clinical notes, and action controls (`accept`, `reject`, `propose-time`, `start`, `complete`, `cancel`), plus chat link once chat exists.
- **Expected Features & Contract Gap:** Lifecycle mutations (`accept`, `reject`, `start`, `complete`, `cancel`, `propose-time`) exist in `provider.routes.js`, **but `apps/client/api` lacks a single-booking GET endpoint for providers** (`GET /api/bookings/:id` enforces `patient` role only, and `provider.routes.js` only provides `GET /api/provider/bookings` list). Before building this detail route, resolve the backend read contract (`GET /api/provider/bookings/:id` or dual-role read) or hydrate via bookings list lookup.

### `/provider/chat/[conversationId]` — Provider Booking Chat *(Pending Backend Contract)*
- **Purpose:** Provides a booking-scoped conversation thread between the healthcare provider and patient.
- **Main Responsibilities:**
  - Show patient & appointment context, chronological message history, and accessible reply composer.
- **Expected Features & Contract Status:** **PENDING BACKEND ENDPOINTS.** Same blocker as `/patient/chat/[conversationId]`; waits for Client Backend conversation endpoints.

### `/provider/services` — Provider Catalog Access & Service Management
- **Purpose:** Allows approved providers to request catalog access, monitor skill assessments, edit pricing/descriptions, and publish/unpublish services.
- **Main Responsibilities:**
  - Browse available catalog services tied to the provider's profession and submit access requests (`{ catalogIds }`).
  - Track clinical assessment progress (`requested`, `in_assessment`, `approved`, `rejected`) cleanly without internal admin notes.
  - Configure approved service cards (description, EGP `price` within catalog bounds, `durationMinutes`) and toggle `publish` / `unpublish`.
- **Expected Features:** `service-catalog` (`/api/provider/services/*`, `/api/provider/service-requests`, `/api/provider/assessments`).

### `/provider/notifications` — Provider Notifications
- **Purpose:** Displays chronological alerts for onboarding reviews, skill assessments, direct booking requests, accepted offers, and cancellations.
- **Main Responsibilities:**
  - Paginated read/unread feed with mark-read and mark-all-read controls plus deep links, obeying privacy rules (no internal staff names or internal notes).
- **Expected Features:** `notifications` (`/api/notifications`, `/:id/read`, `/read-all`).

### `/provider/profile` — Provider Profile, Availability, Documents & Onboarding
- **Purpose:** Consolidates Provider clinical profile, geographic service areas, weekly availability, credential documents, and onboarding application tracking.
- **Main Responsibilities:**
  - Edit `fullName`, `photoUrl`, `bio`, `yearsOfExperience`, `professionId` (locked post-booking/request via `PROFESSION_LOCKED`), `education`, `certifications`, `serviceArea`, and weekly `availability`.
  - Upload and inspect mandatory/optional credentials (MOHP practice license, syndicate card, BLS, National ID, certificates) using R2/local upload pipelines.
  - Manage onboarding application lifecycle (`draft`, `submitted`, `under_review`, `interview_required`, `approved`, `rejected`).
- **Expected Features:** `provider-profile` (`/api/provider/profile`, `/api/provider/application/*`, `/api/documents/*`, `/api/provider/documents`). Keeps all onboarding/availability/credentials under `/provider/profile` cleanly without fragmented extra routes.
