const mongoose = require("mongoose");

// The official service catalog (SCHEMA.md 4.11, v3) - the shared `servicecatalogs` collection. ONLY the Admin API
// writes it: providers apply to offer a published service, patients browse and request published public ones.
// The Client never writes this collection. Read every row through the helpers at the bottom: v2 rows have no
// status / assessment / pricing, and v1 rows (written by an old Client version) have no code at all.
const documentRequirementSchema = new mongoose.Schema(
  {
    key: { type: String, required: true },
    nameAr: String,
    nameEn: String,
    description: String,
    required: { type: Boolean, default: true },
    acceptedFormats: [String],
    maxSizeMb: Number,
    expiryRequired: { type: Boolean, default: false },
    displayOrder: { type: Number, default: 0 }
  },
  { _id: false }
);

const serviceCatalogSchema = new mongoose.Schema(
  {
    code: String,
    nameAr: String,
    nameEn: String,
    categoryId: { type: mongoose.Schema.Types.ObjectId, ref: "CatalogCategory" },
    shortDescriptionAr: String,
    shortDescriptionEn: String,
    descriptionAr: String,
    descriptionEn: String,
    imageUrl: String,
    icon: String,
    displayOrder: Number,
    professionIds: [{ type: mongoose.Schema.Types.ObjectId, ref: "Profession" }],
    requirementsDetail: {
      qualifications: [String],
      experienceYears: Number,
      skills: [String],
      certificates: [String],
      documents: { type: [documentRequirementSchema], default: undefined },
      // Additional requirements are bilingual: each item is { nameEn, nameAr } (older rows held plain strings;
      // read them through additionalOf() so both shapes come back as objects)
      additional: { type: [mongoose.Schema.Types.Mixed], default: undefined }
    },
    requirements: { type: [String], default: undefined },
    assessment: {
      required: Boolean,
      defaultType: String,
      onlineExamId: { type: mongoose.Schema.Types.ObjectId, ref: "OnlineExam" },
      requiredSkills: [String],
      criteria: [String]
    },
    requiresPracticalExam: Boolean,
    practicalChecklist: { type: [String], default: undefined },
    pricing: {
      minPrice: Number,
      currency: String,
      unit: String,
      estimatedDurationMinutes: Number,
      deliveryType: String,
      bookingInstructionsAr: String,
      bookingInstructionsEn: String
    },
    durationOptions: { type: [Number], default: undefined },
    priceReference: {
      min: Number,
      max: Number
    },
    eligibility: {
      minRating: Number,
      maxRating: Number
    },
    coverage: {
      governorates: { type: [String], default: undefined },
      notesAr: String,
      notesEn: String
    },
    status: String,
    isActive: { type: Boolean, default: true },
    isFeatured: Boolean,
    publishAt: Date,
    visibility: String,
    archivedAt: Date,
    // v1 fields (rows written by an old Client version; never written now)
    name: String,
    professionId: { type: mongoose.Schema.Types.ObjectId, ref: "Profession" },
    description: String
  },
  {
    timestamps: true
  }
);

// v2 rows were all published (isActive was their switch); v1 rows have no code: never shown
const statusOf = (doc) => doc.status || (doc.code ? "published" : "archived");
// What providers and patients may see: published, switched on, and past its publish date
const isLiveOf = (doc, now = new Date()) =>
  statusOf(doc) === "published" && doc.isActive !== false && (!doc.publishAt || new Date(doc.publishAt) <= now);
const assessmentOf = (doc) => ({
  required: typeof doc.assessment?.required === "boolean" ? doc.assessment.required : doc.requiresPracticalExam === true,
  defaultType: "practical"
});
const minPriceOf = (doc) => doc.pricing?.minPrice ?? doc.priceReference?.min ?? 0;
const durationOf = (doc) => doc.pricing?.estimatedDurationMinutes || (doc.durationOptions && doc.durationOptions[0]) || 60;

// Additional requirements in both languages, as { nameEn, nameAr }. Legacy plain strings and the v2 `requirements`
// list are normalised here, so every reader returns the same shape.
const normalizeAdditional = (list) =>
  (Array.isArray(list) ? list : [])
    .map((item) =>
      typeof item === "string"
        ? { nameEn: item, nameAr: "" }
        : { nameEn: typeof item?.nameEn === "string" ? item.nameEn : "", nameAr: typeof item?.nameAr === "string" ? item.nameAr : "" }
    )
    .filter((item) => item.nameEn || item.nameAr);
const additionalOf = (doc) => [...normalizeAdditional(doc?.requirementsDetail?.additional), ...normalizeAdditional(doc?.requirements)];

// The Mongo filter of the live services (v2 rows count as published)
const liveFilter = (now = new Date()) => ({
  code: { $type: "string" },
  isActive: { $ne: false },
  $and: [
    { $or: [{ status: "published" }, { status: { $exists: false } }] },
    { $or: [{ publishAt: null }, { publishAt: { $lte: now } }] }
  ]
});

const ServiceCatalog = mongoose.model(
  "ServiceCatalog",
  serviceCatalogSchema,
  "servicecatalogs"
);

module.exports = ServiceCatalog;
module.exports.statusOf = statusOf;
module.exports.isLiveOf = isLiveOf;
module.exports.assessmentOf = assessmentOf;
module.exports.minPriceOf = minPriceOf;
module.exports.durationOf = durationOf;
module.exports.additionalOf = additionalOf;
module.exports.liveFilter = liveFilter;
