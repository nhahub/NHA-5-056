// Public reads of the v3 catalog (no login needed): provider types for registration, service categories, the
// official services, one service with its providers, provider search and the public provider profile.
// Only what the admin published is visible: live services (published + active + publish date reached), public ones
// in browse/search, and only generally verified providers who are APPROVED for the service and still active.
// Nothing here returns a phone, an email, a national id, a document or a patient's data.
const mongoose = require("mongoose");
const Profession = require("../models/Profession");
const CatalogCategory = require("../models/CatalogCategory");
const ServiceCatalog = require("../models/ServiceCatalog");
const ServiceAccess = require("../models/ServiceAccess");
const ProviderProfile = require("../models/ProviderProfile");
const Rating = require("../models/Rating");
const { httpError, isObjectId, pageOf, escapeRegex } = require("../utils/httpError");
const { toGovernorateKey } = require("../utils/governorates");
const { coverageOf, activeUserIds, ELIGIBLE_ACCESS_FILTER } = require("./providerEligibility.service");

const { liveFilter, isLiveOf, minPriceOf, durationOf, assessmentOf, additionalOf } = ServiceCatalog;

// ---------- shaping ----------

const shapeProviderType = (doc) => ({
  id: doc._id,
  code: doc.code || null,
  nameAr: doc.nameAr || doc.name || "",
  nameEn: doc.nameEn || doc.name || "",
  mainCategoryAr: doc.mainCategoryAr || null,
  mainCategoryEn: doc.mainCategoryEn || null,
  shortDescriptionAr: doc.shortDescriptionAr || null,
  shortDescriptionEn: doc.shortDescriptionEn || null,
  descriptionAr: doc.descriptionAr || doc.description || null,
  descriptionEn: doc.descriptionEn || null,
  icon: doc.icon || null,
  imageUrl: doc.imageUrl || null,
  isFeatured: doc.isFeatured === true,
  displayOrder: doc.displayOrder || 0,
  qualifications: {
    academic: doc.qualifications?.academic || [],
    degrees: doc.qualifications?.degrees || [],
    specializations: doc.qualifications?.specializations || [],
    minExperienceYears: doc.qualifications?.minExperienceYears ?? null,
    certifications: doc.qualifications?.certifications || [],
    additional: doc.qualifications?.additional || []
  },
  documentRequirements: [...(doc.documentRequirements || [])]
    .sort((a, b) => (a.displayOrder || 0) - (b.displayOrder || 0))
    .map((item) => ({
      key: item.key,
      nameAr: item.nameAr,
      nameEn: item.nameEn,
      description: item.description || null,
      required: item.required !== false,
      acceptedFormats: item.acceptedFormats?.length ? item.acceptedFormats : ["pdf", "jpg", "jpeg", "png"],
      maxSizeMb: item.maxSizeMb || 5,
      expiryRequired: item.expiryRequired === true
    })),
  verification: {
    documentReviewRequired: doc.verification?.documentReviewRequired !== false,
    interviewRequired: doc.verification?.interviewRequired !== false,
    interviewMode: doc.verification?.interviewMode || "both",
    interviewDurationMinutes: doc.verification?.interviewDurationMinutes || 30,
    allowRescheduling: doc.verification?.allowRescheduling !== false,
    instructions: doc.verification?.instructions || null
  }
});

const shapeCategory = (doc, count) => ({
  id: doc._id,
  code: doc.code,
  nameAr: doc.nameAr,
  nameEn: doc.nameEn,
  descriptionAr: doc.descriptionAr || null,
  descriptionEn: doc.descriptionEn || null,
  icon: doc.icon || null,
  imageUrl: doc.imageUrl || null,
  servicesCount: count ?? undefined
});

// The public card of a service (what a patient and a provider both see)
const shapeService = (doc, { category, professions } = {}) => ({
  id: doc._id,
  code: doc.code,
  nameAr: doc.nameAr,
  nameEn: doc.nameEn,
  shortDescriptionAr: doc.shortDescriptionAr || null,
  shortDescriptionEn: doc.shortDescriptionEn || null,
  imageUrl: doc.imageUrl || null,
  icon: doc.icon || null,
  isFeatured: doc.isFeatured === true,
  category: category ? { id: category._id, code: category.code, nameAr: category.nameAr, nameEn: category.nameEn, icon: category.icon || null, imageUrl: category.imageUrl || null } : null,
  providerTypes: (professions || []).map((p) => ({ id: p._id, nameAr: p.nameAr || p.name, nameEn: p.nameEn || p.name })),
  minPrice: minPriceOf(doc),
  currency: doc.pricing?.currency || "EGP",
  pricingUnit: doc.pricing?.unit || "visit",
  estimatedDurationMinutes: durationOf(doc),
  deliveryType: doc.pricing?.deliveryType || "home_visit",
  coverageGovernorates: doc.coverage?.governorates || []
});

const relationsFor = async (docs) => {
  const categoryIds = [...new Set(docs.map((d) => d.categoryId).filter(Boolean).map(String))];
  const professionIds = [...new Set(docs.flatMap((d) => (d.professionIds || []).map(String)))];
  const [categories, professions] = await Promise.all([
    CatalogCategory.find({ _id: { $in: categoryIds } }).lean(),
    Profession.find({ _id: { $in: professionIds } }).select("name nameAr nameEn").lean()
  ]);
  const categoryOf = new Map(categories.map((c) => [String(c._id), c]));
  const professionOf = new Map(professions.map((p) => [String(p._id), p]));
  return (doc) => ({
    category: doc.categoryId ? categoryOf.get(String(doc.categoryId)) : null,
    professions: (doc.professionIds || []).map((id) => professionOf.get(String(id))).filter(Boolean)
  });
};

// The public card of a provider (search results, a service's providers)
const shapeProviderCard = (provider, { profession, approvedServices = [] } = {}) => ({
  id: provider._id,
  fullName: provider.fullName,
  photoUrl: provider.photoUrl || null,
  title: profession ? { nameAr: profession.nameAr || profession.name, nameEn: profession.nameEn || profession.name } : null,
  yearsOfExperience: provider.yearsOfExperience ?? 0,
  ratingAvg: provider.ratingCount ? provider.ratingAvg : null,
  ratingCount: provider.ratingCount || 0,
  coverage: coverageOf(provider),
  isAvailable: provider.isAvailable !== false,
  generallyVerified: provider.isApproved === true,
  approvedServices: approvedServices.map((s) => ({ id: s._id, nameAr: s.nameAr, nameEn: s.nameEn }))
});

// ---------- provider types ----------

// GET /api/catalog/provider-types   (registration: active + visible, in the admin's order)
const listProviderTypes = async () => {
  const rows = await Profession.find(Profession.registrationFilter()).sort({ displayOrder: 1, nameEn: 1, _id: 1 }).lean();
  return rows.map(shapeProviderType);
};

const getProviderType = async (id) => {
  if (!isObjectId(id)) throw httpError(400, "Invalid provider type id.", "VALIDATION_ERROR");
  const doc = await Profession.findById(id).lean();
  if (!doc || Profession.statusOf(doc) !== "active") throw httpError(404, "Provider type not found.", "NOT_FOUND");
  return shapeProviderType(doc);
};

// ---------- categories and services ----------

const publicServiceFilter = () => ({ ...liveFilter(), visibility: { $ne: "unlisted" } });

// GET /api/catalog/categories   active categories, each with how many public services it has
const listCategories = async () => {
  const [categories, counts] = await Promise.all([
    CatalogCategory.find({ isActive: true }).sort({ displayOrder: 1, nameEn: 1 }).lean(),
    ServiceCatalog.aggregate([{ $match: publicServiceFilter() }, { $group: { _id: "$categoryId", n: { $sum: 1 } } }])
  ]);
  const countOf = new Map(counts.map((row) => [String(row._id), row.n]));
  return categories.map((c) => shapeCategory(c, countOf.get(String(c._id)) || 0));
};

// GET /api/catalog/services?categoryId=&q=&providerTypeId=&governorate=&featured=&page=&limit=
const listServices = async (query = {}) => {
  const { page, limit, skip } = pageOf(query);
  const filter = publicServiceFilter();
  const and = [...filter.$and];
  delete filter.$and;
  if (isObjectId(query.categoryId)) filter.categoryId = new mongoose.Types.ObjectId(query.categoryId);
  if (isObjectId(query.providerTypeId)) filter.professionIds = new mongoose.Types.ObjectId(query.providerTypeId);
  if (query.featured === "true") filter.isFeatured = true;
  if (typeof query.q === "string" && query.q.trim()) {
    const pattern = new RegExp(escapeRegex(query.q.trim().slice(0, 80)), "i");
    and.push({ $or: [{ nameAr: pattern }, { nameEn: pattern }, { shortDescriptionAr: pattern }, { shortDescriptionEn: pattern }] });
  }
  const governorate = toGovernorateKey(query.governorate);
  if (governorate) {
    and.push({ $or: [{ "coverage.governorates": { $exists: false } }, { "coverage.governorates": { $size: 0 } }, { "coverage.governorates": governorate }] });
  }
  filter.$and = and;

  const [docs, total] = await Promise.all([
    ServiceCatalog.find(filter).sort({ isFeatured: -1, displayOrder: 1, createdAt: -1, _id: -1 }).skip(skip).limit(limit).lean(),
    ServiceCatalog.countDocuments(filter)
  ]);
  const relations = await relationsFor(docs);
  return { items: docs.map((doc) => shapeService(doc, relations(doc))), total, page, limit };
};

const findLiveService = async (idOrCode) => {
  const filter = isObjectId(idOrCode) ? { _id: idOrCode } : { code: String(idOrCode || "").slice(0, 40) };
  const doc = await ServiceCatalog.findOne(filter).lean();
  if (!doc || !isLiveOf(doc)) throw httpError(404, "Service not found.", "SERVICE_NOT_FOUND");
  return doc;
};

// Approved providers of a service, with passed practical assessment, generally verified and active (ids only)
const approvedProvidersOf = async (catalogId) => {
  const accesses = await ServiceAccess.find({ catalogId, ...ELIGIBLE_ACCESS_FILTER }).select("providerId").lean();
  const providers = await ProviderProfile.find({ _id: { $in: accesses.map((a) => a.providerId) }, isApproved: true })
    .select("userId")
    .lean();
  const active = await activeUserIds(providers.map((p) => p.userId));
  return providers.filter((p) => active.has(String(p.userId))).map((p) => p._id);
};

// GET /api/catalog/services/:idOrCode
const getService = async (idOrCode) => {
  const doc = await findLiveService(idOrCode);
  const [relations, providerIds] = await Promise.all([relationsFor([doc]), approvedProvidersOf(doc._id)]);
  const assessment = assessmentOf(doc);
  return {
    ...shapeService(doc, relations(doc)),
    descriptionAr: doc.descriptionAr || null,
    descriptionEn: doc.descriptionEn || null,
    bookingInstructionsAr: doc.pricing?.bookingInstructionsAr || null,
    bookingInstructionsEn: doc.pricing?.bookingInstructionsEn || null,
    coverageNotesAr: doc.coverage?.notesAr || null,
    coverageNotesEn: doc.coverage?.notesEn || null,
    requirements: {
      qualifications: doc.requirementsDetail?.qualifications || [],
      experienceYears: doc.requirementsDetail?.experienceYears ?? null,
      skills: doc.requirementsDetail?.skills || [],
      certificates: doc.requirementsDetail?.certificates || [],
      additional: additionalOf(doc)
    },
    assessmentType: assessment.required ? assessment.defaultType : "none",
    providersCount: providerIds.length
  };
};

const providerSort = (sort) => {
  if (sort === "experience") return { yearsOfExperience: -1, ratingAvg: -1, _id: 1 };
  if (sort === "reviews") return { ratingCount: -1, ratingAvg: -1, _id: 1 };
  return { ratingAvg: -1, ratingCount: -1, yearsOfExperience: -1, _id: 1 }; // rating (default)
};

// The cards of a page of providers, with their profession and their approved services (batched)
const cardsFor = async (providers) => {
  if (!providers.length) return [];
  const [counts,ratings] = await Promise.all([require("./follow.service").countsFor(providers.map(p => p._id)), require("./ratingSummary.service").batchSummary(providers.map(p=>p._id))]);
  const professionIds = [...new Set(providers.map((p) => p.professionId).filter(Boolean).map(String))];
  const [professions, accesses] = await Promise.all([
    Profession.find({ _id: { $in: professionIds } }).select("name nameAr nameEn").lean(),
    ServiceAccess.find({ providerId: { $in: providers.map((p) => p._id) }, ...ELIGIBLE_ACCESS_FILTER })
      .select("providerId catalogId")
      .lean()
  ]);
  const catalogs = await ServiceCatalog.find({ _id: { $in: accesses.map((a) => a.catalogId) } }).select("nameAr nameEn code status isActive publishAt").lean();
  const catalogOf = new Map(catalogs.filter((c) => isLiveOf(c)).map((c) => [String(c._id), c]));
  const professionOf = new Map(professions.map((p) => [String(p._id), p]));
  return providers.map((provider) =>
    ({ ...shapeProviderCard({...provider,...(ratings.get(String(provider._id))||{ratingAvg:null,ratingCount:0})}, {
      profession: professionOf.get(String(provider.professionId)),
      approvedServices: accesses
        .filter((a) => String(a.providerId) === String(provider._id))
        .map((a) => catalogOf.get(String(a.catalogId)))
        .filter(Boolean)
    }), followerCount: counts.get(String(provider._id)) || 0 })
  );
};

// GET /api/catalog/services/:idOrCode/providers?governorate=&minRating=&minExperience=&available=&sort=&page=&limit=
// and GET /api/providers?q=&serviceId=&providerTypeId=&governorate=&minRating=&minExperience=&available=&sort=
const searchProviders = async (query = {}, { catalogId } = {}) => {
  const { page, limit, skip } = pageOf(query);
  const filter = { isApproved: true };
  if (!catalogId && isObjectId(query.serviceId)) {
    await findLiveService(query.serviceId);
    catalogId = query.serviceId;
  }
  if (isObjectId(query.providerTypeId)) filter.professionId = new mongoose.Types.ObjectId(query.providerTypeId);
  if (typeof query.q === "string" && query.q.trim()) filter.fullName = new RegExp(escapeRegex(query.q.trim().slice(0, 80)), "i");
  const minRating = Number(query.minRating);
  if (Number.isFinite(minRating) && minRating > 0) filter.ratingAvg = { $gte: Math.min(minRating, 5) };
  const minExperience = Number(query.minExperience);
  if (Number.isFinite(minExperience) && minExperience > 0) filter.yearsOfExperience = { $gte: Math.min(minExperience, 60) };
  if (query.available === "true") filter.isAvailable = { $ne: false };

  const governorate = toGovernorateKey(query.governorate);
  // Preserve legacy coverage normalization and active-user checks. Stream in stable order,
  // batch joins and retain only the requested page; never truncate before eligibility.
  const cursor = ProviderProfile.find(filter)
    .select("fullName photoUrl professionId yearsOfExperience ratingAvg ratingCount serviceArea isAvailable isApproved userId")
    .sort(providerSort(query.sort)).lean().cursor({ batchSize: 200 });
  let total = 0;
  const pageItems = [];
  let batch = [];
  const consume = async (rows) => {
    if (!rows.length) return;
    const covered = governorate ? rows.filter(p => coverageOf(p).includes(governorate)) : rows;
    if (!covered.length) return;
    const active = await activeUserIds(covered.map(p => p.userId));
    let eligible = covered.filter(p => active.has(String(p.userId)));
    if (catalogId && eligible.length) {
      const accesses = await ServiceAccess.find({ catalogId, providerId: { $in: eligible.map(p => p._id) }, ...ELIGIBLE_ACCESS_FILTER }).select("providerId").lean();
      const approved = new Set(accesses.map(a => String(a.providerId)));
      eligible = eligible.filter(p => approved.has(String(p._id)));
    }
    for (const provider of eligible) {
      if (total >= skip && pageItems.length < limit) pageItems.push(provider);
      total++;
    }
  };
  try {
    for await (const row of cursor) {
      batch.push(row);
      if (batch.length === 200) { await consume(batch); batch = []; }
    }
    await consume(batch);
  } finally { await cursor.close(); }
  return { items: await cardsFor(pageItems), total, page, limit };
};

const listServiceProviders = async (idOrCode, query) => {
  const doc = await findLiveService(idOrCode);
  return searchProviders(query, { catalogId: doc._id });
};

// GET /api/providers/:id   the public profile: general verification and the approved services are shown apart
const getPublicProvider = async (id) => {
  if (!isObjectId(id)) throw httpError(404, "Provider not found.", "NOT_FOUND");
  const provider = await ProviderProfile.findOne({ _id: id, isApproved: true })
    .select("fullName photoUrl bio yearsOfExperience education certifications serviceArea availability ratingAvg ratingCount professionId isAvailable isApproved userId createdAt")
    .lean();
  if (!provider) throw httpError(404, "Provider not found or not currently active.", "NOT_FOUND");
  const active = await activeUserIds([provider.userId]);
  if (!active.has(String(provider.userId))) throw httpError(404, "Provider not found or not currently active.", "NOT_FOUND");

  const [card] = await cardsFor([provider]);
  const approvedIds = card.approvedServices.map((s) => s.id);
  const services = await ServiceCatalog.find({ _id: { $in: approvedIds } }).lean();
  const relations = await relationsFor(services);
  return {
    provider: {
      ...card,
      bio: provider.bio || null,
      education: (provider.education || []).map((e) => ({ degree: e.degree, institution: e.institution, year: e.graduationYear || e.year || null })),
      certifications: (provider.certifications || []).map((c) => ({ name: c.name, issuer: c.issuer || null })),
      availability: (provider.availability || []).map((slot) => ({ day: slot.day, startTime: slot.startTime, endTime: slot.endTime })),
      memberSince: provider.createdAt
    },
    approvedServices: services.filter((s) => isLiveOf(s)).map((s) => shapeService(s, relations(s)))
  };
};

// GET /api/providers/:id/reviews?page=&limit=
// Returns public reviews (stars + comment only — no patient name, email or phone).
const getProviderReviews = async (id, query = {}) => {
  if (!isObjectId(id)) throw httpError(404, "Provider not found.", "NOT_FOUND");
  const provider = await ProviderProfile.findOne({ _id: id, isApproved: true }).select("_id ratingAvg ratingCount userId").lean();
  if (!provider) throw httpError(404, "Provider not found.", "NOT_FOUND");
  const active = await activeUserIds([provider.userId]);
  if (!active.has(String(provider.userId))) throw httpError(404, "Provider not found.", "NOT_FOUND");

  const { page, limit, skip } = pageOf(query);
  const filter = { providerProfileId: provider._id, ...require("../utils/feedbackPolicy").visibility };
  const [ratings, total, summary] = await Promise.all([
    Rating.find(filter)
      .select("stars comment createdAt publishedAt bookingId patientUserId providerProfileId")
      .sort({ createdAt: -1, _id: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    Rating.countDocuments(filter),
    require("./ratingSummary.service").getSummary(provider._id)
  ]);
  return {
    ...summary,
    reviews: await require("./ratingSummary.service").publicRows(ratings),
    total,
    page,
    limit
  };
};

// GET /api/providers/public — minimal list of approved+active providers for the sitemap
// Returns only id, fullName, updatedAt (no private data).
const listPublicProviders = async () => {
  const providers = await ProviderProfile.find({ isApproved: true })
    .select("userId fullName updatedAt")
    .lean();
  const active = await activeUserIds(providers.map((p) => p.userId));
  return providers
    .filter((p) => active.has(String(p.userId)))
    .map((p) => ({ id: p._id, fullName: p.fullName, updatedAt: p.updatedAt }));
};

module.exports = {
  shapeService,
  shapeProviderCard,
  relationsFor,
  listProviderTypes,
  getProviderType,
  listCategories,
  listServices,
  getService,
  findLiveService,
  approvedProvidersOf,
  listServiceProviders,
  searchProviders,
  getPublicProvider,
  getProviderReviews,
  listPublicProviders,
  cardsFor
};
