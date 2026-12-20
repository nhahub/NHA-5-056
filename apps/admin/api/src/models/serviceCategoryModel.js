// Service categories (SCHEMA.md 4.20, v3): Nursing, Medical visits, Physical therapy, Educational support ...
// Created and edited by the owner or a super-admin. The Client API shows the active ones (patients browse by them).
// Categories are switched off, never deleted: catalog services keep pointing at them.
const mongoose = require('mongoose');

const serviceCategorySchema = new mongoose.Schema(
  {
    code: { type: String, required: true, immutable: true, match: [/^[a-z0-9][a-z0-9_-]{1,39}$/, 'Invalid code'] },
    nameAr: { type: String, required: true, trim: true, minlength: 2, maxlength: 60 },
    nameEn: { type: String, required: true, trim: true, minlength: 2, maxlength: 60 },
    descriptionAr: { type: String, trim: true, maxlength: 500 },
    descriptionEn: { type: String, trim: true, maxlength: 500 },
    icon: { type: String, trim: true, maxlength: 40 },
    imageUrl: { type: String, trim: true, maxlength: 500 },
    displayOrder: { type: Number, min: 0, max: 9999, default: 0 },
    isActive: { type: Boolean, required: true, default: true },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Staff' },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Staff' },
  },
  { timestamps: true, toJSON: { versionKey: false } }
);

serviceCategorySchema.index({ code: 1 }, { unique: true });
serviceCategorySchema.index({ isActive: 1, displayOrder: 1 });

module.exports = mongoose.model('ServiceCategory', serviceCategorySchema, 'servicecategories');
