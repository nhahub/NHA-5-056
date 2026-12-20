# Literal state declarations

Enums and named constant arrays extracted from source. These are not complete transition matrices; services enforce transitions and ownership.

## ProviderApplication

`apps/client/api/src/models/ProviderApplication.js`

```js
enum: [
        "draft",
        "submitted",
        "under_review",
        "interview_required",
        "approved",
        "rejected"
      ]
```

## ServiceAccess

`apps/client/api/src/models/ServiceAccess.js`

```js
const SERVICE_APPLICATION_STATUSES = [
  "draft",
  "new",
  "submitted",
  "under_review",
  "action_required",
  "resubmitted_pending_review",
  "requirements_incomplete",
  "assessment_pending",
  "assessment_scheduled",
  "assessment_in_progress",
  "passed",
  "failed",
  "approved",
  "rejected",
  "revoked"
]
const LEGACY_STATUSES = ["requested", "in_assessment", "not_requested"]
enum: ["provider", "admin", "system"]
enum: [...SERVICE_APPLICATION_STATUSES, ...LEGACY_STATUSES]
```

## Booking

`apps/client/api/src/models/Booking.js`

```js
const BOOKING_STATUSES = [
  "pending_provider",
  "pending_payment",
  "confirmed",
  "upcoming",
  "provider_on_the_way",
  "arrived",
  "in_progress",
  "completed",
  "provider_rejected",
  "cancelled"
]
enum: ["service", "request", "direct", null]
enum: ["home_visit", null]
enum: ["cash", "visa_simulation", null]
enum: ["unpaid", "paid_cash", "paid_simulation", "refunded_simulation"]
enum: ["direct", "from_offer", "direct_request"]
enum: ["patient", "provider", "admin", "system", null]
enum: ["patient", "provider", "system"]
```

## PatientRequest

`apps/client/api/src/models/PatientRequest.js`

```js
const REQUEST_TYPES = ["public", "direct"]
const REQUEST_MARKETPLACE_STATUSES = [
  "open",
  "assigned",
  "cancelled",
  "expired",
  "declined"
]
enum: ["Point"]
enum: ["accepted", "declined", "countered", null]
```

## Offer

`apps/client/api/src/models/Offer.js`

```js
const OFFER_STATUSES = [
  "sent",
  "accepted",
  "rejected",
  "withdrawn",
  "locked",
  "closed"
]
enum: ["offer", "counter"]
```

## PatientVerification

`apps/client/api/src/models/PatientVerification.js`

```js
enum: ["pending", "verified", "rejected"]
enum: ['idDocument','idBackDocument','selfie']
enum: [1, 2]
enum: ['queued','processing','completed','unavailable']
```

## SimulationTransaction

`apps/client/api/src/models/SimulationTransaction.js`

```js
enum: ['payment','settlement','refund','withdrawal']
enum: ['success','declined','insufficient_funds','expired_card']
```

## PracticalExam

`apps/client/api/src/models/PracticalExam.js`

```js
enum: ["online", "offline"]
enum: ["pending", "approved", "declined"]
enum: ["online", "offline"]
enum: ["scheduled", "confirmed", "completed", "cancelled", "rescheduled", "absent"]
enum: ["pending", "passed", "failed", "absent"]
```

## PatientCaptureSession

`apps/client/api/src/models/PatientCaptureSession.js`

```js
enum: ['open', 'completed', 'cancelled']
```
