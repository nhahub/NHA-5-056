// The official service catalog (SCHEMA.md 4.11, v3). ONLY the admin creates services: the owner or a super-admin
// fills the multi-section form (basic info, eligible provider types, requirements, assessment, pricing, coverage,
// publication). Providers apply to offer a published service (providerserviceaccesses); patients browse and request
// the published, public ones. Services are archived, never deleted, so bookings and applications keep their history.
//
// Legacy (v2) rows have no status/assessment/pricing: read them through the helpers at the bottom, never directly.
const mongoose = require('mongoose');
const {
  CATALOG_STATUSES,
  CATALOG_VISIBILITIES,
  ASSESSMENT_METHODS,
  PRICING_UNITS,
  DELIVERY_TYPES,
  CURRENCIES,
  GOVERNORATES,
} = require('../constants');
const { documentRequirementSchema } = require('./professionModel');

const priceReferenceSchema = new mongoose.Schema(
  {
    min: { type: Number, required: true, min: 0.01, max: 100000 },
    max: { type: Number, required: true, min: 0.01, max: 100000 },
  },
  { _id: false }
);

const eligibilitySchema = new mongoose.Schema(
  {
    minRating: { type: Number, min: 0, max: 5 },
    maxRating: { type: Number, min: 0, max: 5 },
  },
  { _id: false }
);

const textList = (maxItems, minLength, maxLength) => ({
  validator: (list) =>
    list.length <= maxItems && list.every((item) => typeof item === 'string' && item.length >= minLength && item.length <= maxLength),
  message: `up to ${maxItems} items of ${minLength} to ${maxLength} characters`,
});

// Additional requirements are bilingual: every item carries both languages (SCHEMA.md 4.11). Both keys always exist
// and at least one is filled. Older rows stored plain strings and/or a v2 `requirements` list: both are still read
// through additionalOf() and are converted in place on the next save (see pre('validate') below).
const ADDITIONAL_MAX = 15;
const ADDITIONAL_TEXT_MAX = 300;

const normalizeAdditionalItem = (item) => {
  if (typeof item === 'string') {
    const value = item.trim().slice(0, ADDITIONAL_TEXT_MAX);
    return value ? { nameEn: value, nameAr: '' } : null;
  }
  if (!item || typeof item !== 'object') return null;
  const nameEn = typeof item.nameEn === 'string' ? item.nameEn.trim().slice(0, ADDITIONAL_TEXT_MAX) : '';
  const nameAr = typeof item.nameAr === 'string' ? item.nameAr.trim().slice(0, ADDITIONAL_TEXT_MAX) : '';
  return nameEn || nameAr ? { nameEn, nameAr } : null;
};

const normalizeAdditional = (list) => (Array.isArray(list) ? list.map(normalizeAdditionalItem).filter(Boolean) : []);

// The additional requirements of a row in both languages. `mergeLegacy` also folds in the v2 `requirements` list.
const additionalOf = (doc, { mergeLegacy = true } = {}) => [
  ...normalizeAdditional(doc?.requirementsDetail?.additional),
  ...(mergeLegacy ? normalizeAdditional(doc?.requirements) : []),
];

const additionalItemOk = (item) =>
  item &&
  typeof item === 'object' &&
  typeof item.nameEn === 'string' &&
  typeof item.nameAr === 'string' &&
  item.nameEn.length <= ADDITIONAL_TEXT_MAX &&
  item.nameAr.length <= ADDITIONAL_TEXT_MAX &&
  Boolean(item.nameEn.trim() || item.nameAr.trim());

const requirementsDetailSchema = new mongoose.Schema(
  {
    qualifications: { type: [String], default: undefined, validate: textList(15, 1, 200) },
    experienceYears: { type: Number, min: 0, max: 60 },
    skills: { type: [String], default: undefined, validate: textList(20, 1, 200) },
    certificates: { type: [String], default: undefined, validate: textList(15, 1, 200) },
    documents: {
      type: [documentRequirementSchema],
      default: undefined,
      validate: {
        validator: (list) => list.length <= 10 && new Set(list.map((item) => item.key)).size === list.length,
        message: 'requirementsDetail.documents: up to 10 items with different keys',
      },
    },
    // Mixed so legacy plain-string entries still load; they are normalised to { nameEn, nameAr } objects here.
    additional: {
      type: [mongoose.Schema.Types.Mixed],
      default: undefined,
      validate: {
        validator: (list) => list.length <= ADDITIONAL_MAX && list.every(additionalItemOk),
        message: `requirementsDetail.additional: up to ${ADDITIONAL_MAX} items of { nameEn, nameAr } (${ADDITIONAL_TEXT_MAX} characters each)`,
      },
    },
  },
  { _id: false }
);

const assessmentSchema = new mongoose.Schema(
  {
    required: { type: Boolean },
    defaultType: { type: String, enum: { values: ASSESSMENT_METHODS, message: 'Invalid assessment type' } },
    onlineExamId: { type: mongoose.Schema.Types.ObjectId, ref: 'OnlineExam' },
    requiredSkills: { type: [String], default: undefined, validate: textList(20, 1, 200) },
    criteria: { type: [String], default: undefined, validate: textList(20, 1, 200) },
  },
  { _id: false }
);

const pricingSchema = new mongoose.Schema(
  {
    minPrice: { type: Number, min: 0, max: 100000 }, // EGP. A patient's budget can never be below it
    currency: { type: String, enum: CURRENCIES, default: 'EGP' },
    unit: { type: String, enum: { values: PRICING_UNITS, message: 'Invalid pricing unit' } },
    estimatedDurationMinutes: { type: Number, min: 5, max: 1440 },
    deliveryType: { type: String, enum: { values: DELIVERY_TYPES, message: 'Invalid delivery type' } },
    bookingInstructionsAr: { type: String, trim: true, maxlength: 1000 },
    bookingInstructionsEn: { type: String, trim: true, maxlength: 1000 },
  },
  { _id: false }
);

const coverageSchema = new mongoose.Schema(
  {
    // empty = every governorate
    governorates: {
      type: [{ type: String, enum: { values: GOVERNORATES, message: 'Invalid governorate' } }],
      default: undefined,
    },
    notesAr: { type: String, trim: true, maxlength: 500 },
    notesEn: { type: String, trim: true, maxlength: 500 },
  },
  { _id: false }
);

const serviceCatalogSchema = new mongoose.Schema(
  {
    code: { type: String, required: true, immutable: true, match: /^[a-z0-9][a-z0-9_-]{2,39}$/ },
    // Section A: basic information
    nameAr: { type: String, required: true, trim: true, minlength: 3, maxlength: 100 },
    nameEn: { type: String, required: true, trim: true, minlength: 3, maxlength: 100 },
    categoryId: { type: mongoose.Schema.Types.ObjectId, ref: 'ServiceCategory' },
    shortDescriptionAr: { type: String, trim: true, maxlength: 300 },
    shortDescriptionEn: { type: String, trim: true, maxlength: 300 },
    descriptionAr: { type: String, trim: true, maxlength: 3000 }, // the full description
    descriptionEn: { type: String, trim: true, maxlength: 3000 },
    imageUrl: { type: String, trim: true, maxlength: 500 },
    icon: { type: String, trim: true, maxlength: 40 },
    displayOrder: { type: Number, min: 0, max: 9999, default: 0 },
    // Section B: eligible provider types
    professionIds: {
      type: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Profession' }],
      validate: { validator: function (ids) { return ids.length <= 10 && (this.status === 'draft' || ids.length >= 1); }, message: 'Published services require 1 to 10 provider types' },
    },
    // Section C: requirements (combined with the provider type's own requirements)
    requirementsDetail: { type: requirementsDetailSchema, default: undefined },
    requirements: { type: [String], default: undefined, validate: textList(10, 1, 200) }, // v2 list, still shown
    // Section D: assessment (the per-application assignment happens after the provider applies)
    assessment: { type: assessmentSchema, default: undefined },
    requiresPracticalExam: { type: Boolean, required: true, default: false }, // v2 mirror of the assessment
    practicalChecklist: { type: [String], validate: textList(15, 3, 200) }, // the practical exam evaluation checklist
    // Section E: pricing and booking
    pricing: { type: pricingSchema, default: undefined },
    durationOptions: {
      type: [Number],
      default: undefined,
      validate: {
        validator: (list) =>
          list.length <= 6 &&
          new Set(list).size === list.length &&
          list.every((n, i) => Number.isInteger(n) && n >= 15 && n <= 480 && n % 5 === 0 && (i === 0 || list[i - 1] < n)),
        message: 'durationOptions must be up to 6 different minutes from 15 to 480, multiples of 5, sorted',
      },
    },
    priceReference: priceReferenceSchema, // v2: EGP { min, max }; v3 reads pricing.minPrice first
    eligibility: eligibilitySchema,
    // Section F: geographic availability
    coverage: { type: coverageSchema, default: undefined },
    // Section G: publication. Visible = status published + isActive + publishAt reached (isLiveOf).
    // No default on purpose: read v2 rows with statusOf()
    status: { type: String, enum: { values: CATALOG_STATUSES, message: 'Invalid service status' } },
    isActive: { type: Boolean, required: true, default: true }, // the Active / Inactive switch of a published service
    isFeatured: { type: Boolean, default: false },
    publishAt: Date, // optional: hidden from providers and patients before this time
    visibility: { type: String, enum: { values: CATALOG_VISIBILITIES, message: 'Invalid visibility' } },
    archivedAt: Date,
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Staff' },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Staff' },
  },
  { timestamps: true, toJSON: { versionKey: false } }
);

// "Unique when set": the Client API wrote rows in this same collection that carry no code (v1).
serviceCatalogSchema.index({ code: 1 }, { unique: true, partialFilterExpression: { code: { $type: 'string' } } });
serviceCatalogSchema.index({ isActive: 1, professionIds: 1 });
serviceCatalogSchema.index({ status: 1, categoryId: 1, displayOrder: 1 });

// The rules between fields (the request validator checks them too; this is the last line of defense)
serviceCatalogSchema.pre('validate', function () {
  if (this.status === 'archived') this.isActive = false;
  // Convert any legacy plain-string additional requirements (or v2 `requirements`) into bilingual objects
  if (this.requirementsDetail && Array.isArray(this.requirementsDetail.additional)) {
    this.requirementsDetail.additional = normalizeAdditional(this.requirementsDetail.additional);
  }
  if (this.assessment && typeof this.assessment.required === 'boolean') {
    this.requiresPracticalExam = this.assessment.required;
  }
  if (this.priceReference && this.priceReference.min > this.priceReference.max) {
    this.invalidate('priceReference', 'priceReference.min must not be above priceReference.max');
  }
  const rule = this.eligibility;
  if (rule && rule.minRating != null && rule.maxRating != null && rule.minRating >= rule.maxRating) {
    this.invalidate('eligibility', 'eligibility.minRating must be below eligibility.maxRating');
  }
});

// ---------- reading helpers: one place that understands v2 and v3 rows ----------
// v2 rows were all published (isActive was their switch); v1 rows written by the Client API have no code: archived
const statusOf = (doc) => doc.status || (doc.code ? 'published' : 'archived');
// What providers and patients may see: published, switched on, and past its publish date
const isLiveOf = (doc, now = new Date()) =>
  statusOf(doc) === 'published' && doc.isActive !== false && (!doc.publishAt || new Date(doc.publishAt) <= now);
const assessmentOf = (doc) => ({
  required: typeof doc.assessment?.required === 'boolean' ? doc.assessment.required : doc.requiresPracticalExam === true,
  defaultType: 'practical',
  requiredSkills: doc.assessment?.requiredSkills || [],
  criteria: doc.assessment?.criteria || [],
});
const minPriceOf = (doc) => doc.pricing?.minPrice ?? doc.priceReference?.min ?? 0;

serviceCatalogSchema.statics.statusOf = statusOf;
serviceCatalogSchema.statics.isLiveOf = isLiveOf;
serviceCatalogSchema.statics.assessmentOf = assessmentOf;
serviceCatalogSchema.statics.minPriceOf = minPriceOf;
serviceCatalogSchema.statics.additionalOf = additionalOf;

module.exports = mongoose.model('ServiceCatalog', serviceCatalogSchema, 'servicecatalogs');
module.exports.statusOf = statusOf;
module.exports.isLiveOf = isLiveOf;
module.exports.assessmentOf = assessmentOf;
module.exports.minPriceOf = minPriceOf;
module.exports.additionalOf = additionalOf;
