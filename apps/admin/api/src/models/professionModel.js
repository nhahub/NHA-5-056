// Provider types (SCHEMA.md 4.10, v3): the `professions` collection. A provider type is a professional category
// (Nurse, Physical Therapist, Special Education Specialist ...), NOT a service. The owner or a super-admin creates and
// edits them; the Client API reads the active ones that are visible during registration and builds the provider's
// registration form (qualifications, documents, verification rules) from them. Nothing here is hardcoded in a client.
//
// Legacy (v2) rows have no `status`: read them with statusOf() (active when isActive). `requiredDocumentTypes` is the
// v2 list of document types; since v3 `documentRequirements` is the source of truth (legacyType links the two).
const mongoose = require('mongoose');
const {
  DOCUMENT_TYPES,
  DOCUMENT_KEY_PATTERN,
  FILE_FORMATS,
  PROVIDER_TYPE_STATUSES,
  INTERVIEW_MODES,
} = require('../constants');

const textItems = (maxItems, maxLength) => ({
  validator: (list) =>
    list.length <= maxItems && list.every((item) => typeof item === 'string' && item.trim().length >= 1 && item.length <= maxLength),
  message: `up to ${maxItems} items of 1 to ${maxLength} characters`,
});

// One document the provider must (or may) upload. Shared with servicecatalogs.requirementsDetail.documents.
const documentRequirementSchema = new mongoose.Schema(
  {
    key: { type: String, required: true, match: [DOCUMENT_KEY_PATTERN, 'key is 2 to 60 lowercase letters, digits or _'] },
    nameAr: { type: String, required: true, trim: true, minlength: 2, maxlength: 100 },
    nameEn: { type: String, required: true, trim: true, minlength: 2, maxlength: 100 },
    description: { type: String, trim: true, maxlength: 500 },
    required: { type: Boolean, default: true },
    acceptedFormats: {
      type: [{ type: String, enum: { values: FILE_FORMATS, message: 'Invalid file format' } }],
      default: () => ['pdf', 'jpg', 'jpeg', 'png'],
    },
    maxSizeMb: { type: Number, min: 1, max: 5, default: 5 },
    expiryRequired: { type: Boolean, default: false },
    displayOrder: { type: Number, min: 0, max: 999, default: 0 },
    // The v2 document type this requirement replaces: documents uploaded before v3 still count for it
    legacyType: { type: String, enum: { values: DOCUMENT_TYPES, message: 'Invalid legacy document type' } },
  },
  { _id: false }
);

const qualificationsSchema = new mongoose.Schema(
  {
    academic: { type: [String], default: undefined, validate: textItems(15, 200) },
    degrees: { type: [String], default: undefined, validate: textItems(15, 200) },
    specializations: { type: [String], default: undefined, validate: textItems(20, 200) },
    minExperienceYears: { type: Number, min: 0, max: 60 },
    certifications: { type: [String], default: undefined, validate: textItems(15, 200) },
    additional: { type: [String], default: undefined, validate: textItems(15, 300) },
  },
  { _id: false }
);

const verificationSchema = new mongoose.Schema(
  {
    documentReviewRequired: { type: Boolean, default: true },
    interviewRequired: { type: Boolean, default: true },
    interviewMode: { type: String, enum: { values: INTERVIEW_MODES, message: 'Invalid interview mode' }, default: 'both' },
    interviewDurationMinutes: { type: Number, min: 10, max: 240, default: 30 },
    allowRescheduling: { type: Boolean, default: true },
    instructions: { type: String, trim: true, maxlength: 1000 },
  },
  { _id: false }
);

const professionSchema = new mongoose.Schema(
  {
    code: {
      type: String,
      required: true,
      match: [/^[a-z0-9_]{3,30}$/, 'code is 3 to 30 lowercase letters, digits or underscores'],
    }, // never changes
    nameAr: { type: String, required: true, trim: true, minlength: 2, maxlength: 60 },
    nameEn: { type: String, required: true, trim: true, minlength: 2, maxlength: 60 },
    mainCategoryAr: { type: String, trim: true, maxlength: 60 },
    mainCategoryEn: { type: String, trim: true, maxlength: 60 },
    shortDescriptionAr: { type: String, trim: true, maxlength: 200 },
    shortDescriptionEn: { type: String, trim: true, maxlength: 200 },
    descriptionAr: { type: String, trim: true, maxlength: 2000 },
    descriptionEn: { type: String, trim: true, maxlength: 2000 },
    icon: { type: String, trim: true, maxlength: 40 }, // a lucide icon name, e.g. "stethoscope"
    imageUrl: { type: String, trim: true, maxlength: 500 },
    displayOrder: { type: Number, min: 0, max: 9999, default: 0 },
    qualifications: { type: qualificationsSchema, default: undefined },
    documentRequirements: {
      type: [documentRequirementSchema],
      default: undefined,
      validate: {
        validator: (list) => list.length <= 20 && new Set(list.map((item) => item.key)).size === list.length,
        message: 'documentRequirements: up to 20 items with different keys',
      },
    },
    verification: { type: verificationSchema, default: undefined },
    // v2: the document types required before approval. Kept for old rows; v3 code reads documentRequirements.
    requiredDocumentTypes: {
      type: [{ type: String, enum: { values: DOCUMENT_TYPES, message: 'Invalid document type' } }],
      default: undefined,
    },
    // No default on purpose: a v2 row without status must not become "active" when it is loaded (see statusOf)
    status: { type: String, enum: { values: PROVIDER_TYPE_STATUSES, message: 'Invalid provider type status' } },
    isActive: { type: Boolean, required: true, default: true }, // inactive = hidden from new sign-ups
    visibleInRegistration: { type: Boolean, default: true },
    isFeatured: { type: Boolean, default: false },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Staff' },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Staff' },
  },
  { timestamps: true, toJSON: { versionKey: false } }
);

// "Unique when set": the Client API seeds the first professions in the same collection and does not always know a
// code, so a plain non-partial unique index would reject the second such document.
professionSchema.index({ code: 1 }, { unique: true, partialFilterExpression: { code: { $type: 'string' } } });
professionSchema.index({ isActive: 1, visibleInRegistration: 1, displayOrder: 1 });

// isActive is the v2 switch every reader already uses: keep it equal to "status is active"
professionSchema.pre('validate', function () {
  if (this.status) this.isActive = this.status === 'active';
});

// The effective status of any row (v2 rows have only isActive)
professionSchema.statics.statusOf = (doc) => doc.status || (doc.isActive ? 'active' : 'inactive');

module.exports = mongoose.model('Profession', professionSchema, 'professions');
module.exports.documentRequirementSchema = documentRequirementSchema;
