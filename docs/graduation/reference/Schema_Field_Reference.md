# Schema field and constraint reference

Literal source excerpts; nested context and multiline enum values require the original file. This is not a persisted Atlas inspection.

## adminNotificationModel — Admin

Source: `apps/admin/api/src/models/adminNotificationModel.js`

Declared model(s): AdminNotification; explicit collection: Mongoose naming / see source; refs: ProviderProfile, ProviderServiceAccess, ServiceCatalog, Staff

```js
   8 | staffId: { type: mongoose.Schema.Types.ObjectId, ref: 'Staff', default: null },
   9 | permission: { type: String, trim: true, default: 'services' },
  10 | type: { type: String, required: true, trim: true },
  11 | title: { type: String, required: true, trim: true },
  12 | titleAr: { type: String, trim: true },
  13 | body: { type: String, required: true, trim: true },
  14 | bodyAr: { type: String, trim: true },
  15 | entityType: { type: String, trim: true, default: 'service_access' },
  16 | entityId: { type: mongoose.Schema.Types.ObjectId, default: null },
  17 | applicationId: { type: mongoose.Schema.Types.ObjectId, ref: 'ProviderServiceAccess', default: null },
  18 | providerId: { type: mongoose.Schema.Types.ObjectId, ref: 'ProviderProfile', default: null },
  19 | catalogId: { type: mongoose.Schema.Types.ObjectId, ref: 'ServiceCatalog', default: null },
  20 | link: { type: String, trim: true },
  21 | metadata: { type: mongoose.Schema.Types.Mixed },
  22 | eventKey: { type: String, trim: true },
  23 | isRead: { type: Boolean, default: false },
  24 | readAt: { type: Date, default: null },
  25 | readBy: { type: [mongoose.Schema.Types.ObjectId], ref: 'Staff', default: [] },
  33 | adminNotificationSchema.index({ eventKey: 1 }, { unique: true, sparse: true });
```

Explicit index registrations:

- `30: { createdAt: -1 });`
- `31: { permission: 1, isRead: 1, createdAt: -1 });`
- `32: { permission: 1, staffId: 1, createdAt: -1 });`
- `33: { eventKey: 1 }, { unique: true, sparse: true });`

## adminRateCounterModel — Admin

Source: `apps/admin/api/src/models/adminRateCounterModel.js`

Declared model(s): AdminRateCounter; explicit collection: Mongoose naming / see source; refs: none found literally

```js
   6 | _id: { type: String, required: true },
   7 | count: { type: Number, required: true },
   8 | generation: { type: String, required: true },
   9 | expiresAt: { type: Date, required: true },
  10 | observedAt: { type: Date, required: true },
```

Explicit index registrations:

- `12: { expiresAt: 1 }, { expireAfterSeconds: 0 });`

## auditLogModel — Admin

Source: `apps/admin/api/src/models/auditLogModel.js`

Declared model(s): AuditLog; explicit collection: Mongoose naming / see source; refs: Staff

```js
   9 | action: { type: String, enum: AUDIT_ACTIONS, required: true },
  10 | actor: { type: mongoose.Schema.Types.ObjectId, ref: 'Staff' }, // who did it (empty for a failed login)
  14 | type: mongoose.Schema.Types.ObjectId,
  15 | ref: function () {
  19 | targetModel: { type: String, enum: AUDIT_TARGET_MODELS },
  25 | permissions: { type: [String], default: undefined },
  26 | previousPermissions: { type: [String], default: undefined },
  29 | fields: { type: [String], default: undefined }, // changed field names only, never profile values
```

Explicit index registrations:

- `55: { createdAt: -1 });`
- `56: { actor: 1, createdAt: -1 }); // "my latest actions" (dashboard) and the actor filter`

## bankTopupModel — Admin

Source: `apps/admin/api/src/models/bankTopupModel.js`

Declared model(s): BankTopup; explicit collection: Mongoose naming / see source; refs: ProviderProfile, Staff

```js
  11 | providerId: { type: mongoose.Schema.Types.ObjectId, ref: 'ProviderProfile', required: true },
  13 | type: Number,
  14 | required: true,
  15 | min: [MONEY.minTopup, `amount is in piastres: at least ${MONEY.minTopup} (200 EGP)`],
  19 | type: String,
  20 | required: true,
  25 | type: String,
  26 | enum: { values: TOPUP_STATUSES, message: 'Invalid top-up status' },
  27 | required: true,
  28 | default: 'pending',
  30 | rejectionReason: { type: String, trim: true, maxlength: 500 },
  31 | recordedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Staff' },
  37 | bankTopupSchema.index({ transferReference: 1 }, { unique: true });
```

Explicit index registrations:

- `37: { transferReference: 1 }, { unique: true });`
- `38: { status: 1, createdAt: 1 });`
- `39: { providerId: 1, createdAt: -1 });`

## bookingModel — Admin

Source: `apps/admin/api/src/models/bookingModel.js`

Declared model(s): Booking; explicit collection: Mongoose naming / see source; refs: PatientProfile, ProviderProfile, Service, ServiceCatalog

```js
  12 | patientId: { type: mongoose.Schema.Types.ObjectId, ref: 'PatientProfile', required: true },
  13 | providerId: { type: mongoose.Schema.Types.ObjectId, ref: 'ProviderProfile', required: true },
  14 | source: { type: String, enum: enumOf(BOOKING_SOURCES, 'booking source'), required: true },
  15 | serviceId: { type: mongoose.Schema.Types.ObjectId, ref: 'Service' }, // when source is service
  18 | catalogId: { type: mongoose.Schema.Types.ObjectId, ref: 'ServiceCatalog', required: true },
  19 | deliveryMode: { type: String, enum: enumOf(DELIVERY_MODES, 'delivery mode'), required: true },
  20 | price: { type: Number, required: true }, // EGP snapshot at booking time
  21 | address: { type: String, required: true, select: false }, // never returned by the Admin API
  22 | scheduledAt: { type: Date, required: true },
  23 | durationMinutes: { type: Number, required: true },
  24 | status: { type: String, enum: enumOf(BOOKING_STATUSES, 'booking status'), required: true },
  25 | paymentMethod: { type: String, enum: enumOf(PAYMENT_METHODS, 'payment method'), required: true },
  26 | paymentStatus: { type: String, enum: enumOf(PAYMENT_STATUSES, 'payment status'), required: true },
  27 | cancelledBy: { type: String, enum: enumOf(CANCELLED_BY, 'cancelledBy') },
```

Explicit index registrations:

- `41: { status: 1, scheduledAt: -1 });`
- `42: { providerId: 1, scheduledAt: -1 });`
- `43: { patientId: 1, scheduledAt: -1 });`
- `44: { createdAt: -1 });`

## examAttemptModel — Admin

Source: `apps/admin/api/src/models/examAttemptModel.js`

Declared model(s): ExamAttempt; explicit collection: Mongoose naming / see source; refs: OnlineExam, ProviderProfile, ProviderServiceAccess, Staff

```js
   9 | questionId: { type: mongoose.Schema.Types.ObjectId, required: true },
  10 | optionId: { type: mongoose.Schema.Types.ObjectId },
  11 | selectedOptionIds: { type: [mongoose.Schema.Types.ObjectId], default: undefined },
  12 | boolValue: { type: Boolean },
  13 | text: { type: String, trim: true, maxlength: 5000 },
  14 | isCorrect: { type: Boolean, default: null },
  15 | pointsAwarded: { type: Number, min: 0, default: null },
  16 | maxPoints: { type: Number, min: 0 },
  17 | needsManualGrading: { type: Boolean, default: false },
  18 | feedback: { type: String, trim: true, maxlength: 1000 },
  25 | questionId: { type: mongoose.Schema.Types.ObjectId, required: true },
  26 | optionIds: { type: [mongoose.Schema.Types.ObjectId], default: [] },
  33 | examId: { type: mongoose.Schema.Types.ObjectId, ref: 'OnlineExam', required: true },
  34 | serviceAccessId: { type: mongoose.Schema.Types.ObjectId, ref: 'ProviderServiceAccess', required: true },
  35 | providerId: { type: mongoose.Schema.Types.ObjectId, ref: 'ProviderProfile', required: true },
  36 | attemptNumber: { type: Number, required: true, min: 1 },
  37 | status: { type: String, enum: ATTEMPT_STATUSES, required: true, default: 'in_progress' },
  38 | startedAt: { type: Date, required: true },
  39 | expiresAt: { type: Date, required: true },
  41 | isExpired: { type: Boolean, default: false },
  43 | gradedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Staff' },
  44 | graderNotes: { type: String, trim: true, maxlength: 2000 },
  45 | resultsReleased: { type: Boolean, default: true },
  47 | releasedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Staff' },
  48 | questionOrder: { type: [mongoose.Schema.Types.ObjectId], default: undefined },
  49 | optionOrders: { type: [optionOrderSchema], default: undefined },
  50 | answers: { type: [answerSchema], default: [] },
  51 | autoPoints: { type: Number, min: 0 },
  52 | manualPoints: { type: Number, min: 0 },
  53 | totalPoints: { type: Number, min: 0 },
  54 | scorePercent: { type: Number, min: 0, max: 100 },
  55 | passed: { type: Boolean, default: null },
  60 | examAttemptSchema.index({ serviceAccessId: 1, attemptNumber: 1 }, { unique: true });
  64 | { unique: true, partialFilterExpression: { status: 'in_progress' }, name: 'one_open_attempt_per_application' }
```

Explicit index registrations:

- `60: { serviceAccessId: 1, attemptNumber: 1 }, { unique: true });`
- `62: `
- `66: { examId: 1, status: 1 });`
- `67: { status: 1, submittedAt: 1 });`

## interviewModel — Admin

Source: `apps/admin/api/src/models/interviewModel.js`

Declared model(s): Interview; explicit collection: Mongoose naming / see source; refs: ProviderApplication, ProviderProfile, Staff

```js
  10 | reason: { type: String, trim: true, minlength: 5, maxlength: 500, required: true },
  11 | preferredTimes: { type: String, trim: true, maxlength: 300 },
  12 | requestedAt: { type: Date, required: true },
  13 | status: { type: String, enum: RESCHEDULE_STATUSES, default: 'pending' },
  15 | decisionNote: { type: String, trim: true, maxlength: 500 },
  22 | applicationId: { type: mongoose.Schema.Types.ObjectId, ref: 'ProviderApplication', required: true },
  23 | providerId: { type: mongoose.Schema.Types.ObjectId, ref: 'ProviderProfile' },
  25 | type: String,
  26 | enum: { values: ASSESSMENT_TYPES, message: 'interviewType must be online or offline' },
  27 | required: true,
  29 | scheduledAt: { type: Date, required: true },
  30 | durationMinutes: { type: Number, min: 10, max: 240 },
  31 | meetingUrl: { type: String, trim: true }, // https link, required when online
  32 | location: { type: String, trim: true, minlength: 3, maxlength: 300 }, // required when offline
  33 | description: { type: String, trim: true, maxlength: 1000 }, // instructions the provider reads
  34 | interviewerName: { type: String, trim: true, maxlength: 100 },
  36 | type: String,
  37 | enum: { values: ASSESSMENT_STATUSES, message: 'Invalid interview status' },
  38 | required: true,
  39 | default: 'scheduled',
  42 | type: String,
  43 | enum: { values: ASSESSMENT_RESULTS, message: 'Invalid interview result' },
  44 | required: true,
  45 | default: 'pending', // set once, when completed (or absent)
  47 | notes: { type: String, trim: true, maxlength: 2000 }, // staff only
  49 | rescheduleRequest: { type: rescheduleRequestSchema, default: undefined },
  50 | reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Staff' }, // the last staff who changed it
```

Explicit index registrations:

- `55: { applicationId: 1 });`
- `56: { status: 1, scheduledAt: 1 });`

## ledgerEntryModel — Admin

Source: `apps/admin/api/src/models/ledgerEntryModel.js`

Declared model(s): LedgerEntry; explicit collection: Mongoose naming / see source; refs: ProviderProfile, Staff

```js
  13 | providerId: { type: mongoose.Schema.Types.ObjectId, ref: 'ProviderProfile', required: true },
  14 | type: { type: String, enum: { values: LEDGER_TYPES, message: 'Invalid ledger entry type' }, required: true },
  17 | type: Number,
  18 | required: true,
  21 | balanceAfter: { type: Number, required: true, validate: integer('balanceAfter') }, // from the $inc result
  23 | reason: { type: String, trim: true, minlength: 5, maxlength: 300 }, // required for an adjustment
  24 | createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Staff' }, // empty for entries made by the system
  26 | idempotencyKey: { type: String, required: true },
  27 | meta: { type: new mongoose.Schema({ bookingPrice: Number, rate: Number }, { _id: false }) }, // commission only
  32 | ledgerEntrySchema.index({ idempotencyKey: 1 }, { unique: true });
  34 | ledgerEntrySchema.index({ type: 1, createdAt: -1 });
```

Explicit index registrations:

- `32: { idempotencyKey: 1 }, { unique: true });`
- `33: { providerId: 1, createdAt: -1 });`
- `34: { type: 1, createdAt: -1 });`

## mfaCredentialModel — Admin

Source: `apps/admin/api/src/models/mfaCredentialModel.js`

Declared model(s): MfaCredential; explicit collection: Mongoose naming / see source; refs: Staff

```js
   9 | staff: { type: mongoose.Schema.Types.ObjectId, ref: 'Staff', required: true, unique: true },
  10 | secret: { type: String, select: false }, // the active secret, encrypted
  11 | pendingSecret: { type: String, select: false }, // a new secret waiting for its first code (setup)
  15 | lastUsedStep: { type: Number, default: 0 },
  16 | recoveryCodeHashes: { type: [String], select: false, default: [] },
  17 | failedAttempts: { type: Number, default: 0 }, // wrong codes in a row
```

Explicit index registrations:



## notificationModel — Admin

Source: `apps/admin/api/src/models/notificationModel.js`

Declared model(s): Notification; explicit collection: Mongoose naming / see source; refs: User

```js
   9 | userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true }, // the recipient
  10 | type: { type: String, enum: NOTIFICATION_TYPES, required: true },
  11 | title: { type: String, required: true, maxlength: 140 },
  12 | body: { type: String, required: true, maxlength: 500 },
  13 | titleEn: { type: String, trim: true, maxlength: 140 },
  14 | bodyEn: { type: String, trim: true, maxlength: 500 },
  15 | entityType: { type: String, enum: NOTIFICATION_ENTITY_TYPES },
  24 | notificationSchema.index({ eventKey: 1 }, { unique: true, partialFilterExpression: { eventKey: { $type: 'string' } } });
```

Explicit index registrations:

- `23: { userId: 1, readAt: 1, createdAt: -1 });`
- `24: { eventKey: 1 }, { unique: true, partialFilterExpression: { eventKey: { $type: 'string' } } });`

## offerModel — Admin

Source: `apps/admin/api/src/models/offerModel.js`

Declared model(s): Offer; explicit collection: Mongoose naming / see source; refs: PatientRequest, ProviderProfile

```js
   9 | requestId: { type: mongoose.Schema.Types.ObjectId, ref: 'PatientRequest' },
  10 | providerId: { type: mongoose.Schema.Types.ObjectId, ref: 'ProviderProfile' },
  11 | kind: { type: String, enum: OFFER_KINDS },
  16 | status: { type: String, enum: OFFER_STATUSES },
```

Explicit index registrations:



## onlineExamModel — Admin

Source: `apps/admin/api/src/models/onlineExamModel.js`

Declared model(s): OnlineExam; explicit collection: Mongoose naming / see source; refs: QuestionBank, ServiceCatalog, ServiceCategory, Staff

```js
  12 | text: { type: String, required: true, trim: true, minlength: 1, maxlength: 300 },
  13 | textEn: { type: String, trim: true, maxlength: 300 },
  14 | textAr: { type: String, trim: true, maxlength: 300 },
  18 | type: { type: String, enum: { values: QUESTION_TYPES, message: 'Invalid question type' }, required: true },
  19 | text: { type: String, required: true, trim: true, minlength: 3, maxlength: 2000 },
  20 | textEn: { type: String, trim: true, maxlength: 2000 },
  21 | textAr: { type: String, trim: true, maxlength: 2000 },
  22 | explanationEn: { type: String, trim: true, maxlength: 1000 },
  23 | explanationAr: { type: String, trim: true, maxlength: 1000 },
  24 | isRequired: { type: Boolean, default: true },
  25 | bankQuestionId: { type: mongoose.Schema.Types.ObjectId, ref: 'QuestionBank' },
  26 | options: { type: [optionSchema], default: undefined }, // mcq / multi_select: 2 to 6
  27 | correctOptionId: { type: mongoose.Schema.Types.ObjectId }, // mcq
  28 | correctOptionIds: { type: [mongoose.Schema.Types.ObjectId], default: undefined }, // multi_select
  29 | correctBoolean: { type: Boolean }, // true_false
  30 | points: { type: Number, required: true, min: 1, max: 100 },
  31 | order: { type: Number, min: 0, default: 0 },
  36 | code: { type: String, trim: true, uppercase: true, maxlength: 40 },
  37 | title: { type: String, required: true, trim: true, minlength: 3, maxlength: 150 },
  38 | titleEn: { type: String, trim: true, maxlength: 150 },
  39 | titleAr: { type: String, trim: true, maxlength: 150 },
  40 | descriptionEn: { type: String, trim: true, maxlength: 1500 },
  41 | descriptionAr: { type: String, trim: true, maxlength: 1500 },
  42 | categoryId: { type: mongoose.Schema.Types.ObjectId, ref: 'ServiceCategory' },
  43 | catalogId: { type: mongoose.Schema.Types.ObjectId, ref: 'ServiceCatalog' },
  44 | instructions: { type: String, trim: true, maxlength: 3000 },
  45 | instructionsEn: { type: String, trim: true, maxlength: 3000 },
  46 | instructionsAr: { type: String, trim: true, maxlength: 3000 },
  47 | durationMinutes: { type: Number, required: true, min: 5, max: 300 },
  48 | passingScore: { type: Number, required: true, min: 1, max: 100 }, // percent of the total points
  49 | maxAttempts: { type: Number, required: true, min: 1, max: 10, default: 1 },
  50 | randomizeQuestions: { type: Boolean, default: false },
  51 | randomizeAnswers: { type: Boolean, default: false },
  52 | showResultsPolicy: { type: String, enum: { values: SHOW_RESULTS_POLICIES, message: 'Invalid showResultsPolicy' }, default: 'immediate' },
  53 | showCorrectAnswersAfterGrading: { type: Boolean, default: false },
  54 | timezone: { type: String, trim: true, default: 'Africa/Cairo', maxlength: 60 },
  57 | status: { type: String, enum: { values: ONLINE_EXAM_STATUSES, message: 'Invalid exam status' }, default: 'draft' },
  58 | questions: { type: [questionSchema], default: [] },
  60 | createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Staff' },
  61 | updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Staff' },
  66 | onlineExamSchema.index({ code: 1 }, { unique: true, partialFilterExpression: { code: { $type: 'string' } } });
```

Explicit index registrations:

- `66: { code: 1 }, { unique: true, partialFilterExpression: { code: { $type: 'string' } } });`
- `67: { catalogId: 1, status: 1 });`
- `68: { categoryId: 1, status: 1 });`
- `69: { status: 1, updatedAt: -1 });`

## patientProfileModel — Admin

Source: `apps/admin/api/src/models/patientProfileModel.js`

Declared model(s): PatientProfile; explicit collection: Mongoose naming / see source; refs: User

```js
  14 | careNeeds: { type: [String], default: undefined },
  15 | conditions: { type: [String], default: undefined },
  16 | chronicDiseases: { type: [String], default: undefined },
  19 | surgeries: { type: [String], default: undefined },
  20 | allergies: { type: [String], default: undefined },
  21 | medications: { type: [String], default: undefined },
  41 | userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  42 | fullName: { type: String, trim: true, minlength: 2, maxlength: 80 }, // locked after identity is verified
  44 | type: Date,
  47 | gender: { type: String, enum: { values: GENDERS, message: 'Invalid gender' } },
  48 | photoKey: { type: String, select: false }, // the profile picture in R2 (uploaded by the Client API)
  62 | type: { type: String, enum: ['Point'] },
  63 | coordinates: { type: [Number], default: undefined }, // [longitude, latitude]
  67 | healthInfo: { type: healthInfoSchema, select: false },
  70 | verificationRevision: { type: Number, default: 0 },
  72 | type: String,
  73 | enum: { values: IDENTITY_STATUSES, message: 'Invalid identity status' },
  74 | required: true,
  75 | default: 'none',
  81 | patientProfileSchema.index({ userId: 1 }, { unique: true });
```

Explicit index registrations:

- `81: { userId: 1 }, { unique: true });`
- `82: { identityStatus: 1, createdAt: -1 });`

## patientRequestModel — Admin

Source: `apps/admin/api/src/models/patientRequestModel.js`

Declared model(s): PatientRequest; explicit collection: Mongoose naming / see source; refs: Booking, Offer, PatientProfile, ProviderProfile, ServiceCatalog

```js
   9 | patientId: { type: mongoose.Schema.Types.ObjectId, ref: 'PatientProfile' },
  10 | patientUserId: { type: mongoose.Schema.Types.ObjectId },
  11 | catalogId: { type: mongoose.Schema.Types.ObjectId, ref: 'ServiceCatalog' },
  12 | type: { type: String, enum: REQUEST_TYPES },
  13 | targetProviderId: { type: mongoose.Schema.Types.ObjectId, ref: 'ProviderProfile' },
  27 | status: { type: String, enum: REQUEST_STATUSES },
  36 | assignedOfferId: { type: mongoose.Schema.Types.ObjectId, ref: 'Offer' },
  37 | assignedBookingId: { type: mongoose.Schema.Types.ObjectId, ref: 'Booking' },
  42 | patientRequestSchema.index({ type: 1, status: 1, assignedOfferId: 1, assignedBookingId: 1, expiresAt: 1, _id: 1 });
```

Explicit index registrations:

- `42: { type: 1, status: 1, assignedOfferId: 1, assignedBookingId: 1, expiresAt: 1, _id: 1 });`

## patientVerificationModel — Admin

Source: `apps/admin/api/src/models/patientVerificationModel.js`

Declared model(s): PatientVerification; explicit collection: Mongoose naming / see source; refs: PatientProfile, PatientVerification, Staff, User

```js
  14 | patientId: { type: mongoose.Schema.Types.ObjectId, ref: 'PatientProfile', required: true },
  15 | patientUserId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  17 | idDocumentKey: { type: String, trim: true },
  18 | selfieKey: { type: String, trim: true },
  19 | idDocumentId: { type: mongoose.Schema.Types.ObjectId },
  20 | selfieDocumentId: { type: mongoose.Schema.Types.ObjectId },
  22 | idDocumentUrl: { type: String }, // photo of the national ID
  23 | selfieUrl: { type: String },
  25 | reusableEvidenceSlots: { type: [String], enum: ['idDocument','idBackDocument','selfie'], default: undefined },
  26 | previousVerificationId: { type: mongoose.Schema.Types.ObjectId, ref: 'PatientVerification' },
  28 | evidenceVersion: { type: Number, enum: [1, 2] },
  29 | idBackDocumentId: { type: mongoose.Schema.Types.ObjectId },
  30 | idBackDocumentKey: { type: String, trim: true },
  31 | idBackDocumentSha256: { type: String, match: /^[a-f0-9]{64}$/ },
  32 | idDocumentSha256: { type: String, match: /^[a-f0-9]{64}$/ },
  33 | selfieSha256: { type: String, match: /^[a-f0-9]{64}$/ },
  40 | type: new mongoose.Schema({
  41 | state: { type: String, enum: ['queued','processing','completed','unavailable'] },
  45 | }, { _id: false }), default: undefined
  49 | type: String,
  50 | enum: { values: VERIFICATION_STATUSES, message: 'Invalid verification status' },
  51 | required: true,
  52 | default: 'pending',
  54 | rejectionReason: { type: String, trim: true, maxlength: 500 },
  56 | reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Staff' },
  65 | patientVerificationSchema.index({ patientId: 1 }, { unique: true, partialFilterExpression: { status: 'pending' } });
```

Explicit index registrations:

- `61: { patientId: 1, createdAt: -1 });`
- `62: { status: 1, createdAt: 1 }); // the review queue, oldest first`
- `63: { status: 1, 'ai.state': 1, 'ai.nextAttemptAt': 1 }, { partialFilterExpression: { 'ai.state': { $exists: true } } });`
- `64: { status: 1, 'ai.state': 1, 'ai.leaseUntil': 1 }, { partialFilterExpression: { 'ai.state': { $exists: true } } });`
- `65: { patientId: 1 }, { unique: true, partialFilterExpression: { status: 'pending' } });`

## platformSettingModel — Admin

Source: `apps/admin/api/src/models/platformSettingModel.js`

Declared model(s): PlatformSetting; explicit collection: Mongoose naming / see source; refs: Staff

```js
  12 | key: { type: String, enum: { values: SETTING_KEYS, message: 'Invalid setting key' }, required: true },
  16 | type: Number,
  17 | required: true,
  23 | updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Staff' },
  28 | platformSettingSchema.index({ key: 1 }, { unique: true });
```

Explicit index registrations:

- `28: { key: 1 }, { unique: true });`

## practicalExamModel — Admin

Source: `apps/admin/api/src/models/practicalExamModel.js`

Declared model(s): PracticalExam; explicit collection: Mongoose naming / see source; refs: ProviderApplication, ProviderProfile, ProviderServiceAccess, ServiceCatalog, Staff

```js
  11 | item: { type: String, required: true, trim: true, maxlength: 200 },
  12 | passed: { type: Boolean, default: null }, // empty until the examiner marks it
  13 | score: { type: Number, min: 0, max: 100, default: null },
  14 | maxScore: { type: Number, min: 1, max: 100, default: 10 },
  15 | note: { type: String, trim: true, maxlength: 300 },
  22 | examType: { type: String, enum: ASSESSMENT_TYPES, required: true },
  23 | scheduledAt: { type: Date, required: true },
  25 | timezone: { type: String, trim: true, maxlength: 80, default: 'Africa/Cairo' },
  26 | meetingPlatform: { type: String, trim: true, maxlength: 80 },
  27 | meetingUrl: { type: String, trim: true },
  28 | locationName: { type: String, trim: true, maxlength: 150 },
  29 | location: { type: String, trim: true, maxlength: 300 },
  30 | governorate: { type: String, trim: true, maxlength: 80 },
  31 | locationDetails: { type: String, trim: true, maxlength: 500 },
  32 | description: { type: String, trim: true, maxlength: 1000 },
  33 | rescheduledAt: { type: Date, required: true },
  34 | rescheduledBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Staff' },
  35 | reason: { type: String, trim: true, maxlength: 500 },
  42 | reason: { type: String, trim: true, minlength: 5, maxlength: 500, required: true },
  43 | preferredTimes: { type: String, trim: true, maxlength: 300 },
  44 | requestedAt: { type: Date, required: true },
  45 | status: { type: String, enum: RESCHEDULE_STATUSES, default: 'pending' },
  47 | decisionNote: { type: String, trim: true, maxlength: 500 },
  55 | type: mongoose.Schema.Types.ObjectId,
  56 | ref: 'ProviderApplication',
  57 | required: function () {
  61 | serviceAccessId: { type: mongoose.Schema.Types.ObjectId, ref: 'ProviderServiceAccess' },
  62 | providerId: { type: mongoose.Schema.Types.ObjectId, ref: 'ProviderProfile' },
  63 | catalogId: { type: mongoose.Schema.Types.ObjectId, ref: 'ServiceCatalog' },
  64 | title: { type: String, trim: true, maxlength: 150 },
  65 | checklist: { type: [checklistItemSchema], default: undefined },
  66 | requiredSkills: { type: [String], default: undefined },
  67 | criteria: { type: [String], default: undefined },
  69 | type: String,
  70 | enum: { values: ASSESSMENT_TYPES, message: 'examType must be online or offline' },
  71 | required: true,
  73 | scheduledAt: { type: Date, required: true },
  74 | durationMinutes: { type: Number, min: 5, max: 480 },
  75 | timezone: { type: String, trim: true, maxlength: 80, default: 'Africa/Cairo' },
  76 | meetingPlatform: { type: String, trim: true, maxlength: 80 }, // optional platform label (Zoom, Google Meet, Teams...)
  77 | meetingUrl: { type: String, trim: true }, // https link, required when online
  78 | locationName: { type: String, trim: true, maxlength: 150 }, // clinic / training center name when offline
  79 | location: { type: String, trim: true, minlength: 3, maxlength: 300 }, // full address, required when offline
  80 | governorate: { type: String, trim: true, maxlength: 80 }, // governorate when offline
  81 | locationDetails: { type: String, trim: true, maxlength: 500 }, // floor / landmarks / arrival instructions
  82 | description: { type: String, trim: true, maxlength: 1000 }, // instructions the provider reads
  83 | examinerName: { type: String, trim: true, maxlength: 100 },
  85 | type: String,
  86 | enum: { values: ASSESSMENT_STATUSES, message: 'Invalid exam status' },
  87 | required: true,
  88 | default: 'scheduled',
  91 | type: String,
  92 | enum: { values: ASSESSMENT_RESULTS, message: 'Invalid exam result' },
  93 | required: true,
  94 | default: 'pending',
  96 | overallScore: { type: Number, min: 0, max: 100 },
  97 | feedback: { type: String, trim: true, maxlength: 1000 }, // evaluation notes / feedback
  98 | notes: { type: String, trim: true, maxlength: 2000 }, // staff only
 102 | resultRecordedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Staff' },
 103 | reschedulingHistory: { type: [reschedulingHistorySchema], default: undefined },
 104 | rescheduleRequest: { type: rescheduleRequestSchema, default: undefined },
 105 | createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Staff' },
 106 | reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Staff' },
```

Explicit index registrations:

- `111: { applicationId: 1 });`
- `112: { serviceAccessId: 1 });`
- `113: { status: 1, scheduledAt: 1 });`

## professionModel — Admin

Source: `apps/admin/api/src/models/professionModel.js`

Declared model(s): Profession; explicit collection: Mongoose naming / see source; refs: Staff

```js
  26 | key: { type: String, required: true, match: [DOCUMENT_KEY_PATTERN, 'key is 2 to 60 lowercase letters, digits or _'] },
  27 | nameAr: { type: String, required: true, trim: true, minlength: 2, maxlength: 100 },
  28 | nameEn: { type: String, required: true, trim: true, minlength: 2, maxlength: 100 },
  29 | description: { type: String, trim: true, maxlength: 500 },
  30 | required: { type: Boolean, default: true },
  32 | type: [{ type: String, enum: { values: FILE_FORMATS, message: 'Invalid file format' } }],
  33 | default: () => ['pdf', 'jpg', 'jpeg', 'png'],
  35 | maxSizeMb: { type: Number, min: 1, max: 5, default: 5 },
  36 | expiryRequired: { type: Boolean, default: false },
  37 | displayOrder: { type: Number, min: 0, max: 999, default: 0 },
  39 | legacyType: { type: String, enum: { values: DOCUMENT_TYPES, message: 'Invalid legacy document type' } },
  46 | academic: { type: [String], default: undefined, validate: textItems(15, 200) },
  47 | degrees: { type: [String], default: undefined, validate: textItems(15, 200) },
  48 | specializations: { type: [String], default: undefined, validate: textItems(20, 200) },
  49 | minExperienceYears: { type: Number, min: 0, max: 60 },
  50 | certifications: { type: [String], default: undefined, validate: textItems(15, 200) },
  51 | additional: { type: [String], default: undefined, validate: textItems(15, 300) },
  58 | documentReviewRequired: { type: Boolean, default: true },
  59 | interviewRequired: { type: Boolean, default: true },
  60 | interviewMode: { type: String, enum: { values: INTERVIEW_MODES, message: 'Invalid interview mode' }, default: 'both' },
  61 | interviewDurationMinutes: { type: Number, min: 10, max: 240, default: 30 },
  62 | allowRescheduling: { type: Boolean, default: true },
  63 | instructions: { type: String, trim: true, maxlength: 1000 },
  71 | type: String,
  72 | required: true,
  75 | nameAr: { type: String, required: true, trim: true, minlength: 2, maxlength: 60 },
  76 | nameEn: { type: String, required: true, trim: true, minlength: 2, maxlength: 60 },
  77 | mainCategoryAr: { type: String, trim: true, maxlength: 60 },
  78 | mainCategoryEn: { type: String, trim: true, maxlength: 60 },
  79 | shortDescriptionAr: { type: String, trim: true, maxlength: 200 },
  80 | shortDescriptionEn: { type: String, trim: true, maxlength: 200 },
  81 | descriptionAr: { type: String, trim: true, maxlength: 2000 },
  82 | descriptionEn: { type: String, trim: true, maxlength: 2000 },
  83 | icon: { type: String, trim: true, maxlength: 40 }, // a lucide icon name, e.g. "stethoscope"
  84 | imageUrl: { type: String, trim: true, maxlength: 500 },
  85 | displayOrder: { type: Number, min: 0, max: 9999, default: 0 },
  86 | qualifications: { type: qualificationsSchema, default: undefined },
  88 | type: [documentRequirementSchema],
  89 | default: undefined,
  95 | verification: { type: verificationSchema, default: undefined },
  98 | type: [{ type: String, enum: { values: DOCUMENT_TYPES, message: 'Invalid document type' } }],
  99 | default: undefined,
 102 | status: { type: String, enum: { values: PROVIDER_TYPE_STATUSES, message: 'Invalid provider type status' } },
 103 | isActive: { type: Boolean, required: true, default: true }, // inactive = hidden from new sign-ups
 104 | visibleInRegistration: { type: Boolean, default: true },
 105 | isFeatured: { type: Boolean, default: false },
 106 | createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Staff' },
 107 | updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Staff' },
 114 | professionSchema.index({ code: 1 }, { unique: true, partialFilterExpression: { code: { $type: 'string' } } });
```

Explicit index registrations:

- `114: { code: 1 }, { unique: true, partialFilterExpression: { code: { $type: 'string' } } });`
- `115: { isActive: 1, visibleInRegistration: 1, displayOrder: 1 });`

## providerApplicationModel — Admin

Source: `apps/admin/api/src/models/providerApplicationModel.js`

Declared model(s): ProviderApplication; explicit collection: Mongoose naming / see source; refs: Profession, ProviderProfile, Staff

```js
  10 | providerId: { type: mongoose.Schema.Types.ObjectId, ref: 'ProviderProfile', required: true },
  13 | type: mongoose.Schema.Types.ObjectId,
  14 | ref: 'Profession',
  15 | required: [
  22 | licenseNumber: { type: String, trim: true, maxlength: 50 },
  25 | type: String,
  26 | enum: { values: APPLICATION_STATUSES, message: 'Invalid application status' },
  27 | required: true,
  28 | default: 'draft',
  31 | reviewRevision: { type: Number, default: 0, min: 0 },
  34 | reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Staff' },
  35 | rejectionReason: { type: String, trim: true, maxlength: 500 },
  40 | providerApplicationSchema.index({ providerId: 1 }, { unique: true });
```

Explicit index registrations:

- `40: { providerId: 1 }, { unique: true });`
- `41: { status: 1, submittedAt: 1 });`

## providerDocumentModel — Admin

Source: `apps/admin/api/src/models/providerDocumentModel.js`

Declared model(s): ProviderDocument; explicit collection: Mongoose naming / see source; refs: ProviderApplication, ProviderDocument, ProviderProfile, ProviderServiceAccess, Staff

```js
  14 | type: mongoose.Schema.Types.ObjectId,
  15 | ref: 'ProviderApplication',
  16 | required: function () {
  20 | serviceAccessId: { type: mongoose.Schema.Types.ObjectId, ref: 'ProviderServiceAccess', default: null },
  21 | providerId: { type: mongoose.Schema.Types.ObjectId, ref: 'ProviderProfile', required: true },
  23 | type: String,
  24 | required: true,
  27 | requirementKey: { type: String, match: DOCUMENT_KEY_PATTERN },
  28 | version: { type: Number, default: 1, min: 1 },
  29 | isActiveVersion: { type: Boolean, default: true },
  30 | previousDocumentId: { type: mongoose.Schema.Types.ObjectId, ref: 'ProviderDocument', default: null },
  31 | userDocumentId: { type: mongoose.Schema.Types.ObjectId, default: null },
  33 | fileUrl: { type: String, required: true }, // opaque, never logged
  34 | fileName: { type: String, required: true },
  36 | type: String,
  37 | enum: { values: DOCUMENT_STATUSES, message: 'Invalid document status' },
  38 | required: true,
  39 | default: 'pending',
  41 | rejectionReason: { type: String, trim: true, maxlength: 500 },
  43 | reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Staff' },
```

Explicit index registrations:

- `48: { applicationId: 1, documentType: 1 });`
- `49: { serviceAccessId: 1, requirementKey: 1, isActiveVersion: 1 });`
- `50: { providerId: 1 });`

## providerIdentityCheckModel — Admin

Source: `apps/admin/api/src/models/providerIdentityCheckModel.js`

Declared model(s): ProviderIdentityCheck; explicit collection: Mongoose naming / see source; refs: none found literally

```js
   5 | applicationId:{type:mongoose.Schema.Types.ObjectId,required:true}, providerId:{type:mongoose.Schema.Types.ObjectId,required:true}, userId:{type:mongoose.Schema.Types.ObjectId,required:true}, submittedAt:{type:Date,required:true},
   6 | status:{type:String,enum:['pending'],default:'pending'}, state:{type:String,enum:['open','completed','cancelled'],required:true},
   8 | evidenceVersion:{type:Number,default:2},idDocumentId:mongoose.Schema.Types.ObjectId,idBackDocumentId:mongoose.Schema.Types.ObjectId,idDocumentKey:String,idBackDocumentKey:String,idDocumentSha256:String,idBackDocumentSha256:String,selfieKey:String,selfieSha256:String,
  10 | supersededSelfies:{type:[new mongoose.Schema({key:String,sha256:String,supersededAt:Date},{_id:false})],default:undefined},
  12 | ai:{type:new mongoose.Schema({state:String,consentVersion:String,consentAt:Date,attempts:Number,nextAttemptAt:Date,lease:String,leaseUntil:Date,finishedAt:Date,result:{version:String,recommendation:String,checks:mongoose.Schema.Types.Mixed}},{_id:false}),default:undefined}
  14 | schema.index({applicationId:1,submittedAt:1},{unique:true});
```

Explicit index registrations:

- `14: {applicationId:1,submittedAt:1},{unique:true});`
- `15: {status:1,'ai.state':1,'ai.nextAttemptAt':1},{partialFilterExpression:{'ai.state':{$exists:true}}});`
- `16: {status:1,'ai.state':1,'ai.leaseUntil':1},{partialFilterExpression:{'ai.state':{$exists:true}}});`

## providerProfileModel — Admin

Source: `apps/admin/api/src/models/providerProfileModel.js`

Declared model(s): ProviderProfile; explicit collection: Mongoose naming / see source; refs: Profession, User

```js
   9 | userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  10 | professionId: { type: mongoose.Schema.Types.ObjectId, ref: 'Profession' }, // locked after the first service request
  11 | fullName: { type: String, trim: true }, // required before the application is submitted (Client API rule)
  13 | bio: { type: String, maxlength: 1000 },
  14 | yearsOfExperience: { type: Number, min: 0, max: 60 },
  15 | education: { type: [{ _id: false, degree: String, institution: String, year: Number, graduationYear: Number }], default: undefined },
  16 | certifications: { type: [{ _id: false, name: String, issuer: String, year: Number, certificateUrl: String }], default: undefined },
  22 | baseLocation: { coordinates: { type: [Number], default: undefined } },
  24 | documentRevision: { type: Number, default: 0, min: 0, select: false },
  25 | isApproved: { type: Boolean, required: true, default: false }, // set by the Admin API on approval
  26 | ratingAvg: { type: Number, min: 0, max: 5, default: null }, // empty while ratingCount is 0
  27 | ratingCount: { type: Number, required: true, default: 0 },
  31 | type: Number,
  32 | required: true,
  33 | default: 0,
  44 | providerProfileSchema.index({ userId: 1 }, { unique: true });
```

Explicit index registrations:

- `41: { isApproved: 1, ratingAvg: -1, ratingCount: -1, yearsOfExperience: -1, _id: 1 });`
- `42: { isApproved: 1, yearsOfExperience: -1, ratingAvg: -1, _id: 1 });`
- `43: { isApproved: 1, ratingCount: -1, ratingAvg: -1, _id: 1 });`
- `44: { userId: 1 }, { unique: true });`
- `45: { professionId: 1, isApproved: 1 });`
- `46: { 'baseLocation.coordinates': '2dsphere' });`

## providerServiceAccessModel — Admin

Source: `apps/admin/api/src/models/providerServiceAccessModel.js`

Declared model(s): ProviderServiceAccess; explicit collection: Mongoose naming / see source; refs: OnlineExam, PracticalExam, ProviderProfile, ServiceCatalog, Staff

```js
  20 | status: { type: String, required: true },
  21 | at: { type: Date, required: true },
  22 | actor: { type: String, enum: HISTORY_ACTORS, required: true },
  23 | by: { type: mongoose.Schema.Types.ObjectId }, // a staff id (admin) or the provider's user id
  24 | note: { type: String, trim: true, maxlength: 500 },
  25 | meta: { type: mongoose.Schema.Types.Mixed },
  32 | providerId: { type: mongoose.Schema.Types.ObjectId, ref: 'ProviderProfile', required: true },
  33 | catalogId: { type: mongoose.Schema.Types.ObjectId, ref: 'ServiceCatalog', required: true },
  35 | type: String,
  36 | enum: { values: ACCESS_STATUSES, message: 'Invalid service application status' },
  37 | required: true,
  38 | default: 'submitted',
  40 | requestedAt: { type: Date, required: true }, // set on every (re-)application
  41 | providerNote: { type: String, trim: true, maxlength: 1000 }, // what the provider wrote when applying
  42 | requirementsStatus: { type: String, enum: REQUIREMENTS_STATUSES },
  43 | requirementsNote: { type: String, trim: true, maxlength: 1000 }, // shown to the provider
  45 | type: new mongoose.Schema(
  47 | message: { type: String, trim: true, minlength: 5, maxlength: 1000, required: true },
  48 | requestedAt: { type: Date, required: true },
  49 | requestedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Staff' },
  50 | response: { type: String, trim: true, maxlength: 2000 },
  55 | default: undefined,
  58 | type: new mongoose.Schema(
  60 | type: { type: String, enum: APPLICATION_ASSESSMENT_TYPES },
  61 | overridden: { type: Boolean, default: false }, // the admin changed the service's default type
  62 | status: { type: String, enum: APPLICATION_ASSESSMENT_STATUSES },
  63 | result: { type: String, enum: ASSESSMENT_RESULTS },
  64 | practicalExamId: { type: mongoose.Schema.Types.ObjectId, ref: 'PracticalExam' },
  65 | onlineExamId: { type: mongoose.Schema.Types.ObjectId, ref: 'OnlineExam' },
  68 | scheduledTimezone: { type: String, trim: true, default: 'Africa/Cairo' },
  69 | assignmentNote: { type: String, trim: true, maxlength: 1000 },
  71 | assignedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Staff' },
  72 | maxAttempts: { type: Number, min: 1, max: 10 }, // overrides the exam's own limit
  73 | scorePercent: { type: Number, min: 0, max: 100 },
  74 | retakeCount: { type: Number, min: 0, default: 0 },
  78 | default: undefined,
  81 | reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Staff' },
  83 | reviewStartedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Staff' },
  85 | documentsApprovedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Staff' },
  89 | resultRecordedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Staff' },
  90 | rejectionReason: { type: String, trim: true, maxlength: 500 },
  92 | revokedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Staff' },
  93 | revocationReason: { type: String, trim: true, maxlength: 500 },
  94 | history: { type: [historySchema], default: undefined }, // the audit trail the provider and the admin both see
  96 | type: [
  99 | note: { type: String, trim: true, minlength: 2, maxlength: 2000, required: true },
 100 | createdAt: { type: Date, required: true, default: Date.now },
 101 | createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Staff', required: true },
 106 | default: [],
 112 | providerServiceAccessSchema.index({ providerId: 1, catalogId: 1 }, { unique: true });
```

Explicit index registrations:

- `112: { providerId: 1, catalogId: 1 }, { unique: true });`
- `113: { status: 1, requestedAt: 1 });`
- `114: { catalogId: 1, status: 1 });`

## questionBankModel — Admin

Source: `apps/admin/api/src/models/questionBankModel.js`

Declared model(s): QuestionBank; explicit collection: Mongoose naming / see source; refs: ServiceCategory, Staff

```js
   9 | text: { type: String, required: true, trim: true, minlength: 1, maxlength: 300 },
  10 | textEn: { type: String, trim: true, maxlength: 300 },
  11 | textAr: { type: String, trim: true, maxlength: 300 },
  16 | code: { type: String, trim: true, uppercase: true, maxlength: 40 },
  17 | categoryId: { type: mongoose.Schema.Types.ObjectId, ref: 'ServiceCategory' },
  18 | tags: { type: [String], default: [] },
  19 | type: { type: String, enum: { values: QUESTION_TYPES, message: 'Invalid question type' }, required: true },
  20 | text: { type: String, required: true, trim: true, minlength: 3, maxlength: 2000 },
  21 | textEn: { type: String, trim: true, maxlength: 2000 },
  22 | textAr: { type: String, trim: true, maxlength: 2000 },
  23 | explanationEn: { type: String, trim: true, maxlength: 1000 },
  24 | explanationAr: { type: String, trim: true, maxlength: 1000 },
  25 | isRequired: { type: Boolean, default: true },
  26 | options: { type: [bankOptionSchema], default: undefined },
  27 | correctOptionId: { type: mongoose.Schema.Types.ObjectId },
  28 | correctOptionIds: { type: [mongoose.Schema.Types.ObjectId], default: undefined },
  29 | correctBoolean: { type: Boolean },
  30 | points: { type: Number, required: true, min: 1, max: 100, default: 5 },
  31 | isActive: { type: Boolean, required: true, default: true },
  32 | createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Staff' },
  33 | updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Staff' },
  38 | questionBankSchema.index({ code: 1 }, { unique: true, partialFilterExpression: { code: { $type: 'string' } } });
```

Explicit index registrations:

- `38: { code: 1 }, { unique: true, partialFilterExpression: { code: { $type: 'string' } } });`
- `39: { isActive: 1, categoryId: 1, updatedAt: -1 });`
- `40: { tags: 1 });`

## ratingModel — Admin

Source: `apps/admin/api/src/models/ratingModel.js`

Declared model(s): Rating; explicit collection: Mongoose naming / see source; refs: Booking, ProviderProfile, User

```js
   6 | type: mongoose.Schema.Types.ObjectId,
   7 | ref: "Booking",
   8 | required: true,
   9 | unique: true,
  10 | index: true
  13 | type: mongoose.Schema.Types.ObjectId,
  14 | ref: "User",
  15 | required: true,
  16 | index: true
  19 | type: mongoose.Schema.Types.ObjectId,
  20 | ref: "ProviderProfile",
  21 | required: true,
  22 | index: true
  25 | type: Number,
  26 | required: true,
  28 | min: 1,
  29 | max: 5
  31 | visibility: { type: String, enum: ["published", "hidden", "rejected"], default: "published" },
  37 | type: String,
  39 | default: null
```

Explicit index registrations:

- `47: { providerProfileId: 1, createdAt: -1 });`
- `49: { patientUserId: 1, createdAt: -1 });`

## serviceCatalogModel — Admin

Source: `apps/admin/api/src/models/serviceCatalogModel.js`

Declared model(s): ServiceCatalog; explicit collection: Mongoose naming / see source; refs: OnlineExam, Profession, ServiceCategory, Staff

```js
  21 | min: { type: Number, required: true, min: 0.01, max: 100000 },
  22 | max: { type: Number, required: true, min: 0.01, max: 100000 },
  29 | minRating: { type: Number, min: 0, max: 5 },
  30 | maxRating: { type: Number, min: 0, max: 5 },
  77 | qualifications: { type: [String], default: undefined, validate: textList(15, 1, 200) },
  78 | experienceYears: { type: Number, min: 0, max: 60 },
  79 | skills: { type: [String], default: undefined, validate: textList(20, 1, 200) },
  80 | certificates: { type: [String], default: undefined, validate: textList(15, 1, 200) },
  82 | type: [documentRequirementSchema],
  83 | default: undefined,
  91 | type: [mongoose.Schema.Types.Mixed],
  92 | default: undefined,
 104 | required: { type: Boolean },
 105 | defaultType: { type: String, enum: { values: ASSESSMENT_METHODS, message: 'Invalid assessment type' } },
 106 | onlineExamId: { type: mongoose.Schema.Types.ObjectId, ref: 'OnlineExam' },
 107 | requiredSkills: { type: [String], default: undefined, validate: textList(20, 1, 200) },
 108 | criteria: { type: [String], default: undefined, validate: textList(20, 1, 200) },
 115 | minPrice: { type: Number, min: 0, max: 100000 }, // EGP. A patient's budget can never be below it
 116 | currency: { type: String, enum: CURRENCIES, default: 'EGP' },
 117 | unit: { type: String, enum: { values: PRICING_UNITS, message: 'Invalid pricing unit' } },
 118 | estimatedDurationMinutes: { type: Number, min: 5, max: 1440 },
 119 | deliveryType: { type: String, enum: { values: DELIVERY_TYPES, message: 'Invalid delivery type' } },
 120 | bookingInstructionsAr: { type: String, trim: true, maxlength: 1000 },
 121 | bookingInstructionsEn: { type: String, trim: true, maxlength: 1000 },
 130 | type: [{ type: String, enum: { values: GOVERNORATES, message: 'Invalid governorate' } }],
 131 | default: undefined,
 133 | notesAr: { type: String, trim: true, maxlength: 500 },
 134 | notesEn: { type: String, trim: true, maxlength: 500 },
 141 | code: { type: String, required: true, immutable: true, match: /^[a-z0-9][a-z0-9_-]{2,39}$/ },
 143 | nameAr: { type: String, required: true, trim: true, minlength: 3, maxlength: 100 },
 144 | nameEn: { type: String, required: true, trim: true, minlength: 3, maxlength: 100 },
 145 | categoryId: { type: mongoose.Schema.Types.ObjectId, ref: 'ServiceCategory' },
 146 | shortDescriptionAr: { type: String, trim: true, maxlength: 300 },
 147 | shortDescriptionEn: { type: String, trim: true, maxlength: 300 },
 148 | descriptionAr: { type: String, trim: true, maxlength: 3000 }, // the full description
 149 | descriptionEn: { type: String, trim: true, maxlength: 3000 },
 150 | imageUrl: { type: String, trim: true, maxlength: 500 },
 151 | icon: { type: String, trim: true, maxlength: 40 },
 152 | displayOrder: { type: Number, min: 0, max: 9999, default: 0 },
 155 | type: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Profession' }],
 159 | requirementsDetail: { type: requirementsDetailSchema, default: undefined },
 160 | requirements: { type: [String], default: undefined, validate: textList(10, 1, 200) }, // v2 list, still shown
 162 | assessment: { type: assessmentSchema, default: undefined },
 163 | requiresPracticalExam: { type: Boolean, required: true, default: false }, // v2 mirror of the assessment
 164 | practicalChecklist: { type: [String], validate: textList(15, 3, 200) }, // the practical exam evaluation checklist
 166 | pricing: { type: pricingSchema, default: undefined },
 168 | type: [Number],
 169 | default: undefined,
 181 | coverage: { type: coverageSchema, default: undefined },
 184 | status: { type: String, enum: { values: CATALOG_STATUSES, message: 'Invalid service status' } },
 185 | isActive: { type: Boolean, required: true, default: true }, // the Active / Inactive switch of a published service
 186 | isFeatured: { type: Boolean, default: false },
 188 | visibility: { type: String, enum: { values: CATALOG_VISIBILITIES, message: 'Invalid visibility' } },
 190 | createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Staff' },
 191 | updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Staff' },
 197 | serviceCatalogSchema.index({ code: 1 }, { unique: true, partialFilterExpression: { code: { $type: 'string' } } });
 227 | required: typeof doc.assessment?.required === 'boolean' ? doc.assessment.required : doc.requiresPracticalExam === true,
```

Explicit index registrations:

- `197: { code: 1 }, { unique: true, partialFilterExpression: { code: { $type: 'string' } } });`
- `198: { isActive: 1, professionIds: 1 });`
- `199: { status: 1, categoryId: 1, displayOrder: 1 });`

## serviceCategoryModel — Admin

Source: `apps/admin/api/src/models/serviceCategoryModel.js`

Declared model(s): ServiceCategory; explicit collection: Mongoose naming / see source; refs: Staff

```js
   8 | code: { type: String, required: true, immutable: true, match: [/^[a-z0-9][a-z0-9_-]{1,39}$/, 'Invalid code'] },
   9 | nameAr: { type: String, required: true, trim: true, minlength: 2, maxlength: 60 },
  10 | nameEn: { type: String, required: true, trim: true, minlength: 2, maxlength: 60 },
  11 | descriptionAr: { type: String, trim: true, maxlength: 500 },
  12 | descriptionEn: { type: String, trim: true, maxlength: 500 },
  13 | icon: { type: String, trim: true, maxlength: 40 },
  14 | imageUrl: { type: String, trim: true, maxlength: 500 },
  15 | displayOrder: { type: Number, min: 0, max: 9999, default: 0 },
  16 | isActive: { type: Boolean, required: true, default: true },
  17 | createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Staff' },
  18 | updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Staff' },
  23 | serviceCategorySchema.index({ code: 1 }, { unique: true });
```

Explicit index registrations:

- `23: { code: 1 }, { unique: true });`
- `24: { isActive: 1, displayOrder: 1 });`

## serviceModel — Admin

Source: `apps/admin/api/src/models/serviceModel.js`

Declared model(s): Service; explicit collection: Mongoose naming / see source; refs: ProviderProfile, ProviderServiceAccess, ServiceCatalog

```js
  11 | providerId: { type: mongoose.Schema.Types.ObjectId, ref: 'ProviderProfile', required: true },
  12 | catalogId: { type: mongoose.Schema.Types.ObjectId, ref: 'ServiceCatalog', required: true },
  13 | serviceAccessId: { type: mongoose.Schema.Types.ObjectId, ref: 'ProviderServiceAccess', required: true },
  14 | titleAr: { type: String, required: true, trim: true }, // copy of the catalog nameAr, locked
  15 | titleEn: { type: String, required: true, trim: true }, // copy of the catalog nameEn, locked
  16 | description: { type: String, trim: true, maxlength: 1000 }, // Client API
  17 | price: { type: Number, min: 0.01 }, // Client API: EGP, inside the catalog priceReference when there is one
  20 | type: String,
  21 | enum: { values: DELIVERY_MODES, message: 'Invalid delivery mode' },
  22 | required: true,
  23 | default: 'home_visit',
  26 | type: String,
  27 | enum: { values: SERVICE_STATUSES, message: 'Invalid service card status' },
  28 | required: true,
  29 | default: 'draft',
  36 | serviceSchema.index({ serviceAccessId: 1 }, { unique: true }); // one card per access
```

Explicit index registrations:

- `36: { serviceAccessId: 1 }, { unique: true }); // one card per access`
- `37: { providerId: 1, status: 1 });`
- `38: { catalogId: 1, status: 1 });`

## sessionModel — Admin

Source: `apps/admin/api/src/models/sessionModel.js`

Declared model(s): Session; explicit collection: Mongoose naming / see source; refs: Staff

```js
   9 | staff: { type: mongoose.Schema.Types.ObjectId, ref: 'Staff', required: true, index: true },
  13 | tokenHash: { type: String, select: false, index: true }, // the refresh token that works now
  14 | previousTokenHash: { type: String, select: false, index: true }, // the one it replaced: seeing it again = stolen
  15 | generation: { type: Number, default: 1 }, // +1 on every refresh. The access token carries it as "gen".
  16 | lastUsedAt: { type: Date, default: Date.now }, // last NORMAL activity. A refresh alone does not move it.
  19 | expiresAt: { type: Date, required: true },
```

Explicit index registrations:

- `26: { expiresAt: 1 }, { expireAfterSeconds: 0 });`

## staffModel — Admin

Source: `apps/admin/api/src/models/staffModel.js`

Declared model(s): Staff; explicit collection: Mongoose naming / see source; refs: Staff

```js
  21 | type: String,
  22 | required: [true, 'Please tell us your name'],
  27 | type: String,
  28 | required: [true, 'Please provide your email'],
  29 | unique: true,
  37 | type: String,
  38 | enum: { values: ROLES, message: '{VALUE} is not a valid role' },
  39 | default: 'admin',
  42 | type: [{ type: String, enum: { values: PERMISSIONS, message: '{VALUE} is not a valid permission' } }],
  43 | default: [],
  46 | type: String,
  47 | required: [true, 'Please provide a password'],
  54 | select: false,
  57 | type: String,
  59 | required: [
  75 | type: mongoose.Schema.Types.ObjectId,
  76 | ref: 'Staff',
  80 | type: Number,
  81 | default: 0,
  86 | type: Boolean,
  87 | default: false,
  90 | type: Boolean,
  91 | default: true,
  92 | select: false,
 113 | staffSchema.index({ role: 1 }, { unique: true, partialFilterExpression: { role: 'owner' } });
```

Explicit index registrations:

- `113: { role: 1 }, { unique: true, partialFilterExpression: { role: 'owner' } });`

## userModel — Admin

Source: `apps/admin/api/src/models/userModel.js`

Declared model(s): User; explicit collection: Mongoose naming / see source; refs: none found literally

```js
  13 | role: { type: String, enum: USER_ROLES, required: true }, // set at sign-up, never changes
  18 | type: String,
  22 | email: { type: String, lowercase: true, trim: true },
  23 | googleId: { type: String, select: false }, // never returned by any API
  24 | phoneVerified: { type: Boolean, default: false },
  25 | isActive: { type: Boolean, required: true, default: true }, // inactive accounts cannot sign in
  41 | userSchema.index({ phone: 1 }, { unique: true, partialFilterExpression: { phone: { $type: 'string' } } });
  43 | userSchema.index({ email: 1 }, { unique: true, partialFilterExpression: { email: { $type: 'string' } } });
  44 | userSchema.index({ googleId: 1 }, { unique: true, partialFilterExpression: { googleId: { $type: 'string' } } });
```

Explicit index registrations:

- `41: { phone: 1 }, { unique: true, partialFilterExpression: { phone: { $type: 'string' } } });`
- `43: { email: 1 }, { unique: true, partialFilterExpression: { email: { $type: 'string' } } });`
- `44: { googleId: 1 }, { unique: true, partialFilterExpression: { googleId: { $type: 'string' } } });`

## userReportModel — Admin

Source: `apps/admin/api/src/models/userReportModel.js`

Declared model(s): UserReport; explicit collection: Mongoose naming / see source; refs: Booking, User

```js
   4 | const attachment=new mongoose.Schema({key:{type:String,required:true},name:String,mime:String,size:Number});
   5 | const event=new mongoose.Schema({type:{type:String,required:true},actorId:{type:O,required:true},actorRole:{type:String,enum:['patient','provider','admin'],required:true},audience:{type:String,enum:['reporter','reported','internal'],required:true},text:String,previous:String,next:String,outcome:String,attachments:[attachment],createdAt:{type:Date,default:Date.now}});
   6 | const schema=new mongoose.Schema({bookingId:{type:O,ref:'Booking',required:true},reporterUserId:{type:O,ref:'User',required:true},reporterRole:{type:String,enum:['patient','provider'],required:true},reportedUserId:{type:O,ref:'User',required:true},reportedRole:{type:String,enum:['patient','provider'],required:true},reporterName:String,reportedName:String,category:{type:String,enum:categories,required:true},description:{type:String,required:true,maxlength:4000},status:{type:String,enum:Object.keys(transitions),default:'submitted'},awaitingUserId:O,reportedInvited:{type:Boolean,default:false},resolution:{outcome:String,summary:String,at:Date,byStaffId:O},events:[event]}, {timestamps:true,optimisticConcurrency:true});
```

Explicit index registrations:

- `7: {reporterUserId:1,createdAt:-1});schema.index({reportedUserId:1,reportedInvited:1,createdAt:-1});schema.index({status:1,createdAt:-1});schema.index({bookingId:1});`
- `7: {reportedUserId:1,reportedInvited:1,createdAt:-1});schema.index({status:1,createdAt:-1});schema.index({bookingId:1});`
- `7: {status:1,createdAt:-1});schema.index({bookingId:1});`
- `7: {bookingId:1});`

## verificationAssistanceModel — Admin

Source: `apps/admin/api/src/models/verificationAssistanceModel.js`

Declared model(s): VerificationAssistance; explicit collection: verificationassistance; refs: Staff, User

```js
   4 | _id: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
   5 | role: { type: String, enum: ['patient','provider'], required: true, immutable: true },
   6 | state: { type: String, enum: ['requested','acknowledged','closed','cancelled'], required: true },
   7 | revision: { type: Number, required: true, min: 1 },
   8 | requestedAt: { type: Date, required: true },
  10 | handledBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Staff' },
  11 | }, { timestamps: true, versionKey: false, collection: 'verificationassistance' });
```

Explicit index registrations:

- `12: { role: 1, state: 1, requestedAt: 1, _id: 1 });`

## AdminNotification — Client

Source: `apps/client/api/src/models/AdminNotification.js`

Declared model(s): AdminNotification; explicit collection: Mongoose naming / see source; refs: ProviderProfile, ServiceAccess, ServiceCatalog

```js
   7 | staffId: { type: mongoose.Schema.Types.ObjectId, default: null },
   8 | permission: { type: String, trim: true, default: "services" },
   9 | type: { type: String, required: true, trim: true },
  10 | title: { type: String, required: true, trim: true },
  11 | titleAr: { type: String, trim: true },
  12 | body: { type: String, required: true, trim: true },
  13 | bodyAr: { type: String, trim: true },
  14 | entityType: { type: String, trim: true, default: "service_access" },
  15 | entityId: { type: mongoose.Schema.Types.ObjectId, default: null },
  16 | applicationId: { type: mongoose.Schema.Types.ObjectId, ref: "ServiceAccess", default: null },
  17 | providerId: { type: mongoose.Schema.Types.ObjectId, ref: "ProviderProfile", default: null },
  18 | catalogId: { type: mongoose.Schema.Types.ObjectId, ref: "ServiceCatalog", default: null },
  19 | link: { type: String, trim: true },
  20 | metadata: { type: mongoose.Schema.Types.Mixed },
  21 | eventKey: { type: String, trim: true },
  22 | isRead: { type: Boolean, default: false },
  23 | readAt: { type: Date, default: null },
  24 | readBy: { type: [mongoose.Schema.Types.ObjectId], default: [] }
  32 | adminNotificationSchema.index({ eventKey: 1 }, { unique: true, sparse: true });
```

Explicit index registrations:

- `29: { createdAt: -1 });`
- `30: { permission: 1, isRead: 1, createdAt: -1 });`
- `31: { permission: 1, staffId: 1, createdAt: -1 });`
- `32: { eventKey: 1 }, { unique: true, sparse: true });`

## AuthRateCounter — Client

Source: `apps/client/api/src/models/AuthRateCounter.js`

Declared model(s): AuthRateCounter; explicit collection: Mongoose naming / see source; refs: none found literally

```js
   4 | _id: { type: String, required: true },
   5 | count: { type: Number, required: true },
   6 | expiresAt: { type: Date, required: true }
```

Explicit index registrations:

- `8: { expiresAt: 1 }, { expireAfterSeconds: 0 });`

## Booking — Client

Source: `apps/client/api/src/models/Booking.js`

Declared model(s): Booking; explicit collection: Mongoose naming / see source; refs: Offer, PatientProfile, PatientRequest, ProviderProfile, Rating, Service, ServiceCatalog, TimeProposal, User

```js
  19 | type: mongoose.Schema.Types.ObjectId,
  20 | ref: "PatientProfile",
  21 | required: true,
  22 | index: true
  25 | type: mongoose.Schema.Types.ObjectId,
  26 | ref: "User",
  27 | required: true,
  28 | index: true
  31 | type: mongoose.Schema.Types.ObjectId,
  32 | ref: "ProviderProfile",
  33 | required: true,
  34 | index: true
  37 | type: mongoose.Schema.Types.ObjectId,
  38 | ref: "User",
  39 | required: true,
  40 | index: true
  43 | type: mongoose.Schema.Types.ObjectId,
  44 | ref: "Service",
  45 | required: false, // v3 bookings come from requests (no provider card)
  46 | index: true
  49 | type: mongoose.Schema.Types.ObjectId,
  50 | ref: "ServiceCatalog",
  51 | default: null
  54 | type: Date,
  55 | required: true,
  56 | index: true
  59 | type: Number,
  60 | required: true,
  61 | min: 1
  64 | governorate: { type: String, required: true, trim: true },
  65 | city: { type: String, required: true, trim: true },
  66 | street: { type: String, required: true, trim: true },
  67 | buildingNumber: { type: String, trim: true },
  68 | apartmentNumber: { type: String, trim: true },
  69 | locationNotes: { type: String, trim: true }
  72 | type: String,
  74 | default: null
  78 | type: Number,
  79 | required: true,
  80 | min: 0
  83 | type: String,
  84 | default: "EGP",
  88 | type: Number,
  89 | default: null // Copied from ProviderBalance on provider accept
  92 | type: Number,
  93 | default: null
  98 | type: Number,
  99 | default: null // EGP, same value as priceSnapshot
 102 | type: String,
 103 | enum: ["service", "request", "direct", null],
 104 | default: null
 107 | type: String,
 108 | enum: ["home_visit", null],
 109 | default: null
 112 | type: String,
 113 | enum: ["cash", "visa_simulation", null],
 114 | default: null
 117 | type: String,
 118 | enum: ["unpaid", "paid_cash", "paid_simulation", "refunded_simulation"],
 119 | default: "unpaid"
 122 | type: String,
 123 | enum: BOOKING_STATUSES,
 124 | default: "pending_provider",
 125 | index: true
 128 | type: String,
 129 | enum: ["direct", "from_offer", "direct_request"],
 130 | default: "direct"
 133 | type: mongoose.Schema.Types.ObjectId,
 134 | ref: "Offer",
 135 | default: null
 138 | type: mongoose.Schema.Types.ObjectId,
 139 | ref: "PatientRequest",
 140 | default: null
 143 | type: String,
 145 | default: null
 148 | type: String,
 149 | enum: ["patient", "provider", "admin", "system", null],
 150 | default: null
 153 | type: String,
 155 | default: null
 158 | type: Date,
 159 | default: null
 162 | type: Date,
 163 | default: null
 166 | type: mongoose.Schema.Types.ObjectId,
 167 | ref: "Rating",
 168 | default: null
 171 | type: mongoose.Schema.Types.ObjectId,
 172 | ref: "TimeProposal",
 173 | default: null
 177 | paymentAttemptVersion: { type: Number, default: 0, select: false },
 178 | chatWriteVersion: { type: Number, default: 0, select: false },
 181 | from: { type: String, required: true },
 182 | to: { type: String, required: true },
 183 | actor: { type: String, enum: ["patient", "provider", "system"], required: true },
 184 | actorId: { type: mongoose.Schema.Types.ObjectId, default: null },
 185 | timestamp: { type: Date, required: true, default: Date.now }
 200 | { unique: true, partialFilterExpression: { requestId: { $type: "objectId" } }, name: "one_booking_per_request" }
```

Explicit index registrations:

- `194: { providerId: 1, scheduledAt: 1, status: 1 });`
- `195: { patientUserId: 1, createdAt: -1 });`
- `196: { providerUserId: 1, createdAt: -1 });`
- `198: `

## CatalogCategory — Client

Source: `apps/client/api/src/models/CatalogCategory.js`

Declared model(s): CatalogCategory; explicit collection: Mongoose naming / see source; refs: none found literally

```js

```

Explicit index registrations:



## ChatMessage — Client

Source: `apps/client/api/src/models/ChatMessage.js`

Declared model(s): ChatMessage; explicit collection: Mongoose naming / see source; refs: Conversation, User

```js
   6 | conversationId: { type: mongoose.Schema.Types.ObjectId, ref: "Conversation", required: true },
   7 | senderUserId: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
   8 | senderRole: { type: String, enum: ["patient", "provider", "system"], required: true },
   9 | body: { type: String, required: true, trim: true, minlength: 1, maxlength: 2000 },
  10 | clientMessageId: { type: String },
  12 | sequence: { type: Number, min: 1 },
  13 | deliveredAt: { type: Date, default: null },
  14 | readAt: { type: Date, default: null }
  22 | chatMessageSchema.index({ conversationId: 1, senderUserId: 1, clientMessageId: 1 }, { unique: true, partialFilterExpression: { clientMessageId: { $type: "string" } } });
```

Explicit index registrations:

- `19: { conversationId: 1, _id: 1 });`
- `20: { conversationId: 1, sequence: 1, _id: 1 });`
- `22: { conversationId: 1, senderUserId: 1, clientMessageId: 1 }, { unique: true, partialFilterExpression: { clientMessageId: { $type: "string" } } });`
- `23: { conversationId: 1, senderRole: 1, readAt: 1 });`

## Conversation — Client

Source: `apps/client/api/src/models/Conversation.js`

Declared model(s): Conversation; explicit collection: Mongoose naming / see source; refs: Booking, PatientProfile, ProviderProfile, ServiceCatalog, User

```js
   7 | bookingId: { type: mongoose.Schema.Types.ObjectId, ref: "Booking", required: true },
   8 | patientUserId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
   9 | providerUserId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  10 | patientId: { type: mongoose.Schema.Types.ObjectId, ref: "PatientProfile" },
  11 | providerId: { type: mongoose.Schema.Types.ObjectId, ref: "ProviderProfile" },
  12 | catalogId: { type: mongoose.Schema.Types.ObjectId, ref: "ServiceCatalog" },
  15 | senderRole: { type: String, enum: ["patient", "provider", "system"] },
  18 | lastMessageAt: { type: Date, default: Date.now },
  19 | revision: { type: Number, default: 0 },
  21 | patient: { type: Number, default: 0 },
  22 | provider: { type: Number, default: 0 }
  28 | conversationSchema.index({ bookingId: 1 }, { unique: true });
```

Explicit index registrations:

- `28: { bookingId: 1 }, { unique: true });`
- `29: { patientUserId: 1, lastMessageAt: -1 });`
- `30: { providerUserId: 1, lastMessageAt: -1 });`

## DocumentAdvisory — Client

Source: `apps/client/api/src/models/DocumentAdvisory.js`

Declared model(s): DocumentAdvisory; explicit collection: documentadvisories; refs: UserDocument

```js
   4 | _id:{type:mongoose.Schema.Types.ObjectId,ref:'UserDocument'},
   5 | userId:{type:mongoose.Schema.Types.ObjectId,required:true,index:true},
   6 | serviceCatalogId:{type:mongoose.Schema.Types.ObjectId,default:null},
   7 | serviceAccessId:{type:mongoose.Schema.Types.ObjectId,default:null},
   8 | evidenceSha256:{type:String,required:true,match:/^[a-f0-9]{64}$/},
   9 | ruleHash:{type:String,required:true},nameHash:{type:String,required:true},
  10 | consentAt:{type:Date,required:true},expiresAt:{type:Date,required:true},
  11 | state:{type:String,enum:['queued','processing','completed','unavailable','stale'],required:true},
  12 | attempts:{type:Number,default:0},nextAttemptAt:Date,lease:String,leaseUntil:Date,finishedAt:Date,
  14 | },{timestamps:true,collection:'documentadvisories'});
```

Explicit index registrations:

- `15: {state:1,nextAttemptAt:1});schema.index({state:1,leaseUntil:1});schema.index({expiresAt:1},{expireAfterSeconds:0});`
- `15: {state:1,leaseUntil:1});schema.index({expiresAt:1},{expireAfterSeconds:0});`
- `15: {expiresAt:1},{expireAfterSeconds:0});`

## DocumentAuditLog — Client

Source: `apps/client/api/src/models/DocumentAuditLog.js`

Declared model(s): DocumentAuditLog; explicit collection: Mongoose naming / see source; refs: User

```js
  18 | type: String,
  19 | enum: ["document", "verification_stage", "application"],
  20 | required: true,
  21 | index: true
  25 | type: mongoose.Schema.Types.ObjectId,
  26 | required: true,
  27 | index: true
  31 | type: mongoose.Schema.Types.ObjectId,
  32 | ref: "User",
  33 | required: true,
  34 | index: true
  38 | type: String,
  39 | enum: AUDIT_ACTIONS,
  40 | required: true,
  41 | index: true
  45 | type: String,
  46 | default: null
  50 | type: String,
  51 | default: null
  55 | type: String,
  56 | enum: ["user", "admin", "system"],
  57 | required: true
  61 | type: String,
  62 | required: true
  66 | type: String,
  68 | default: null
  72 | type: mongoose.Schema.Types.Mixed,
  73 | default: {}
  77 | type: Date,
  78 | default: Date.now,
  79 | index: true
```

Explicit index registrations:

- `87: { userId: 1, timestamp: -1 });`

## EvidenceRetirement — Client

Source: `apps/client/api/src/models/EvidenceRetirement.js`

Declared model(s): EvidenceRetirement; explicit collection: evidenceretirements; refs: none found literally

```js
   4 | _id:{type:mongoose.Schema.Types.ObjectId,required:true},
   5 | role:{type:String,enum:['patient','provider'],required:true},
   6 | storageProvider:{type:String,enum:['r2','local'],required:true},
   7 | storageKey:{type:String,required:true},
   8 | retiredAt:{type:Date,required:true},
   9 | },{versionKey:false,collection:'evidenceretirements'});
```

Explicit index registrations:

- `10: {retiredAt:1,_id:1});`

## ExamAttempt — Client

Source: `apps/client/api/src/models/ExamAttempt.js`

Declared model(s): ExamAttempt; explicit collection: Mongoose naming / see source; refs: OnlineExam, ProviderProfile, ServiceAccess

```js
   8 | questionId: { type: mongoose.Schema.Types.ObjectId, required: true },
  10 | selectedOptionIds: { type: [mongoose.Schema.Types.ObjectId], default: undefined },
  12 | text: { type: String, trim: true, maxlength: 5000 },
  13 | isCorrect: { type: Boolean, default: null },
  14 | pointsAwarded: { type: Number, default: null },
  16 | needsManualGrading: { type: Boolean, default: false },
  24 | questionId: { type: mongoose.Schema.Types.ObjectId, required: true },
  25 | optionIds: { type: [mongoose.Schema.Types.ObjectId], default: [] }
  32 | examId: { type: mongoose.Schema.Types.ObjectId, ref: "OnlineExam", required: true },
  33 | serviceAccessId: { type: mongoose.Schema.Types.ObjectId, ref: "ServiceAccess", required: true },
  34 | providerId: { type: mongoose.Schema.Types.ObjectId, ref: "ProviderProfile", required: true },
  35 | attemptNumber: { type: Number, required: true, min: 1 },
  36 | status: { type: String, enum: ["in_progress", "submitted", "graded", "expired"], default: "in_progress" },
  37 | startedAt: { type: Date, required: true },
  38 | expiresAt: { type: Date, required: true },
  40 | isExpired: { type: Boolean, default: false },
  44 | resultsReleased: { type: Boolean, default: true },
  47 | questionOrder: { type: [mongoose.Schema.Types.ObjectId], default: undefined },
  48 | optionOrders: { type: [optionOrderSchema], default: undefined },
  49 | answers: { type: [answerSchema], default: [] },
  54 | passed: { type: Boolean, default: null }
  59 | examAttemptSchema.index({ serviceAccessId: 1, attemptNumber: 1 }, { unique: true });
  62 | { unique: true, partialFilterExpression: { status: "in_progress" }, name: "one_open_attempt_per_application" }
```

Explicit index registrations:

- `59: { serviceAccessId: 1, attemptNumber: 1 }, { unique: true });`
- `60: `
- `64: { examId: 1, status: 1 });`
- `65: { status: 1, submittedAt: 1 });`

## ExceptionalCancellationRequest — Client

Source: `apps/client/api/src/models/ExceptionalCancellationRequest.js`

Declared model(s): ExceptionalCancellationRequest; explicit collection: Mongoose naming / see source; refs: ServiceRequest, User

```js
  12 | type: mongoose.Schema.Types.ObjectId,
  13 | ref: "ServiceRequest",
  14 | required: true,
  15 | index: true
  19 | type: mongoose.Schema.Types.ObjectId,
  20 | ref: "User",
  21 | required: true,
  22 | index: true
  26 | type: String,
  27 | enum: ["patient", "provider"],
  28 | required: true
  32 | type: String,
  33 | required: true,
  38 | type: String,
  40 | default: null
  44 | type: String,
  45 | enum: EXCEPTIONAL_CANCELLATION_STATUSES,
  46 | default: "pending_review",
  47 | index: true
  51 | type: String,
  52 | required: true
  57 | type: String,
  58 | default: null
  62 | type: String,
  64 | default: null
  68 | type: Date,
  69 | default: null
```

Explicit index registrations:

- `79: `

## Interview — Client

Source: `apps/client/api/src/models/Interview.js`

Declared model(s): Interview; explicit collection: Mongoose naming / see source; refs: ProviderApplication, ProviderProfile

```js
   9 | reason: { type: String, trim: true, minlength: 5, maxlength: 500, required: true },
  10 | preferredTimes: { type: String, trim: true, maxlength: 300 },
  11 | requestedAt: { type: Date, required: true },
  12 | status: { type: String, enum: ["pending", "approved", "declined"], default: "pending" },
  21 | applicationId: { type: mongoose.Schema.Types.ObjectId, ref: "ProviderApplication", required: true },
  22 | providerId: { type: mongoose.Schema.Types.ObjectId, ref: "ProviderProfile" },
  23 | interviewType: { type: String, enum: ["online", "offline"], required: true },
  24 | scheduledAt: { type: Date, required: true },
  26 | meetingUrl: { type: String, trim: true },
  27 | location: { type: String, trim: true },
  28 | description: { type: String, trim: true },
  29 | interviewerName: { type: String, trim: true },
  31 | type: String,
  32 | enum: ["scheduled", "confirmed", "completed", "cancelled", "rescheduled", "absent"],
  33 | default: "scheduled"
  35 | result: { type: String, enum: ["pending", "passed", "failed", "absent"], default: "pending" },
  37 | rescheduleRequest: { type: rescheduleRequestSchema, default: undefined }
```

Explicit index registrations:

- `42: { applicationId: 1 });`
- `43: { status: 1, scheduledAt: 1 });`

## Ledger — Client

Source: `apps/client/api/src/models/Ledger.js`

Declared model(s): Ledger; explicit collection: Mongoose naming / see source; refs: ProviderProfile

```js
   6 | type: mongoose.Schema.Types.ObjectId,
   7 | ref: "ProviderProfile",
   8 | required: true,
   9 | index: true
  14 | type: {
  15 | type: String,
  16 | enum: ["welcome_credit", "top_up", "commission", "adjustment"],
  17 | required: true,
  18 | index: true
  22 | type: Number,
  23 | required: true,
  30 | type: Number,
  31 | required: true,
  37 | type: String,
  38 | default: null
  41 | type: String,
  42 | required: true
  45 | type: String,
  47 | default: null
  50 | type: mongoose.Schema.Types.ObjectId,
  51 | default: null
  54 | type: new mongoose.Schema({ bookingPrice: Number, rate: Number }, { _id: false }),
  55 | default: null
  60 | type: String,
  61 | enum: ["booking", "topup_notice", "admin_adjustment"],
  62 | default: null
  65 | type: mongoose.Schema.Types.ObjectId,
  66 | default: null
  69 | type: String,
  71 | default: null
  90 | ledgerSchema.index({ idempotencyKey: 1 }, { unique: true });
  91 | ledgerSchema.index({ type: 1, createdAt: -1 });
```

Explicit index registrations:

- `86: { providerId: 1, createdAt: -1 });`
- `90: { idempotencyKey: 1 }, { unique: true });`
- `91: { type: 1, createdAt: -1 });`

## Notification — Client

Source: `apps/client/api/src/models/Notification.js`

Declared model(s): Notification; explicit collection: Mongoose naming / see source; refs: User

```js
   6 | type: mongoose.Schema.Types.ObjectId,
   7 | ref: "User",
   8 | required: true,
   9 | index: true
  12 | type: String,
  13 | enum: ["patient", "provider", "admin", "all"],
  14 | default: "all"
  16 | type: {
  17 | type: String,
  18 | required: true,
  22 | type: String,
  23 | required: true,
  27 | type: String,
  28 | required: true,
  32 | type: String,
  36 | type: String,
  40 | type: String,
  41 | enum: ["booking", "request", "offer", "verification", "application", "topup", "system", "service_access", "service", "assessment", "interview", "report", "review", "community_post", null],
  42 | default: null
  45 | type: mongoose.Schema.Types.ObjectId,
  46 | default: null
  52 | type: Boolean,
  53 | default: false,
  54 | index: true
  57 | type: Date,
  58 | default: null
  69 | notificationSchema.index({ eventKey: 1 }, { unique: true, partialFilterExpression: { eventKey: { $type: "string" } } });
```

Explicit index registrations:

- `66: { userId: 1, createdAt: -1 });`
- `67: { userId: 1, updatedAt: -1, _id: -1 });`
- `68: { userId: 1, readAt: 1, createdAt: -1 });`
- `69: { eventKey: 1 }, { unique: true, partialFilterExpression: { eventKey: { $type: "string" } } });`

## OTPCode — Client

Source: `apps/client/api/src/models/OTPCode.js`

Declared model(s): OTPCode; explicit collection: Mongoose naming / see source; refs: none found literally

```js
   7 | type: String,
   8 | required: true,
  14 | type: String,
  15 | required: true,
  16 | select: false
  20 | type: String,
  21 | enum: ["sign_in", "email_verification", "password_reset"],
  22 | required: true
  26 | type: Date,
  27 | required: true
  31 | type: Number,
  32 | default: 0,
  33 | min: 0
  37 | type: Date,
  38 | default: null
  42 | type: Date,
  43 | default: null
  47 | type: String,
  48 | default: null,
  49 | select: false
  53 | type: Date,
  54 | default: null
```

Explicit index registrations:

- `62: `
- `67: { email: 1, purpose: 1, consumedAt: 1, createdAt: -1 });`

## Offer — Client

Source: `apps/client/api/src/models/Offer.js`

Declared model(s): Offer; explicit collection: Mongoose naming / see source; refs: PatientRequest, ProviderProfile, User

```js
  21 | type: mongoose.Schema.Types.ObjectId,
  22 | ref: "PatientRequest",
  23 | required: true,
  24 | index: true
  27 | type: mongoose.Schema.Types.ObjectId,
  28 | ref: "ProviderProfile",
  29 | required: true,
  30 | index: true
  33 | type: mongoose.Schema.Types.ObjectId,
  34 | ref: "User",
  35 | required: true,
  36 | index: true
  39 | type: String,
  40 | enum: ["offer", "counter"],
  41 | default: "offer"
  44 | type: Number,
  45 | required: true,
  46 | min: 0
  49 | type: String,
  51 | default: null
  54 | type: Date,
  55 | required: true
  58 | type: Number,
  59 | required: true,
  60 | min: 1
  63 | type: String,
  64 | enum: OFFER_STATUSES,
  65 | default: "sent",
  66 | index: true
  69 | type: Date,
  70 | default: null
  73 | type: Date,
  74 | default: null
  77 | type: Date,
  78 | default: null
  86 | offerSchema.index({ requestId: 1, providerId: 1 }, { unique: true });
  88 | offerSchema.index({ requestId: 1 }, { unique: true, partialFilterExpression: { status: "accepted" }, name: "one_accepted_offer_per_request" });
```

Explicit index registrations:

- `86: { requestId: 1, providerId: 1 }, { unique: true });`
- `87: { providerUserId: 1, createdAt: -1 });`
- `88: { requestId: 1 }, { unique: true, partialFilterExpression: { status: "accepted" }, name: "one_accepted_offer_per_request" });`

## OnlineExam — Client

Source: `apps/client/api/src/models/OnlineExam.js`

Declared model(s): OnlineExam; explicit collection: Mongoose naming / see source; refs: ServiceCatalog, ServiceCategory

```js
   9 | type: { type: String, enum: ["mcq", "multi_select", "true_false", "short_answer", "essay"] },
  15 | isRequired: { type: Boolean, default: true },
  17 | options: { type: [optionSchema], default: undefined },
  19 | correctOptionIds: { type: [mongoose.Schema.Types.ObjectId], default: undefined },
  33 | categoryId: { type: mongoose.Schema.Types.ObjectId, ref: "ServiceCategory" },
  34 | catalogId: { type: mongoose.Schema.Types.ObjectId, ref: "ServiceCatalog" },
  41 | randomizeQuestions: { type: Boolean, default: false },
  42 | randomizeAnswers: { type: Boolean, default: false },
  43 | showResultsPolicy: { type: String, default: "immediate" },
  44 | showCorrectAnswersAfterGrading: { type: Boolean, default: false },
  45 | timezone: { type: String, default: "Africa/Cairo" },
  49 | questions: { type: [questionSchema], default: [] },
```

Explicit index registrations:



## PatientCaptureSession — Client

Source: `apps/client/api/src/models/PatientCaptureSession.js`

Declared model(s): PatientCaptureSession; explicit collection: Mongoose naming / see source; refs: User, UserDocument

```js
   4 | _id: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
   5 | captureId: { type: String, required: true },
   6 | secretHash: { type: String, required: true },
   7 | state: { type: String, enum: ['open', 'completed', 'cancelled'], required: true },
   8 | issuedAt: { type: Date, required: true },
   9 | expiresAt: { type: Date, required: true },
  10 | documentId: { type: mongoose.Schema.Types.ObjectId, ref: 'UserDocument', default: null },
```

Explicit index registrations:

- `14: { expiresAt: 1 }, { expireAfterSeconds: 0 });`

## PatientProfile — Client

Source: `apps/client/api/src/models/PatientProfile.js`

Declared model(s): PatientProfile; explicit collection: Mongoose naming / see source; refs: User

```js
  10 | careNeeds: { type: [{ type: String, enum: CARE_NEED_CODES }], default: undefined },
  11 | conditions: { type: [{ type: String, trim: true }], default: undefined },
  12 | chronicDiseases: { type: [{ type: String, trim: true }], default: undefined },
  13 | currentProblems: { type: String, trim: true },
  14 | specialCareNeeds: { type: String, trim: true },
  15 | surgeries: { type: [{ type: String, trim: true }], default: undefined },
  16 | allergies: { type: [{ type: String, trim: true }], default: undefined },
  17 | medications: { type: [{ type: String, trim: true }], default: undefined },
  19 | level: { type: String, enum: MOBILITY_LEVELS },
  20 | notes: { type: String, trim: true }
  22 | notes: { type: String, trim: true },
  31 | shareWithProviders: { type: Boolean, default: true },
  48 | type: mongoose.Schema.Types.ObjectId,
  49 | ref: "User",
  50 | required: true,
  51 | unique: true
  55 | type: String,
  56 | required: true,
  61 | type: Date
  65 | type: String,
  66 | enum: ["male", "female"]
  70 | photoKey: { type: String, select: false },
  71 | photoUrl: { type: String },
  73 | preferredLanguage: { type: String, enum: LANGUAGES },
  77 | type: String,
  84 | type: String,
  89 | type: String,
  95 | type: String,
  99 | street: { type: String, trim: true },
 100 | building: { type: String, trim: true },
 101 | floor: { type: String, trim: true },
 102 | apartment: { type: String, trim: true },
 103 | landmark: { type: String, trim: true },
 106 | type: { type: String, enum: ["Point"] },
 107 | coordinates: { type: [Number], default: undefined } // [longitude, latitude]
 112 | name: { type: String, trim: true },
 113 | relation: { type: String, trim: true },
 114 | phone: { type: String, trim: true }
 117 | healthInfo: { type: healthInfoSchema, select: false },
 120 | verificationRevision: { type: Number, default: 0 },
 122 | type: String,
 123 | enum: ["none", "pending", "verified", "rejected"],
 124 | default: "none"
```

Explicit index registrations:



## PatientRequest — Client

Source: `apps/client/api/src/models/PatientRequest.js`

Declared model(s): PatientRequest; explicit collection: Mongoose naming / see source; refs: Booking, Offer, PatientProfile, ProviderProfile, ServiceCatalog, User

```js
  20 | type: mongoose.Schema.Types.ObjectId,
  21 | ref: "PatientProfile",
  22 | required: true,
  23 | index: true
  26 | type: mongoose.Schema.Types.ObjectId,
  27 | ref: "User",
  28 | required: true,
  29 | index: true
  32 | type: mongoose.Schema.Types.ObjectId,
  33 | ref: "ServiceCatalog",
  34 | required: true,
  35 | index: true
  37 | type: {
  38 | type: String,
  39 | enum: REQUEST_TYPES,
  40 | default: "public"
  43 | type: mongoose.Schema.Types.ObjectId,
  44 | ref: "ProviderProfile",
  45 | default: null
  48 | type: String,
  49 | required: true,
  53 | governorate: { type: String, required: true, trim: true },
  54 | city: { type: String, required: true, trim: true },
  55 | street: { type: String, required: true, trim: true },
  56 | buildingNumber: { type: String, trim: true },
  57 | apartmentNumber: { type: String, trim: true },
  58 | locationNotes: { type: String, trim: true }
  61 | type: new mongoose.Schema(
  63 | type: {
  64 | type: String,
  65 | enum: ["Point"]
  68 | type: [Number] // [lng, lat]
  73 | default: undefined
  76 | from: { type: Date, required: true },
  77 | to: { type: Date, default: null }
  80 | type: Number,
  81 | min: 0,
  82 | default: null
  84 | minPriceSnapshot: { type: Number, min: 0, default: null },
  85 | currency: { type: String, default: "EGP" },
  86 | notes: { type: String, trim: true, maxlength: 1000, default: null },
  87 | offersCount: { type: Number, default: 0, min: 0 },
  89 | type: String,
  90 | enum: REQUEST_MARKETPLACE_STATUSES,
  91 | default: "open",
  92 | index: true
  95 | type: Date,
  96 | required: true,
  97 | index: true
 104 | type: String,
 106 | default: null
 109 | action: { type: String, enum: ["accepted", "declined", "countered", null], default: null },
 110 | at: { type: Date, default: null },
 111 | reason: { type: String, trim: true, default: null }
 114 | type: mongoose.Schema.Types.ObjectId,
 115 | ref: "Offer",
 116 | default: null
 119 | type: mongoose.Schema.Types.ObjectId,
 120 | ref: "Booking",
 121 | default: null
 123 | assignedAt: { type: Date, default: null }
 130 | patientRequestSchema.index({ type: 1, status: 1, assignedOfferId: 1, assignedBookingId: 1, expiresAt: 1, _id: 1 });
```

Explicit index registrations:

- `130: { type: 1, status: 1, assignedOfferId: 1, assignedBookingId: 1, expiresAt: 1, _id: 1 });`
- `131: { status: 1, expiresAt: 1, "address.governorate": 1 });`
- `132: { catalogId: 1, status: 1, createdAt: -1 });`
- `133: { targetProviderId: 1, status: 1, createdAt: -1 });`
- `134: { coordinates: "2dsphere" }, { sparse: true });`

## PatientVerification — Client

Source: `apps/client/api/src/models/PatientVerification.js`

Declared model(s): PatientVerification; explicit collection: Mongoose naming / see source; refs: PatientProfile, PatientVerification, User, UserDocument

```js
   6 | type: mongoose.Schema.Types.ObjectId,
   7 | ref: "PatientProfile",
   8 | required: true,
   9 | index: true
  12 | type: mongoose.Schema.Types.ObjectId,
  13 | ref: "User",
  14 | required: true,
  15 | index: true
  20 | type: String,
  22 | default: null
  25 | type: String,
  27 | default: null
  31 | type: mongoose.Schema.Types.ObjectId,
  32 | ref: "UserDocument",
  33 | default: null
  36 | type: mongoose.Schema.Types.ObjectId,
  37 | ref: "UserDocument",
  38 | default: null
  43 | type: String,
  45 | default: null
  48 | type: String,
  50 | default: null
  53 | type: String,
  54 | enum: ["pending", "verified", "rejected"],
  55 | default: "pending",
  56 | index: true
  59 | type: String,
  61 | default: null
  64 | reusableEvidenceSlots: { type: [String], enum: ['idDocument','idBackDocument','selfie'], default: undefined },
  65 | previousVerificationId: { type: mongoose.Schema.Types.ObjectId, ref: 'PatientVerification' },
  67 | evidenceVersion: { type: Number, enum: [1, 2] },
  68 | idBackDocumentId: { type: mongoose.Schema.Types.ObjectId },
  69 | idBackDocumentKey: { type: String, trim: true },
  70 | idBackDocumentSha256: { type: String, match: /^[a-f0-9]{64}$/ },
  71 | idDocumentSha256: { type: String, match: /^[a-f0-9]{64}$/ },
  72 | selfieSha256: { type: String, match: /^[a-f0-9]{64}$/ },
  79 | type: new mongoose.Schema({
  80 | state: { type: String, enum: ['queued','processing','completed','unavailable'] },
  84 | }, { _id: false }), default: undefined
  87 | type: Date,
  88 | default: Date.now
  91 | type: Date,
  92 | default: null
  96 | type: Date,
  97 | default: null
 100 | type: mongoose.Schema.Types.ObjectId,
 101 | default: null
 104 | type: String,
 105 | default: null
 117 | patientVerificationSchema.index({ patientId: 1 }, { unique: true, partialFilterExpression: { status: 'pending' } });
```

Explicit index registrations:

- `113: { patientUserId: 1, createdAt: -1 });`
- `115: { status: 1, 'ai.state': 1, 'ai.nextAttemptAt': 1 }, { partialFilterExpression: { 'ai.state': { $exists: true } } });`
- `116: { status: 1, 'ai.state': 1, 'ai.leaseUntil': 1 }, { partialFilterExpression: { 'ai.state': { $exists: true } } });`
- `117: { patientId: 1 }, { unique: true, partialFilterExpression: { status: 'pending' } });`

## PracticalExam — Client

Source: `apps/client/api/src/models/PracticalExam.js`

Declared model(s): PracticalExam; explicit collection: Mongoose naming / see source; refs: ProviderApplication, ProviderProfile, ServiceAccess, ServiceCatalog

```js
   8 | examType: { type: String, enum: ["online", "offline"], required: true },
   9 | scheduledAt: { type: Date, required: true },
  11 | timezone: { type: String, default: "Africa/Cairo" },
  12 | meetingPlatform: { type: String, trim: true },
  13 | meetingUrl: { type: String, trim: true },
  14 | locationName: { type: String, trim: true },
  15 | location: { type: String, trim: true },
  16 | governorate: { type: String, trim: true },
  17 | locationDetails: { type: String, trim: true },
  18 | description: { type: String, trim: true },
  19 | rescheduledAt: { type: Date, required: true },
  21 | reason: { type: String, trim: true }
  28 | reason: { type: String, trim: true, minlength: 5, maxlength: 500, required: true },
  29 | preferredTimes: { type: String, trim: true, maxlength: 300 },
  30 | requestedAt: { type: Date, required: true },
  31 | status: { type: String, enum: ["pending", "approved", "declined"], default: "pending" },
  41 | type: mongoose.Schema.Types.ObjectId,
  42 | ref: "ProviderApplication",
  43 | required: function () {
  47 | serviceAccessId: { type: mongoose.Schema.Types.ObjectId, ref: "ServiceAccess" },
  48 | providerId: { type: mongoose.Schema.Types.ObjectId, ref: "ProviderProfile" },
  49 | catalogId: { type: mongoose.Schema.Types.ObjectId, ref: "ServiceCatalog" },
  52 | type: [
  56 | passed: { type: Boolean, default: null },
  57 | score: { type: Number, default: null },
  62 | default: undefined
  64 | requiredSkills: { type: [String], default: undefined },
  65 | criteria: { type: [String], default: undefined },
  66 | examType: { type: String, enum: ["online", "offline"], required: true },
  67 | scheduledAt: { type: Date, required: true },
  69 | timezone: { type: String, default: "Africa/Cairo" },
  70 | meetingPlatform: { type: String, trim: true },
  71 | meetingUrl: { type: String, trim: true },
  72 | locationName: { type: String, trim: true },
  73 | location: { type: String, trim: true },
  74 | governorate: { type: String, trim: true },
  75 | locationDetails: { type: String, trim: true },
  76 | description: { type: String, trim: true },
  79 | type: String,
  80 | enum: ["scheduled", "confirmed", "completed", "cancelled", "rescheduled", "absent"],
  81 | default: "scheduled"
  83 | result: { type: String, enum: ["pending", "passed", "failed", "absent"], default: "pending" },
  90 | reschedulingHistory: { type: [reschedulingHistorySchema], default: undefined },
  91 | rescheduleRequest: { type: rescheduleRequestSchema, default: undefined }
```

Explicit index registrations:

- `96: { applicationId: 1 });`
- `97: { serviceAccessId: 1 });`
- `98: { status: 1, scheduledAt: 1 });`

## Profession — Client

Source: `apps/client/api/src/models/Profession.js`

Declared model(s): Profession; explicit collection: Mongoose naming / see source; refs: none found literally

```js
   9 | key: { type: String, required: true },
  13 | required: { type: Boolean, default: true },
  16 | expiryRequired: { type: Boolean, default: false },
  17 | displayOrder: { type: Number, default: 0 },
  27 | type: String,
  31 | type: String,
  33 | default: null
  37 | type: String,
  41 | type: String,
  45 | type: String,
  49 | type: [String],
  50 | default: undefined
  53 | type: Boolean,
  54 | default: true
  75 | documentRequirements: { type: [documentRequirementSchema], default: undefined },
  92 | professionSchema.index({ name: 1 }, { unique: true, partialFilterExpression: { name: { $type: "string" } } });
  93 | professionSchema.index({ code: 1 }, { unique: true, partialFilterExpression: { code: { $type: "string" } } });
```

Explicit index registrations:

- `92: { name: 1 }, { unique: true, partialFilterExpression: { name: { $type: "string" } } });`
- `93: { code: 1 }, { unique: true, partialFilterExpression: { code: { $type: "string" } } });`

## ProviderApplication — Client

Source: `apps/client/api/src/models/ProviderApplication.js`

Declared model(s): ProviderApplication; explicit collection: Mongoose naming / see source; refs: Profession, ProviderProfile

```js
   7 | type: mongoose.Schema.Types.ObjectId,
   8 | ref: "ProviderProfile",
   9 | required: true
  15 | type: mongoose.Schema.Types.ObjectId,
  16 | ref: "Profession",
  17 | default: null
  21 | type: String,
  22 | required: true,
  27 | type: Date,
  28 | required: true
  32 | type: String,
  33 | enum: [
  41 | default: "draft"
  45 | reviewRevision: { type: Number, default: 0, min: 0 },
  47 | type: Date,
  48 | default: null
  52 | type: Date,
  53 | default: null
  57 | type: String,
  58 | default: null
  62 | type: String,
  64 | default: null
  70 | type: Date,
  71 | default: null
  74 | type: mongoose.Schema.Types.ObjectId,
  75 | default: null
  78 | type: String,
  80 | default: null
  94 | providerApplicationSchema.index({ providerId: 1 }, { unique: true });
```

Explicit index registrations:

- `87: {`
- `94: { providerId: 1 }, { unique: true });`

## ProviderBalance — Client

Source: `apps/client/api/src/models/ProviderBalance.js`

Declared model(s): ProviderBalance; explicit collection: Mongoose naming / see source; refs: ProviderProfile, User

```js
   6 | type: mongoose.Schema.Types.ObjectId,
   7 | ref: "ProviderProfile",
   8 | required: true,
   9 | unique: true,
  10 | index: true
  13 | type: mongoose.Schema.Types.ObjectId,
  14 | ref: "User",
  15 | required: true,
  16 | index: true
  19 | type: Number,
  20 | default: 0
  23 | type: String,
  24 | default: "EGP"
  27 | type: Number,
  28 | default: 0.15, // 15% default platform commission
  29 | min: 0,
  30 | max: 1
  33 | type: Boolean,
  34 | default: false
  37 | type: Date,
  38 | default: Date.now
```

Explicit index registrations:



## ProviderDocument — Client

Source: `apps/client/api/src/models/ProviderDocument.js`

Declared model(s): ProviderDocument; explicit collection: Mongoose naming / see source; refs: ProviderApplication, ProviderDocument, ProviderProfile, ServiceAccess

```js
  44 | type: mongoose.Schema.Types.ObjectId,
  45 | ref: "ProviderApplication",
  46 | required: function () {
  51 | type: mongoose.Schema.Types.ObjectId,
  52 | ref: "ServiceAccess",
  53 | default: null
  56 | type: mongoose.Schema.Types.ObjectId,
  57 | ref: "ProviderProfile",
  58 | required: true
  60 | documentType: { type: String, required: true, validate: { validator: isDocumentType, message: "Invalid document type" } },
  61 | requirementKey: { type: String, match: DOCUMENT_KEY_PATTERN },
  62 | version: { type: Number, default: 1, min: 1 },
  63 | isActiveVersion: { type: Boolean, default: true },
  64 | previousDocumentId: { type: mongoose.Schema.Types.ObjectId, ref: "ProviderDocument", default: null },
  65 | userDocumentId: { type: mongoose.Schema.Types.ObjectId, default: null },
  66 | expiresAt: { type: Date, default: null },
  67 | fileUrl: { type: String, required: true, trim: true }, // opaque, never logged
  68 | fileName: { type: String, required: true, trim: true },
  69 | status: { type: String, enum: DOCUMENT_STATUSES, required: true, default: "pending" },
  70 | rejectionReason: { type: String, trim: true, maxlength: 500, default: null },
  71 | reviewedAt: { type: Date, default: null },
  72 | reviewedBy: { type: mongoose.Schema.Types.ObjectId, default: null } // an Admin staff id; never written here
```

Explicit index registrations:

- `78: { applicationId: 1, documentType: 1 });`
- `79: { serviceAccessId: 1, requirementKey: 1, isActiveVersion: 1 });`
- `80: { providerId: 1 });`

## ProviderFollow — Client

Source: `apps/client/api/src/models/ProviderFollow.js`

Declared model(s): ProviderFollow; explicit collection: Mongoose naming / see source; refs: ProviderProfile, User

```js
   3 | patientId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
   4 | providerId: { type: mongoose.Schema.Types.ObjectId, ref: 'ProviderProfile', required: true },
   6 | schema.index({ patientId: 1, providerId: 1 }, { unique: true });
```

Explicit index registrations:

- `6: { patientId: 1, providerId: 1 }, { unique: true });`
- `7: { providerId: 1 });`
- `8: { patientId: 1, createdAt: -1, _id: -1 });`

## ProviderIdentityCheck — Client

Source: `apps/client/api/src/models/ProviderIdentityCheck.js`

Declared model(s): ProviderIdentityCheck; explicit collection: Mongoose naming / see source; refs: none found literally

```js
   5 | applicationId:{type:mongoose.Schema.Types.ObjectId,required:true}, providerId:{type:mongoose.Schema.Types.ObjectId,required:true}, userId:{type:mongoose.Schema.Types.ObjectId,required:true}, submittedAt:{type:Date,required:true},
   6 | status:{type:String,enum:['pending'],default:'pending'}, state:{type:String,enum:['open','completed','cancelled'],required:true},
   8 | evidenceVersion:{type:Number,default:2},idDocumentId:mongoose.Schema.Types.ObjectId,idBackDocumentId:mongoose.Schema.Types.ObjectId,idDocumentKey:String,idBackDocumentKey:String,idDocumentSha256:String,idBackDocumentSha256:String,selfieKey:String,selfieSha256:String,
  10 | supersededSelfies:{type:[new mongoose.Schema({key:String,sha256:String,supersededAt:Date},{_id:false})],default:undefined},
  12 | ai:{type:new mongoose.Schema({state:String,consentVersion:String,consentAt:Date,attempts:Number,nextAttemptAt:Date,lease:String,leaseUntil:Date,finishedAt:Date,result:{version:String,recommendation:String,checks:mongoose.Schema.Types.Mixed}},{_id:false}),default:undefined}
  14 | schema.index({applicationId:1,submittedAt:1},{unique:true});
```

Explicit index registrations:

- `14: {applicationId:1,submittedAt:1},{unique:true});`
- `15: {status:1,'ai.state':1,'ai.nextAttemptAt':1},{partialFilterExpression:{'ai.state':{$exists:true}}});`
- `16: {status:1,'ai.state':1,'ai.leaseUntil':1},{partialFilterExpression:{'ai.state':{$exists:true}}});`

## ProviderProfile — Client

Source: `apps/client/api/src/models/ProviderProfile.js`

Declared model(s): ProviderProfile; explicit collection: Mongoose naming / see source; refs: Profession, User

```js
   7 | type: mongoose.Schema.Types.ObjectId,
   8 | ref: "User",
   9 | required: true,
  10 | unique: true
  14 | type: mongoose.Schema.Types.ObjectId,
  15 | ref: "Profession",
  16 | required: true
  20 | type: String,
  21 | required: true,
  26 | type: String,
  27 | default: null
  32 | type: String,
  33 | default: null,
  34 | select: false
  38 | type: String,
  43 | type: Number,
  44 | min: 0,
  45 | default: 0
  67 | type: String,
  68 | enum: [
  83 | type: new mongoose.Schema(
  85 | type: {
  86 | type: String,
  87 | enum: ["Point"]
  90 | type: [Number]
  95 | default: undefined
 100 | type: Boolean,
 101 | default: true
 104 | documentRevision: { type: Number, default: 0, min: 0, select: false },
 106 | type: Boolean,
 107 | default: false
 111 | type: Number,
 112 | default: 0,
 113 | min: 0,
 114 | max: 5
 118 | type: Number,
 119 | default: 0,
 120 | min: 0
 123 | simulationFinanceVersion: { type: Number, default: 0, select: false },
 125 | type: Number,
 126 | default: 0
```

Explicit index registrations:

- `135: { isApproved: 1, ratingAvg: -1, ratingCount: -1, yearsOfExperience: -1, _id: 1 });`
- `136: { isApproved: 1, yearsOfExperience: -1, ratingAvg: -1, _id: 1 });`
- `137: { isApproved: 1, ratingCount: -1, ratingAvg: -1, _id: 1 });`
- `139: {`

## ProviderVerification — Client

Source: `apps/client/api/src/models/ProviderVerification.js`

Declared model(s): ProviderVerification; explicit collection: Mongoose naming / see source; refs: ProviderProfile, User, UserDocument

```js
  15 | type: String,
  16 | enum: VERIFICATION_STAGE_STATUSES,
  17 | default: "not_started"
  20 | type: String,
  22 | default: null
  25 | type: String,
  27 | default: null
  30 | type: String, // Admin ID or system identifier
  31 | default: null
  34 | type: Date,
  35 | default: null
  38 | type: String, // e.g. "manual_document_review", "online_syndicate_registry_check", "in_person_interview"
  40 | default: null
  43 | type: mongoose.Schema.Types.ObjectId,
  44 | ref: "UserDocument"
  53 | type: mongoose.Schema.Types.ObjectId,
  54 | ref: "ProviderProfile",
  55 | required: true,
  56 | unique: true,
  57 | index: true
  61 | type: mongoose.Schema.Types.ObjectId,
  62 | ref: "User",
  63 | required: true,
  64 | unique: true,
  65 | index: true
  70 | type: stageDetailsSchema,
  71 | default: () => ({ status: "not_started" })
  76 | type: stageDetailsSchema,
  77 | default: () => ({ status: "not_started" })
  82 | type: stageDetailsSchema,
  83 | default: () => ({ status: "not_started" })
  88 | type: stageDetailsSchema,
  89 | default: () => ({ status: "not_started" })
  93 | type: String,
  94 | enum: ["unverified", "in_progress", "verified", "rejected"],
  95 | default: "unverified",
  96 | index: true
```

Explicit index registrations:



## Rating — Client

Source: `apps/client/api/src/models/Rating.js`

Declared model(s): Rating; explicit collection: Mongoose naming / see source; refs: Booking, ProviderProfile, User

```js
   6 | type: mongoose.Schema.Types.ObjectId,
   7 | ref: "Booking",
   8 | required: true,
   9 | unique: true,
  10 | index: true
  13 | type: mongoose.Schema.Types.ObjectId,
  14 | ref: "User",
  15 | required: true,
  16 | index: true
  19 | type: mongoose.Schema.Types.ObjectId,
  20 | ref: "ProviderProfile",
  21 | required: true,
  22 | index: true
  25 | type: Number,
  26 | required: true,
  28 | min: 1,
  29 | max: 5
  31 | visibility: { type: String, enum: ["published", "hidden", "rejected"], default: "published" },
  37 | type: String,
  39 | default: null
```

Explicit index registrations:

- `47: { providerProfileId: 1, createdAt: -1 });`
- `49: { patientUserId: 1, createdAt: -1 });`

## RefreshToken — Client

Source: `apps/client/api/src/models/RefreshToken.js`

Declared model(s): RefreshToken; explicit collection: Mongoose naming / see source; refs: User

```js
   7 | type: mongoose.Schema.Types.ObjectId,
   8 | ref: "User",
   9 | required: true
  13 | type: String,
  14 | required: true,
  15 | select: false
  19 | type: Date,
  20 | required: true
  25 | type: Date,
  26 | required: true
  29 | sessionVersion: { type: Number, default: 0, min: 0 },
  32 | type: Date,
  33 | default: null
```

Explicit index registrations:

- `41: { userId: 1, revokedAt: 1 });`
- `44: `

## Service — Client

Source: `apps/client/api/src/models/Service.js`

Declared model(s): Service; explicit collection: Mongoose naming / see source; refs: Profession, ProviderProfile, ServiceCatalog, ServiceCategory

```js
  15 | type: mongoose.Schema.Types.ObjectId,
  16 | ref: "ProviderProfile",
  17 | required: true,
  18 | index: true
  22 | type: mongoose.Schema.Types.ObjectId,
  23 | ref: "Profession",
  24 | required: true,
  25 | index: true
  29 | type: mongoose.Schema.Types.ObjectId,
  30 | ref: "ServiceCategory",
  31 | default: null,
  32 | index: true
  36 | type: mongoose.Schema.Types.ObjectId,
  37 | ref: "ServiceCatalog",
  38 | default: null,
  39 | index: true
  43 | type: String,
  44 | required: true,
  49 | type: String,
  50 | required: true,
  55 | type: Number,
  56 | required: true,
  57 | min: 0
  61 | type: String,
  62 | default: "EGP",
  68 | type: Number,
  69 | required: true,
  70 | min: 1
  75 | governorate: { type: String, trim: true, required: true },
  76 | city: { type: String, trim: true, required: true }
  81 | type: String,
  82 | default: null,
  87 | type: String,
  88 | enum: PUBLICATION_STATUSES,
  89 | default: "draft",
  90 | index: true
  94 | type: String,
  95 | enum: MODERATION_STATUSES,
  96 | default: "pending_review",
  97 | index: true
 101 | type: String, // Admin identifier
 102 | default: null
 106 | type: Date,
 107 | default: null
 111 | type: String,
 113 | default: null
 117 | type: String,
 119 | default: null
 123 | type: Date,
 124 | default: null
 128 | type: Number,
 129 | default: 1
```

Explicit index registrations:

- `138: { publicationStatus: 1, moderationStatus: 1, professionId: 1 });`
- `139: { providerId: 1, publicationStatus: 1 });`

## ServiceAccess — Client

Source: `apps/client/api/src/models/ServiceAccess.js`

Declared model(s): ServiceAccess; explicit collection: Mongoose naming / see source; refs: ProviderProfile, ServiceCatalog, User

```js
  30 | status: { type: String, required: true },
  31 | at: { type: Date, required: true },
  32 | actor: { type: String, enum: ["provider", "admin", "system"], required: true },
  33 | by: { type: mongoose.Schema.Types.ObjectId },
  34 | note: { type: String, trim: true, maxlength: 500 },
  35 | meta: { type: mongoose.Schema.Types.Mixed }
  43 | type: mongoose.Schema.Types.ObjectId,
  44 | ref: "ProviderProfile",
  45 | required: true,
  46 | index: true
  49 | type: mongoose.Schema.Types.ObjectId,
  50 | ref: "User",
  51 | index: true
  54 | type: mongoose.Schema.Types.ObjectId,
  55 | ref: "ServiceCatalog",
  56 | required: true,
  57 | index: true
  60 | type: String,
  61 | enum: [...SERVICE_APPLICATION_STATUSES, ...LEGACY_STATUSES],
  62 | default: "submitted",
  63 | index: true
  65 | requestedAt: { type: Date, default: null },
  66 | providerNote: { type: String, trim: true, maxlength: 1000 },
  67 | applicationData: { type: mongoose.Schema.Types.Mixed, default: undefined },
  68 | requirementsStatus: { type: String },
  69 | requirementsNote: { type: String },
  71 | type: new mongoose.Schema(
  76 | response: { type: String, trim: true, maxlength: 2000 },
  81 | default: undefined
  84 | type: new mongoose.Schema(
  86 | type: String,
  94 | scheduledTimezone: { type: String, trim: true, default: "Africa/Cairo" },
  95 | assignmentNote: { type: String, trim: true, maxlength: 1000 },
 104 | default: undefined
 106 | approvedAt: { type: Date },
 107 | reviewedAt: { type: Date, default: null },
 108 | reviewedBy: { type: mongoose.Schema.Types.ObjectId, default: null },
 109 | reviewStartedAt: { type: Date, default: null },
 110 | reviewStartedBy: { type: mongoose.Schema.Types.ObjectId, default: null },
 111 | documentsApprovedAt: { type: Date, default: null },
 112 | documentsApprovedBy: { type: mongoose.Schema.Types.ObjectId, default: null },
 113 | failedAt: { type: Date, default: null },
 114 | resultRecordedAt: { type: Date, default: null },
 115 | resultRecordedBy: { type: mongoose.Schema.Types.ObjectId, default: null },
 116 | rejectionReason: { type: String, trim: true, default: null },
 117 | revokedAt: { type: Date, default: null },
 118 | revokedBy: { type: mongoose.Schema.Types.ObjectId, default: null },
 119 | revocationReason: { type: String, trim: true, default: null },
 120 | history: { type: [historySchema], default: undefined },
 122 | decisionReason: { type: String, trim: true, default: null },
 123 | revokeReason: { type: String, trim: true, default: null },
 124 | rejectionCooldownUntil: { type: Date, default: null },
 125 | decidedAt: { type: Date, default: null },
 126 | decidedByAdminId: { type: String, default: null }
 133 | serviceAccessSchema.index({ providerId: 1, catalogId: 1 }, { unique: true });
```

Explicit index registrations:

- `133: { providerId: 1, catalogId: 1 }, { unique: true });`
- `134: { status: 1, requestedAt: 1 });`

## ServiceAuditLog — Client

Source: `apps/client/api/src/models/ServiceAuditLog.js`

Declared model(s): ServiceAuditLog; explicit collection: Mongoose naming / see source; refs: none found literally

```js
  29 | type: String,
  30 | enum: ["service", "service_request"],
  31 | required: true,
  32 | index: true
  36 | type: mongoose.Schema.Types.ObjectId,
  37 | required: true,
  38 | index: true
  42 | type: String,
  43 | enum: SERVICE_AUDIT_ACTIONS,
  44 | required: true,
  45 | index: true
  49 | type: String,
  50 | enum: ["provider", "patient", "admin", "system"],
  51 | required: true
  55 | type: String, // User ID or Admin ID
  56 | required: true,
  57 | index: true
  61 | type: String,
  62 | default: null
  66 | type: String,
  67 | default: null
  71 | type: String,
  73 | default: null
  77 | type: mongoose.Schema.Types.Mixed,
  78 | default: {}
  82 | type: Date,
  83 | default: Date.now,
  84 | index: true
```

Explicit index registrations:

- `92: { targetId: 1, timestamp: -1 });`

## ServiceCatalog — Client

Source: `apps/client/api/src/models/ServiceCatalog.js`

Declared model(s): ServiceCatalog; explicit collection: Mongoose naming / see source; refs: CatalogCategory, OnlineExam, Profession

```js
   9 | key: { type: String, required: true },
  13 | required: { type: Boolean, default: true },
  16 | expiryRequired: { type: Boolean, default: false },
  17 | displayOrder: { type: Number, default: 0 }
  27 | categoryId: { type: mongoose.Schema.Types.ObjectId, ref: "CatalogCategory" },
  35 | professionIds: [{ type: mongoose.Schema.Types.ObjectId, ref: "Profession" }],
  41 | documents: { type: [documentRequirementSchema], default: undefined },
  44 | additional: { type: [mongoose.Schema.Types.Mixed], default: undefined }
  46 | requirements: { type: [String], default: undefined },
  48 | required: Boolean,
  50 | onlineExamId: { type: mongoose.Schema.Types.ObjectId, ref: "OnlineExam" },
  55 | practicalChecklist: { type: [String], default: undefined },
  65 | durationOptions: { type: [Number], default: undefined },
  67 | min: Number,
  68 | max: Number
  75 | governorates: { type: [String], default: undefined },
  80 | isActive: { type: Boolean, default: true },
  87 | professionId: { type: mongoose.Schema.Types.ObjectId, ref: "Profession" },
 101 | required: typeof doc.assessment?.required === "boolean" ? doc.assessment.required : doc.requiresPracticalExam === true,
 121 | code: { $type: "string" },
```

Explicit index registrations:



## ServiceCategory — Client

Source: `apps/client/api/src/models/ServiceCategory.js`

Declared model(s): ServiceCategory; explicit collection: Mongoose naming / see source; refs: Profession

```js
   6 | type: String,
   7 | required: true,
  11 | type: mongoose.Schema.Types.ObjectId,
  12 | ref: "Profession",
  13 | required: true,
  14 | index: true
  17 | type: String,
  19 | default: null
  22 | type: Boolean,
  23 | default: true,
  24 | index: true
  32 | serviceCategorySchema.index({ professionId: 1, name: 1 }, { unique: true });
```

Explicit index registrations:

- `32: { professionId: 1, name: 1 }, { unique: true });`

## ServiceRequest — Client

Source: `apps/client/api/src/models/ServiceRequest.js`

Declared model(s): ServiceRequest; explicit collection: Mongoose naming / see source; refs: PatientProfile, ProviderProfile, Service, User

```js
  16 | type: mongoose.Schema.Types.ObjectId,
  17 | ref: "PatientProfile",
  18 | required: true,
  19 | index: true
  23 | type: mongoose.Schema.Types.ObjectId,
  24 | ref: "User",
  25 | required: true,
  26 | index: true
  30 | type: mongoose.Schema.Types.ObjectId,
  31 | ref: "ProviderProfile",
  32 | required: true,
  33 | index: true
  37 | type: mongoose.Schema.Types.ObjectId,
  38 | ref: "User",
  39 | required: true,
  40 | index: true
  44 | type: mongoose.Schema.Types.ObjectId,
  45 | ref: "Service",
  46 | required: true,
  47 | index: true
  51 | type: Date,
  52 | required: true
  56 | governorate: { type: String, required: true, trim: true },
  57 | city: { type: String, required: true, trim: true },
  58 | street: { type: String, required: true, trim: true },
  59 | buildingNumber: { type: String, trim: true },
  60 | apartmentNumber: { type: String, trim: true },
  61 | locationNotes: { type: String, trim: true }
  65 | type: String,
  67 | default: null
  72 | type: Number,
  73 | required: true,
  74 | min: 0
  78 | type: String,
  79 | default: "EGP",
  85 | type: String,
  86 | required: true,
  91 | type: Number,
  92 | required: true
  96 | type: String,
  97 | enum: REQUEST_STATUSES,
  98 | default: "pending",
  99 | index: true
 103 | type: Date,
 104 | default: null
 108 | type: String,
 110 | default: null
 114 | type: String,
 115 | enum: ["patient", "provider", "admin", "system"],
 116 | default: null
 120 | type: String,
 122 | default: null
 126 | type: Date,
 127 | default: null
 131 | type: Date,
 132 | default: null
```

Explicit index registrations:

- `140: { patientId: 1, status: 1 });`
- `141: { providerId: 1, status: 1 });`
- `142: { serviceId: 1, scheduledAt: 1 });`

## SimulationTransaction — Client

Source: `apps/client/api/src/models/SimulationTransaction.js`

Declared model(s): SimulationTransaction; explicit collection: Mongoose naming / see source; refs: none found literally

```js
   4 | bookingId:{type:mongoose.Schema.Types.ObjectId,index:true},
   5 | patientUserId:{type:mongoose.Schema.Types.ObjectId,index:true},
   6 | providerUserId:{type:mongoose.Schema.Types.ObjectId,required:true,index:true},
   7 | providerId:{type:mongoose.Schema.Types.ObjectId,required:true,index:true},
   9 | kind:{type:String,enum:['payment','settlement','refund','withdrawal'],required:true},
  10 | result:{type:String,enum:['success','declined','insufficient_funds','expired_card'],required:true},
  11 | key:{type:String,required:true,unique:true},
  13 | amount:{type:Number,required:true,validate:Number.isSafeInteger},
  14 | commission:{type:Number,required:true,validate:Number.isSafeInteger},
  15 | net:{type:Number,required:true,validate:Number.isSafeInteger},
  19 | currency:{type:String,default:'EGP'},
  20 | simulation:{type:Boolean,default:true,immutable:true}
  23 | schema.index({bookingId:1,kind:1},{unique:true,partialFilterExpression:{result:'success',bookingId:{$type:'objectId'}}});
```

Explicit index registrations:

- `22: {bookingId:1,kind:1,result:1});`
- `23: {bookingId:1,kind:1},{unique:true,partialFilterExpression:{result:'success',bookingId:{$type:'objectId'}}});`

## TimeProposal — Client

Source: `apps/client/api/src/models/TimeProposal.js`

Declared model(s): TimeProposal; explicit collection: Mongoose naming / see source; refs: Booking, User

```js
   6 | type: mongoose.Schema.Types.ObjectId,
   7 | ref: "Booking",
   8 | required: true,
   9 | index: true
  12 | type: mongoose.Schema.Types.ObjectId,
  13 | ref: "User",
  14 | required: true
  17 | type: String,
  18 | enum: ["provider", "patient"],
  19 | default: "provider"
  22 | type: Date,
  23 | required: true
  26 | type: Date,
  27 | required: true
  30 | type: String,
  31 | enum: ["pending", "accepted", "declined", "cancelled", "expired"],
  32 | default: "pending",
  33 | index: true
  36 | type: Date,
  37 | required: true
  40 | type: String,
  42 | default: null
  45 | type: Date,
  46 | default: null
```

Explicit index registrations:

- `54: { bookingId: 1, createdAt: -1 });`

## TopUpNotice — Client

Source: `apps/client/api/src/models/TopUpNotice.js`

Declared model(s): TopUpNotice; explicit collection: Mongoose naming / see source; refs: ProviderProfile, User

```js
   6 | type: mongoose.Schema.Types.ObjectId,
   7 | ref: "ProviderProfile",
   8 | required: true,
   9 | index: true
  12 | type: mongoose.Schema.Types.ObjectId,
  13 | ref: "User",
  14 | required: true,
  15 | index: true
  18 | type: String,
  19 | required: true,
  20 | unique: true,
  27 | type: Number,
  28 | required: true,
  29 | min: [20000, "amount is in piastres: at least 20000 (200 EGP)"],
  36 | type: String,
  37 | enum: ["pending", "recorded", "rejected"],
  38 | default: "pending",
  39 | index: true
  42 | type: String,
  44 | default: null
  47 | type: Date,
  48 | default: null
  51 | type: String,
  52 | default: null
  58 | type: String,
  60 | default: null
  63 | type: mongoose.Schema.Types.ObjectId,
  64 | default: null
  67 | type: Date,
  68 | default: null
```

Explicit index registrations:

- `76: { providerId: 1, createdAt: -1 });`

## User — Client

Source: `apps/client/api/src/models/User.js`

Declared model(s): User; explicit collection: Mongoose naming / see source; refs: none found literally

```js
   9 | type: String,
  10 | required: function () {
  19 | type: String,
  24 | type: String,
  25 | required: function () {
  28 | select: false
  31 | sessionVersion: { type: Number, default: 0, min: 0 },
  34 | type: String
  44 | type: String,
  49 | type: Boolean,
  50 | default: false
  54 | type: String,
  55 | enum: ["patient", "provider"],
  56 | default: "patient",
  57 | required: true
  61 | type: Boolean,
  62 | default: false
  66 | type: Boolean,
  67 | default: true
  78 | userSchema.index({ email: 1 }, { unique: true, partialFilterExpression: { email: { $type: "string" } } });
  79 | userSchema.index({ phone: 1 }, { unique: true, partialFilterExpression: { phone: { $type: "string" } } });
  80 | userSchema.index({ googleId: 1 }, { unique: true, partialFilterExpression: { googleId: { $type: "string" } } });
```

Explicit index registrations:

- `78: { email: 1 }, { unique: true, partialFilterExpression: { email: { $type: "string" } } });`
- `79: { phone: 1 }, { unique: true, partialFilterExpression: { phone: { $type: "string" } } });`
- `80: { googleId: 1 }, { unique: true, partialFilterExpression: { googleId: { $type: "string" } } });`

## UserDocument — Client

Source: `apps/client/api/src/models/UserDocument.js`

Declared model(s): UserDocument; explicit collection: Mongoose naming / see source; refs: ServiceAccess, ServiceCatalog, User, UserDocument

```js
  20 | type: mongoose.Schema.Types.ObjectId,
  21 | ref: "User",
  22 | required: true,
  23 | index: true
  27 | type: mongoose.Schema.Types.ObjectId,
  28 | ref: "ServiceAccess",
  29 | default: null,
  30 | index: true
  34 | type: mongoose.Schema.Types.ObjectId,
  35 | ref: "ServiceCatalog",
  36 | default: null,
  37 | index: true
  41 | type: String,
  42 | required: true,
  47 | index: true
  51 | type: String,
  52 | required: true,
  57 | type: String,
  58 | required: true,
  63 | type: String,
  64 | required: true,
  69 | type: Number,
  70 | required: true,
  71 | min: 0
  75 | type: String,
  76 | required: function () {
  85 | type: String,
  86 | enum: ["local", "r2"],
  87 | default: "local"
  91 | evidenceSha256: { type: String, match: /^[a-f0-9]{64}$/ },
  93 | captureSessionId: { type: String, match: /^[a-f0-9]{32}$/ },
  94 | captureConsentAt: { type: Date },
  98 | type: Date,
  99 | default: null
 102 | type: String,
 103 | default: null,
 108 | type: String,
 109 | enum: DOCUMENT_STATUSES,
 110 | default: "pending_review",
 111 | index: true
 115 | type: String,
 117 | default: null
 122 | type: Boolean,
 123 | default: true,
 124 | index: true
 129 | type: Number,
 130 | default: 1
 135 | type: mongoose.Schema.Types.ObjectId,
 136 | ref: "UserDocument",
 137 | default: null
 141 | type: Date,
 142 | default: Date.now
 146 | type: Date,
 147 | default: null
 151 | type: String, // Admin identifier or service reference
 152 | default: null
```

Explicit index registrations:

- `162: { userId: 1, documentType: 1, isActiveVersion: 1 });`
- `164: { userId: 1, serviceAccessId: 1, documentType: 1, isActiveVersion: 1 });`
- `165: { userId: 1, serviceCatalogId: 1, documentType: 1, isActiveVersion: 1 });`
- `167: { userId: 1, uploadedAt: -1 });`

## UserReport — Client

Source: `apps/client/api/src/models/UserReport.js`

Declared model(s): UserReport; explicit collection: Mongoose naming / see source; refs: Booking, User

```js
   4 | const attachment=new mongoose.Schema({key:{type:String,required:true},name:String,mime:String,size:Number});
   5 | const event=new mongoose.Schema({type:{type:String,required:true},actorId:{type:O,required:true},actorRole:{type:String,enum:['patient','provider','admin'],required:true},audience:{type:String,enum:['reporter','reported','internal'],required:true},text:String,previous:String,next:String,outcome:String,attachments:[attachment],createdAt:{type:Date,default:Date.now}});
   6 | const schema=new mongoose.Schema({bookingId:{type:O,ref:'Booking',required:true},reporterUserId:{type:O,ref:'User',required:true},reporterRole:{type:String,enum:['patient','provider'],required:true},reportedUserId:{type:O,ref:'User',required:true},reportedRole:{type:String,enum:['patient','provider'],required:true},reporterName:String,reportedName:String,category:{type:String,enum:categories,required:true},description:{type:String,required:true,maxlength:4000},status:{type:String,enum:Object.keys(transitions),default:'submitted'},awaitingUserId:O,reportedInvited:{type:Boolean,default:false},resolution:{outcome:String,summary:String,at:Date,byStaffId:O},events:[event]}, {timestamps:true,optimisticConcurrency:true});
```

Explicit index registrations:

- `7: {reporterUserId:1,createdAt:-1});schema.index({reportedUserId:1,reportedInvited:1,createdAt:-1});schema.index({status:1,createdAt:-1});schema.index({bookingId:1});`
- `7: {reportedUserId:1,reportedInvited:1,createdAt:-1});schema.index({status:1,createdAt:-1});schema.index({bookingId:1});`
- `7: {status:1,createdAt:-1});schema.index({bookingId:1});`
- `7: {bookingId:1});`

## VerificationAssistance — Client

Source: `apps/client/api/src/models/VerificationAssistance.js`

Declared model(s): VerificationAssistance; explicit collection: verificationassistance; refs: Staff, User

```js
   4 | _id: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
   5 | role: { type: String, enum: ['patient','provider'], required: true, immutable: true },
   6 | state: { type: String, enum: ['requested','acknowledged','closed','cancelled'], required: true },
   7 | revision: { type: Number, required: true, min: 1 },
   8 | requestedAt: { type: Date, required: true },
  10 | handledBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Staff' },
  11 | }, { timestamps: true, versionKey: false, collection: 'verificationassistance' });
```

Explicit index registrations:

- `12: { role: 1, state: 1, requestedAt: 1, _id: 1 });`
