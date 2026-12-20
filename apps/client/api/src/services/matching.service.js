// Personalized matching: which services and which providers fit a patient, and why.
//
// Everything is computed from real records: the patient's profile (governorate, area, care needs, conditions), the
// live catalog the admin published, and providers who are generally verified, APPROVED for the service, and whose
// account is active. A recommendation is a suggestion with its reasons, never a medical judgement.
//
// The scoring functions are pure (scoreService, scoreProvider, labelProviders) so they can be tested and extended;
// the loaders gather the data in a few batched queries.
const mongoose = require("mongoose");
const PatientProfile = require("../models/PatientProfile");
const Profession = require("../models/Profession");
const CatalogCategory = require("../models/CatalogCategory");
const ServiceCatalog = require("../models/ServiceCatalog");
const ServiceAccess = require("../models/ServiceAccess");
const ProviderProfile = require("../models/ProviderProfile");
const { httpError, isObjectId, pageOf, escapeRegex } = require("../utils/httpError");
const { toGovernorateKey } = require("../utils/governorates");
const { coverageOf, slotsOf, activeUserIds, ELIGIBLE_ACCESS_FILTER } = require("./providerEligibility.service");
const { CARE_NEEDS } = require("../config/patientCare");

const { liveFilter, isLiveOf, minPriceOf } = ServiceCatalog;

const NEED_BY_CODE = new Map(CARE_NEEDS.map((need) => [need.code, need]));
const SORTS = ["best_match", "nearest", "rating", "experience"];
const CANDIDATE_BATCH_SIZE = 200;

// ---------- text ----------

// Lowercase, no Arabic diacritics, one form of alef / ya / ta marbuta, single spaces
function normalizeText(value) {
  return String(value || "")
    .toLowerCase()
    .replace(/[ً-ْـ]/g, "")
    .replace(/[أإآ]/g, "ا")
    .replace(/ة/g, "ه")
    .replace(/ى/g, "ي")
    .replace(/[^\p{L}\p{N}\s-]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

// Everyday words that say nothing about a condition (spelled as normalizeText leaves them). Without this list,
// "the" or "على" in a patient's note would tie the note to almost every service.
const STOP_WORDS = new Set([
  "the", "and", "for", "with", "from", "that", "this", "these", "those", "have", "has", "had", "are", "was", "were", "been",
  "not", "but", "can", "could", "will", "would", "should", "all", "any", "some", "one", "two", "three", "day", "days",
  "daily", "week", "weeks", "every", "each", "after", "before", "during", "when", "while", "also", "more", "less", "very",
  "left", "right", "time", "times", "per", "his", "her", "she", "him", "they", "them", "their", "you", "your", "our", "its",
  "into", "over", "under", "about", "than", "then", "there", "here", "what", "which", "who", "how", "why", "use", "uses",
  "used", "need", "needs", "help", "home", "care", "patient", "visit", "visits", "twice", "once", "since", "year", "years",
  "month", "months", "like", "just", "only", "still", "without", "due", "because", "near", "next", "both", "other", "new", "old",
  "علي", "الي", "الا", "بعد", "قبل", "كل", "مره", "مرات", "مرتين", "يوم", "يوميا", "ايام", "اسبوع", "شهر", "سنه", "سنين",
  "كان", "كانت", "يكون", "هذا", "هذه", "ذلك", "تلك", "التي", "الذي", "اللي", "ثم", "حتي", "عند", "لكن", "مش", "انا", "هو",
  "هي", "ده", "دي", "دول", "بس", "جدا", "شويه", "عشان", "علشان", "بعض", "غير", "تحت", "فوق", "بين", "خلال", "حوالي", "الساعه",
  "ماذا", "كيف", "ليه", "ازاي", "اذا", "زي", "مثل", "كمان", "برضه", "فيه", "فيها", "منه", "منها", "عليه", "عليها", "لها",
  "بيت", "البيت", "المنزل", "رعايه", "الرعايه", "زياره", "الزياره", "مريض", "المريض", "محتاج", "محتاجه", "يحتاج", "تحتاج",
  "يمين", "شمال", "اليمين", "الشمال", "واحد", "واحده", "الاول", "التاني", "الثاني", "سنوات",
  "type", "check", "level", "levels", "high", "low", "normal", "problem", "problems", "issue", "issues", "doctor", "said",
  "told", "take", "takes", "taking", "good", "bad", "well",
  "نوع", "النوع", "يومين", "عالي", "مرتفع", "منخفض", "واطي", "نسبه", "مرض", "المرض", "امراض", "مشكله", "مشاكل", "دكتور",
  "الدكتور", "قال", "باخد", "بياخد", "كويس", "عندي", "عنده", "عندها", "عندنا",
]);

// The forms a word is compared in: as written, and for Arabic without a leading "و" + "ال" or "ال"
// ("والسكر", "السكر" and "سكر" meet). Short leftovers are dropped.
function wordForms(word) {
  const forms = [word];
  const bare = word.startsWith("وال") ? word.slice(3) : word.startsWith("ال") ? word.slice(2) : null;
  if (bare && bare.length >= 3) forms.push(bare);
  return forms;
}

// The words of a patient's own notes that can link them to a service
function conditionWordsOf(texts) {
  const words = texts.map(normalizeText).join(" ").split(" ")
    .filter((word) => word.length >= 3 && !STOP_WORDS.has(word) && !/^\d+$/.test(word))
    .flatMap(wordForms)
    .filter((word) => !STOP_WORDS.has(word));
  return [...new Set(words)].slice(0, 60);
}

// A keyword matches as a whole word or phrase (so "iv" does not match "activity")
function containsKeyword(text, keyword) {
  const word = normalizeText(keyword);
  if (!word) return false;
  return ` ${text} `.includes(` ${word} `) || (word.length >= 5 && text.includes(word));
}

// The kind of a provider type: its code, or what its name says (older rows have no code)
function professionKind(profession) {
  if (!profession) return null;
  const code = String(profession.code || "").toLowerCase();
  if (code) return code;
  const name = `${profession.nameEn || ""} ${profession.name || ""} ${profession.nameAr || ""}`.toLowerCase();
  if (/nurs|تمريض|ممرض/.test(name)) return "nurse";
  if (/physio|physical|علاج طبيعي/.test(name)) return "physiotherapist";
  return null;
}

// ---------- patient ----------

// What matching knows about a patient: where they are and what they need (never shown to anyone)
async function patientContext(user) {
  const profile = await PatientProfile.findOne({ userId: user._id }).select("+healthInfo").lean();
  const location = profile?.location || {};
  const info = profile?.healthInfo || {};
  const careNeeds = (info.careNeeds || []).filter((code) => NEED_BY_CODE.has(code));
  const conditionWords = conditionWordsOf([...(info.conditions || []), ...(info.chronicDiseases || []), info.currentProblems || "", info.specialCareNeeds || ""]);
  const coordinates = location.coordinates?.coordinates;
  return {
    profileId: profile?._id || null,
    governorate: toGovernorateKey(location.governorate) || null,
    area: normalizeText(location.area || location.city) || null,
    coordinates: Array.isArray(coordinates) && coordinates.length === 2 ? coordinates : null,
    careNeeds,
    needProfessions: [...new Set(careNeeds.flatMap((code) => NEED_BY_CODE.get(code).professions))],
    conditionWords
  };
}

// ---------- services ----------

// Which of the patient's needs a service answers, and how we know: the admin tagged it, its provider types deliver
// the need and its words name it, or only its provider types deliver it
function needsOfService(service, professionKinds, context) {
  const text = normalizeText(
    [service.nameAr, service.nameEn, service.shortDescriptionAr, service.shortDescriptionEn, service.descriptionAr, service.descriptionEn, service.categoryName]
      .filter(Boolean)
      .join(" ")
  );
  const tagged = Array.isArray(service.careNeeds) ? service.careNeeds : [];
  const matches = [];
  for (const code of context.careNeeds) {
    const need = NEED_BY_CODE.get(code);
    if (tagged.includes(code)) {
      matches.push({ code, via: "tagged" });
      continue;
    }
    const byWords = [...need.keywords.ar, ...need.keywords.en].some((keyword) => containsKeyword(text, keyword));
    const byProfession = need.professions.some((kind) => professionKinds.includes(kind));
    if (byWords && (byProfession || !professionKinds.length)) matches.push({ code, via: "words" });
    else if (byWords) matches.push({ code, via: "words_only" });
    else if (byProfession && !tagged.length) matches.push({ code, via: "profession" });
  }
  const textWords = new Set(text.split(" ").flatMap(wordForms));
  const conditionHit = context.conditionWords.some((word) => textWords.has(word));
  return { matches, conditionHit };
}

const NEED_POINTS = { tagged: 45, words: 40, words_only: 25, profession: 15 };

// Pure: the score (0..100) and reasons of one service for one patient
function scoreService(service, { professionKinds = [], providersNearby = 0, providersTotal = 0 }, context) {
  const reasons = [];
  let score = 0;
  const { matches, conditionHit } = needsOfService(service, professionKinds, context);
  if (matches.length) {
    score += Math.max(...matches.map((match) => NEED_POINTS[match.via]));
    // a service that fits several of the needs ranks a little higher
    score += Math.min(matches.length - 1, 2) * 3;
    reasons.push({ code: "matches_need", needs: matches.map((match) => match.code) });
  }
  if (conditionHit) {
    score += 10;
    reasons.push({ code: "mentions_condition" });
  }
  const coverage = (service.coverageGovernorates || []).map(toGovernorateKey).filter(Boolean);
  if (context.governorate) {
    if (coverage.length && !coverage.includes(context.governorate)) return { score: 0, reasons: [], excluded: "not_covered" };
    if (!providersNearby) return { score: 0, reasons: [], excluded: "no_providers_nearby" };
    score += 15;
    reasons.push({ code: "available_in_governorate", governorate: context.governorate });
    score += Math.round((Math.min(providersNearby, 5) / 5) * 20);
    reasons.push({ code: "providers_nearby", count: providersNearby });
  } else {
    if (!providersTotal) return { score: 0, reasons: [], excluded: "no_providers" };
    score += Math.round((Math.min(providersTotal, 5) / 5) * 15);
    reasons.push({ code: "providers_available", count: providersTotal });
  }
  if (service.isFeatured) {
    score += 5;
    reasons.push({ code: "featured" });
  }
  return { score: Math.min(100, score), reasons, needMatched: matches.length > 0 };
}

// Approved, active providers of each service who are accepting requests (providerId lists) and their coverage.
// A recommendation counts only providers the patient can actually ask now.
async function eligibleProvidersByService(catalogIds) {
  const accesses = await ServiceAccess.find({ catalogId: { $in: catalogIds }, ...ELIGIBLE_ACCESS_FILTER })
    .select("providerId catalogId")
    .lean();
  const providerIds = [...new Set(accesses.map((access) => String(access.providerId)))];
  const providers = await ProviderProfile.find({ _id: { $in: providerIds }, isApproved: true, isAvailable: { $ne: false } })
    .select("userId serviceArea")
    .lean();
  const active = await activeUserIds(providers.map((provider) => provider.userId));
  const usable = new Map(providers.filter((provider) => active.has(String(provider.userId))).map((provider) => [String(provider._id), provider]));
  const byService = new Map();
  for (const access of accesses) {
    const provider = usable.get(String(access.providerId));
    if (!provider) continue;
    const key = String(access.catalogId);
    if (!byService.has(key)) byService.set(key, []);
    byService.get(key).push(provider);
  }
  return byService;
}

const shapeServiceCard = (doc, category, professions) => ({
  id: doc._id,
  code: doc.code,
  nameAr: doc.nameAr,
  nameEn: doc.nameEn,
  shortDescriptionAr: doc.shortDescriptionAr || null,
  shortDescriptionEn: doc.shortDescriptionEn || null,
  imageUrl: doc.imageUrl || null,
  icon: doc.icon || null,
  category: category ? { id: category._id, code: category.code || null, nameAr: category.nameAr, nameEn: category.nameEn, icon: category.icon || null, imageUrl: category.imageUrl || null } : null,
  providerTypes: professions.map((profession) => ({ id: profession._id, nameAr: profession.nameAr || profession.name, nameEn: profession.nameEn || profession.name })),
  minPrice: minPriceOf(doc),
  currency: doc.pricing?.currency || "EGP",
  isFeatured: doc.isFeatured === true
});

// GET /api/patient/recommendations (services part): the live public services that fit, best first
async function recommendServices(context, { limit = 6, maxPrice } = {}) {
  const docs = await ServiceCatalog.find({ ...liveFilter(), visibility: { $ne: "unlisted" } }).lean();
  const live = docs.filter((doc) => isLiveOf(doc));
  if (!live.length) return [];
  const categoryIds = [...new Set(live.map((doc) => doc.categoryId).filter(Boolean).map(String))];
  const professionIds = [...new Set(live.flatMap((doc) => (doc.professionIds || []).map(String)))];
  const [categories, professions, providersByService] = await Promise.all([
    CatalogCategory.find({ _id: { $in: categoryIds } }).lean(),
    Profession.find({ _id: { $in: professionIds } }).select("code name nameAr nameEn").lean(),
    eligibleProvidersByService(live.map((doc) => doc._id))
  ]);
  const categoryOf = new Map(categories.map((category) => [String(category._id), category]));
  const professionOf = new Map(professions.map((profession) => [String(profession._id), profession]));

  const ranked = [];
  for (const doc of live) {
    const price = minPriceOf(doc);
    if (Number.isFinite(maxPrice) && Number.isFinite(price) && price > maxPrice) continue;
    const category = doc.categoryId ? categoryOf.get(String(doc.categoryId)) : null;
    const docProfessions = (doc.professionIds || []).map((id) => professionOf.get(String(id))).filter(Boolean);
    const providers = providersByService.get(String(doc._id)) || [];
    const nearby = context.governorate ? providers.filter((provider) => coverageOf(provider).includes(context.governorate)).length : providers.length;
    const result = scoreService(
      { ...doc, coverageGovernorates: doc.coverage?.governorates || [], categoryName: category ? `${category.nameAr || ""} ${category.nameEn || ""}` : "" },
      { professionKinds: docProfessions.map(professionKind).filter(Boolean), providersNearby: nearby, providersTotal: providers.length },
      context
    );
    if (result.excluded) continue;
    // with care needs on file, a service that answers none of them is not a recommendation
    if (context.careNeeds.length && !result.needMatched && !result.reasons.some((reason) => reason.code === "mentions_condition")) continue;
    ranked.push({
      ...shapeServiceCard(doc, category, docProfessions),
      providersCount: nearby,
      match: { score: result.score, reasons: result.reasons }
    });
  }
  ranked.sort((a, b) => b.match.score - a.match.score || b.providersCount - a.providersCount || String(a.nameEn).localeCompare(String(b.nameEn)));
  return ranked.slice(0, limit);
}

// ---------- providers ----------

const toRad = (deg) => (deg * Math.PI) / 180;
function distanceKm([lng1, lat1], [lng2, lat2]) {
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.sqrt(a));
}

// Pure: the score (0..100) and reasons of one provider for one patient (and, when given, one service)
function scoreProvider(provider, context, { serviceMatchesNeeds = false, relevantServices = [], forService = false } = {}) {
  const reasons = [];
  const parts = { location: 0, specialty: 0, service: 0, experience: 0, availability: 0, rating: 0 };

  // where: covers the patient's governorate, and serves their area
  const coverage = coverageOf(provider);
  if (context.governorate && coverage.includes(context.governorate)) {
    parts.location += 20;
    reasons.push({ code: "covers_governorate", governorate: context.governorate });
    const areas = (Array.isArray(provider.serviceArea) ? provider.serviceArea : [])
      .filter((entry) => toGovernorateKey(entry?.governorate) === context.governorate)
      .map((entry) => normalizeText(entry?.city || entry?.area));
    if (context.area && areas.includes(context.area)) {
      parts.location += 10;
      reasons.push({ code: "serves_area" });
    }
  }
  let distance = null;
  const base = provider.baseLocation?.coordinates;
  if (context.coordinates && Array.isArray(base) && base.length === 2) {
    distance = Math.round(distanceKm(context.coordinates, base) * 10) / 10;
    reasons.push({ code: "distance", km: distance });
  }

  // what: their provider type delivers the patient's needs; they are approved for a service that fits them
  const kind = professionKind(provider.profession);
  if (context.needProfessions.length && kind && context.needProfessions.includes(kind)) {
    parts.specialty = 20;
    reasons.push({ code: "specialty_fits", needs: context.careNeeds.filter((code) => NEED_BY_CODE.get(code).professions.includes(kind)) });
  }
  if (forService ? serviceMatchesNeeds : relevantServices.length) {
    parts.service = 15;
    if (!forService) reasons.push({ code: "offers_relevant_services", services: relevantServices.slice(0, 3) });
  }

  // how good: experience and qualifications, availability, rating (smoothed so 1 review is not "best")
  const years = Math.max(0, Number(provider.yearsOfExperience) || 0);
  const certificates = (provider.certifications || []).length + (provider.education || []).length;
  parts.experience = Math.min(8, years * 0.8) + (certificates ? 2 : 0);
  if (years) reasons.push({ code: "experience", years });
  if (provider.isAvailable !== false) {
    parts.availability = 6 + (slotsOf(provider).length ? 4 : 0);
    reasons.push({ code: "accepting_requests" });
  }
  const count = provider.ratingCount || 0;
  const avg = count ? provider.ratingAvg : null;
  const smoothed = ((avg || 0) * count + 4 * 3) / (count + 3);
  parts.rating = Math.max(0, Math.min(15, ((smoothed - 3) / 2) * 15));
  if (count) reasons.push({ code: "rating", avg, count });

  const score = Math.round(Object.values(parts).reduce((sum, value) => sum + value, 0));
  return { score: Math.min(100, score), parts, reasons, distance };
}

// Pure: the labels a patient sees on the ranked list (only what the data supports)
function labelProviders(items, context) {
  let closest = null;
  for (const item of items) {
    const distance = item.match.distance;
    if (distance !== null && (closest === null || distance < closest)) closest = distance;
  }
  const best = items.reduce((top, item) => (!top || item.match.score > top.match.score ? item : top), null);
  for (const item of items) {
    const { parts, distance } = item.match;
    const labels = [];
    if (best && item === best && item.match.score >= 60) labels.push("best_match");
    if (closest !== null && distance === closest && distance <= 30) labels.push("closest");
    else if (parts.location >= 20) labels.push("near_you");
    if (parts.specialty >= 20) labels.push("relevant_specialty");
    if (item.ratingCount >= 3 && item.ratingAvg >= 4.5) labels.push("highly_rated");
    if (parts.service >= 15 && item.isAvailable) labels.push("available_for_service");
    item.match.labels = labels;
  }
  return items;
}

const SORTERS = {
  best_match: (a, b) => b.match.score - a.match.score,
  nearest: (a, b) =>
    (a.match.distance ?? Infinity) - (b.match.distance ?? Infinity) || b.match.parts.location - a.match.parts.location || b.match.score - a.match.score,
  rating: (a, b) => (b.ratingAvg ?? 0) - (a.ratingAvg ?? 0) || b.ratingCount - a.ratingCount || b.match.score - a.match.score,
  experience: (a, b) => b.yearsOfExperience - a.yearsOfExperience || b.match.score - a.match.score
};

function readFilters(query = {}) {
  const sort = SORTS.includes(query.sort) ? query.sort : "best_match";
  const minRating = Number(query.minRating);
  const minExperience = Number(query.minExperience);
  return {
    sort,
    governorate: toGovernorateKey(query.governorate) || null,
    area: query.area ? normalizeText(String(query.area).slice(0, 80)) : null,
    providerTypeId: isObjectId(query.providerTypeId) ? String(query.providerTypeId) : null,
    minRating: Number.isFinite(minRating) && minRating > 0 ? Math.min(minRating, 5) : null,
    minExperience: Number.isFinite(minExperience) && minExperience > 0 ? Math.min(minExperience, 60) : null,
    available: query.available === "true",
    q: typeof query.q === "string" && query.q.trim() ? query.q.trim().slice(0, 80) : null
  };
}

// Approved, active providers (of one service, or of any live service), with what ranking needs
async function loadProviderCandidates({ catalogId = null, filters }) {
  const accessFilter = { ...ELIGIBLE_ACCESS_FILTER, ...(catalogId ? { catalogId } : {}) };
  const accesses = await ServiceAccess.find(accessFilter).select("providerId catalogId").lean();
  const providerIds = [...new Set(accesses.map((access) => String(access.providerId)))];
  const providerFilter = { isApproved: true };
  if (filters.providerTypeId) providerFilter.professionId = new mongoose.Types.ObjectId(filters.providerTypeId);
  if (filters.minExperience) providerFilter.yearsOfExperience = { $gte: filters.minExperience };
  if (filters.available) providerFilter.isAvailable = { $ne: false };
  if (filters.q) providerFilter.fullName = new RegExp(escapeRegex(filters.q), "i");
  const providers = [];
  for (let offset = 0; offset < providerIds.length; offset += CANDIDATE_BATCH_SIZE) {
    const batch = await ProviderProfile.find({ ...providerFilter, _id: { $in: providerIds.slice(offset, offset + CANDIDATE_BATCH_SIZE) } })
      .select("fullName photoUrl professionId yearsOfExperience serviceArea availability isAvailable isApproved userId baseLocation certifications education ratingAvg ratingCount")
      .lean();
    if (!batch.length) continue;
    const active = await activeUserIds(batch.map((provider) => provider.userId));
    for (const provider of batch) if (active.has(String(provider.userId))) providers.push(provider);
  }
  return { providers, accesses };
}

// Score, filter, label and page the providers for a patient
async function rankProviders(context, { catalogId = null, catalogDoc = null, query = {} } = {}) {
  const filters = readFilters(query);
  const { page, limit, skip } = pageOf(query);
  const { providers, accesses } = await loadProviderCandidates({ catalogId, filters });
  if (!providers.length) return { items: [], total: 0, page, limit, sort: filters.sort };

  const professionIds = [...new Set(providers.map((provider) => provider.professionId).filter(Boolean).map(String))];
  const catalogIds = [...new Set(accesses.map((access) => String(access.catalogId)))];
  const [professions, catalogs] = await Promise.all([
    Profession.find({ _id: { $in: professionIds } }).select("code name nameAr nameEn").lean(),
    ServiceCatalog.find({ _id: { $in: catalogIds } }).lean()
  ]);
  const professionOf = new Map(professions.map((profession) => [String(profession._id), profession]));
  const liveCatalogs = new Map(catalogs.filter((doc) => isLiveOf(doc)).map((doc) => [String(doc._id), doc]));
  const allProfessions = await Profession.find({ _id: { $in: [...new Set([...liveCatalogs.values()].flatMap((doc) => (doc.professionIds || []).map(String)))] } })
    .select("code name nameAr nameEn")
    .lean();
  const kindOf = new Map(allProfessions.map((profession) => [String(profession._id), professionKind(profession)]));
  const fitsNeeds = new Map(
    [...liveCatalogs.values()].map((doc) => {
      const kinds = (doc.professionIds || []).map((id) => kindOf.get(String(id))).filter(Boolean);
      return [String(doc._id), needsOfService(doc, kinds, context).matches.length > 0];
    })
  );

  // Build the access lookup once instead of scanning all access rows for every provider.
  const offeredByProvider = new Map();
  for (const access of accesses) {
    const doc = liveCatalogs.get(String(access.catalogId));
    if (!doc) continue;
    const key = String(access.providerId);
    if (!offeredByProvider.has(key)) offeredByProvider.set(key, []);
    offeredByProvider.get(key).push(doc);
  }
  const eligible = providers.filter((provider) => offeredByProvider.has(String(provider._id)));
  const ratings = new Map();
  const { batchSummary } = require("./ratingSummary.service");
  for (let offset = 0; offset < eligible.length; offset += CANDIDATE_BATCH_SIZE) {
    const batch = eligible.slice(offset, offset + CANDIDATE_BATCH_SIZE);
    for (const [id, rating] of await batchSummary(batch.map((provider) => provider._id))) ratings.set(id, rating);
  }

  const governorate = filters.governorate || context.governorate;
  const scoringContext = { ...context, governorate, area: filters.area || context.area };
  let items = eligible.map((provider) => {
    const rating = ratings.get(String(provider._id)) || { ratingAvg: null, ratingCount: 0 };
    const profession = professionOf.get(String(provider.professionId)) || null;
    const offered = offeredByProvider.get(String(provider._id));
    const relevant = offered.filter((doc) => fitsNeeds.get(String(doc._id)));
    const match = scoreProvider(
      { ...provider, ...rating, profession },
      scoringContext,
      {
        forService: Boolean(catalogId),
        serviceMatchesNeeds: catalogId ? fitsNeeds.get(String(catalogId)) === true : false,
        relevantServices: relevant.map((doc) => ({ id: doc._id, nameAr: doc.nameAr, nameEn: doc.nameEn }))
      }
    );
    return {
      id: provider._id,
      fullName: provider.fullName,
      photoUrl: provider.photoUrl || null,
      title: profession ? { nameAr: profession.nameAr || profession.name, nameEn: profession.nameEn || profession.name } : null,
      // only approved providers reach this list; the flag is what the public cards show as "verified"
      generallyVerified: provider.isApproved === true,
      yearsOfExperience: provider.yearsOfExperience ?? 0,
      ratingAvg: rating.ratingCount ? rating.ratingAvg : null,
      ratingCount: rating.ratingCount || 0,
      coverage: coverageOf(provider),
      areas: (Array.isArray(provider.serviceArea) ? provider.serviceArea : []).map((entry) => entry?.city).filter(Boolean).slice(0, 6),
      isAvailable: provider.isAvailable !== false,
      services: (catalogId ? offered.filter((doc) => String(doc._id) === String(catalogId)) : relevant.length ? relevant : offered)
        .slice(0, 3)
        .map((doc) => ({ id: doc._id, nameAr: doc.nameAr, nameEn: doc.nameEn })),
      match
    };
  });

  // filters on what the patient asked for (governorate/area narrow, rating floor)
  if (filters.governorate) items = items.filter((item) => item.coverage.includes(filters.governorate));
  if (filters.area) items = items.filter((item) => item.match.parts.location >= 30);
  if (filters.minRating) items = items.filter((item) => (item.ratingAvg ?? 0) >= filters.minRating);

  items.sort((a, b) => SORTERS[filters.sort](a, b) || String(a.id).localeCompare(String(b.id)));
  labelProviders(items, scoringContext);
  const total = items.length;
  return {
    items: items.slice(skip, skip + limit).map((item) => ({ ...item, match: { score: item.match.score, labels: item.match.labels, reasons: item.match.reasons, distanceKm: item.match.distance } })),
    total,
    page,
    limit,
    sort: filters.sort
  };
}

// GET /api/patient/recommendations
// Suggestions leave out providers who turned off new requests; the browse lists still show them, marked, with an
// "available only" filter.
async function recommendationsFor(user, { services = 6, providers = 6 } = {}) {
  const context = await patientContext(user);
  const [serviceItems, providerPage] = await Promise.all([
    recommendServices(context, { limit: services }),
    rankProviders(context, { query: { limit: String(providers), governorate: context.governorate || undefined, available: "true" } })
  ]);
  return {
    context: { governorate: context.governorate, careNeeds: context.careNeeds, hasLocation: Boolean(context.governorate) },
    services: serviceItems,
    providers: providerPage.items
  };
}

// GET /api/patient/services/:idOrCode/providers
async function rankServiceProviders(user, idOrCode, query = {}) {
  const filter = isObjectId(idOrCode) ? { _id: idOrCode } : { code: String(idOrCode || "").slice(0, 40) };
  const doc = await ServiceCatalog.findOne(filter).lean();
  if (!doc || !isLiveOf(doc)) throw httpError(404, "Service not found.", "SERVICE_NOT_FOUND");
  const context = await patientContext(user);
  return rankProviders(context, { catalogId: doc._id, catalogDoc: doc, query });
}

// GET /api/patient/providers: every approved provider, ranked for this patient (same filters plus a name search)
async function rankDirectory(user, query = {}) {
  const context = await patientContext(user);
  return rankProviders(context, { query });
}

module.exports = {
  SORTS,
  conditionWordsOf,
  normalizeText,
  containsKeyword,
  professionKind,
  needsOfService,
  scoreService,
  scoreProvider,
  labelProviders,
  readFilters,
  patientContext,
  recommendServices,
  rankProviders,
  recommendationsFor,
  rankServiceProviders,
  rankDirectory
};
