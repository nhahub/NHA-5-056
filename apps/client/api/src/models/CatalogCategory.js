const mongoose = require("mongoose");

// Service categories (SCHEMA.md 4.20, v3) - the shared `servicecategories` collection, written ONLY by the Admin
// API. Patients browse the catalog by them. (Service_Categories is the old per-profession list of v1: not used.)
const catalogCategorySchema = new mongoose.Schema(
  {
    code: String,
    nameAr: String,
    nameEn: String,
    descriptionAr: String,
    descriptionEn: String,
    icon: String,
    imageUrl: String,
    displayOrder: Number,
    isActive: Boolean
  },
  { timestamps: true }
);

module.exports = mongoose.model("CatalogCategory", catalogCategorySchema, "servicecategories");
