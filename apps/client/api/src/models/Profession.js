const mongoose = require("mongoose");

// Provider types (SCHEMA.md 4.10, v3) - the shared `professions` collection. The Admin API creates and edits them
// (dynamic: Nurse, Physical Therapist, Special Education Specialist ...). The Client API only READS them to build the
// provider's registration form: qualifications, document requirements and verification rules. `name`/`description`
// are the v1 fields the Client seeded before the Admin API existed; v3 code reads nameAr/nameEn.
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
    displayOrder: { type: Number, default: 0 },
    legacyType: String
  },
  { _id: false }
);

const professionSchema = new mongoose.Schema(
  {
    // v1 (Client seed)
    name: {
      type: String,
      trim: true
    },
    description: {
      type: String,
      trim: true,
      default: null
    },
    // Shared contract (SCHEMA.md 4.10)
    code: {
      type: String,
      trim: true
    },
    nameAr: {
      type: String,
      trim: true
    },
    nameEn: {
      type: String,
      trim: true
    },
    requiredDocumentTypes: {
      type: [String],
      default: undefined
    },
    isActive: {
      type: Boolean,
      default: true
    },
    // v3 (written by the Admin API only)
    status: String,
    mainCategoryAr: String,
    mainCategoryEn: String,
    shortDescriptionAr: String,
    shortDescriptionEn: String,
    descriptionAr: String,
    descriptionEn: String,
    icon: String,
    imageUrl: String,
    displayOrder: Number,
    qualifications: {
      academic: [String],
      degrees: [String],
      specializations: [String],
      minExperienceYears: Number,
      certifications: [String],
      additional: [String]
    },
    documentRequirements: { type: [documentRequirementSchema], default: undefined },
    verification: {
      documentReviewRequired: Boolean,
      interviewRequired: Boolean,
      interviewMode: String,
      interviewDurationMinutes: Number,
      allowRescheduling: Boolean,
      instructions: String
    },
    visibleInRegistration: Boolean,
    isFeatured: Boolean
  },
  {
    timestamps: true
  }
);

professionSchema.index({ name: 1 }, { unique: true, partialFilterExpression: { name: { $type: "string" } } });
professionSchema.index({ code: 1 }, { unique: true, partialFilterExpression: { code: { $type: "string" } } });

// The effective status of any row (v1/v2 rows have only isActive)
professionSchema.statics.statusOf = (doc) => doc.status || (doc.isActive === false ? "inactive" : "active");

// Shown in the provider registration: active and visible (v2 rows have no visibleInRegistration: visible)
professionSchema.statics.registrationFilter = () => ({
  isActive: true,
  visibleInRegistration: { $ne: false },
  status: { $nin: ["draft", "inactive"] }
});

const Profession = mongoose.model(
  "Profession",
  professionSchema,
  "professions"
);

module.exports = Profession;
