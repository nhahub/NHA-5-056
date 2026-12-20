// The official service catalog (v3, SCHEMA.md 4.11). The owner or a super-admin creates and edits services; any staff
// with the 'services' permission reads them. Providers can never create a service: they apply to a published one.
// Services are archived, never deleted, and a change only affects what happens from now on (existing applications,
// requests and bookings keep their own snapshot). Publishing checks the service is complete (NOT_READY_TO_PUBLISH).
// The body is checked first by validators/catalogValidator.js; here: the related rows, duplicates, the audit log.
const mongoose = require('mongoose');
const ServiceCatalog = require('../models/serviceCatalogModel');
const ServiceCategory = require('../models/serviceCategoryModel');
const Profession = require('../models/professionModel');
const ProviderServiceAccess = require('../models/providerServiceAccessModel');
const AppError = require('../utils/appError');
const paginate = require('../utils/paginate');
const escapeRegex = require('../utils/escapeRegex');
const auditService = require('./auditService');
const { OPEN_ACCESS_STATUSES } = require('../constants');

const { trusted } = mongoose;
const { statusOf, isLiveOf, assessmentOf, minPriceOf, additionalOf } = ServiceCatalog;

// ---------- service codes ----------
// The code is generated for the admin (never typed by hand) and is unique across all services (SCHEMA.md 4.11).
const CODE_PATTERN = /^[a-z0-9][a-z0-9_-]{2,39}$/;
const codeSlug = (value) =>
  String(value || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

// A readable base such as "nursing-wound-care" (category code first, then the English name)
const baseServiceCode = (nameEn, categoryCode) => {
  const parts = [codeSlug(categoryCode), codeSlug(nameEn)].filter(Boolean);
  let base = parts.join('-').replace(/-+/g, '-').slice(0, 40).replace(/[-_]+$/g, '');
  if (base.length < 3) base = `${base || 'svc'}-service`.replace(/^[-_]+/, '');
  return base.slice(0, 40);
};

// Returns `desired` when it is free, otherwise the same base with -2, -3, ... appended until one is free
const uniqueServiceCode = async (desired) => {
  let candidate = String(desired || '').trim();
  if (!CODE_PATTERN.test(candidate)) candidate = baseServiceCode(candidate, null);
  if (!CODE_PATTERN.test(candidate)) candidate = 'svc-service';
  if (!(await ServiceCatalog.exists({ code: candidate }))) return candidate;
  for (let n = 2; n < 5000; n += 1) {
    const suffix = `-${n}`;
    const stem = candidate.slice(0, 40 - suffix.length).replace(/[-_]+$/g, '');
    const next = `${stem}${suffix}`;
    if (CODE_PATTERN.test(next) && !(await ServiceCatalog.exists({ code: next }))) return next;
  }
  throw new AppError('Could not generate a unique service code; try a different name', 409);
};

// ---------- checks that need the database ----------

// Every provider type must exist and not be a draft (one query for all of them)
const checkProfessions = async (ids) => {
  const found = await Profession.find({ _id: trusted({ $in: ids }) }).select('_id status isActive').lean();
  const usable = new Set(found.filter((p) => Profession.statusOf(p) !== 'draft').map((p) => String(p._id)));
  const bad = ids.filter((id) => !usable.has(String(id)));
  if (bad.length) throw new AppError(`professionIds: every provider type must exist and not be a draft (not usable: ${bad.join(', ')})`, 400);
};

// The category must exist. A disabled one can only stay if it is the service's current category (so an unrelated
// edit never corrupts existing services, but a new assignment cannot pick a disabled category).
const checkCategory = async (id, currentCategoryId) => {
  if (!id) return;
  const category = await ServiceCategory.findById(id).select('isActive').lean();
  if (!category) throw new AppError('categoryId: no such category', 400);
  if (category.isActive === false && String(id) !== String(currentCategoryId || '')) {
    throw new AppError('categoryId: this category is disabled; choose an active one', 400);
  }
};

// What a published service must have. Returns the list of problems (empty = ready).
const publishProblems = async (doc) => {
  const problems = [];
  if (!doc.categoryId) problems.push('category_missing');
  else {
    const category = await ServiceCategory.findById(doc.categoryId).select('isActive').lean();
    if (!category) problems.push('category_not_found');
    else if (category.isActive === false) problems.push('category_inactive');
  }
  if (!doc.professionIds?.length) problems.push('provider_types_missing');
  else {
    const rows = await Profession.find({ _id: trusted({ $in: doc.professionIds }) }).select('_id status isActive').lean();
    const usable = new Set(rows.filter((row) => Profession.statusOf(row) !== 'draft').map((row) => String(row._id)));
    if (doc.professionIds.some((id) => !usable.has(String(id)))) problems.push('provider_types_invalid');
  }
  if (!(minPriceOf(doc) > 0)) problems.push('min_price_missing');
  if (!doc.pricing?.unit) problems.push('pricing_unit_missing');
  if (!Number.isInteger(doc.pricing?.estimatedDurationMinutes) || doc.pricing.estimatedDurationMinutes < 5 || doc.pricing.estimatedDurationMinutes > 1440) problems.push('duration_missing');
  if (!doc.descriptionAr && !doc.shortDescriptionAr) problems.push('description_missing');
  return problems;
};

const checkReadyToPublish = async (doc, { allowExistingDisabledCategory = false } = {}) => {
  const problems = (await publishProblems(doc)).filter((problem) => !allowExistingDisabledCategory || problem !== 'category_inactive');
  if (problems.length) {
    throw new AppError('This service cannot be published yet', 400, { code: 'NOT_READY_TO_PUBLISH', details: problems });
  }
};

// v2 readers use priceReference and durationOptions: keep them in step with pricing
const mirrorLegacy = (doc) => {
  const minPrice = doc.pricing?.minPrice;
  if (minPrice > 0) {
    const max = Math.max(minPrice, doc.priceReference?.max || minPrice);
    doc.priceReference = { min: minPrice, max };
  }
  const minutes = doc.pricing?.estimatedDurationMinutes;
  if (minutes && minutes >= 15 && minutes <= 480 && minutes % 5 === 0) {
    const options = new Set([...(doc.durationOptions || []), minutes]);
    doc.durationOptions = [...options].filter((n) => n >= 15 && n <= 480 && n % 5 === 0).sort((a, b) => a - b).slice(0, 6);
  }
};

// ---------- shaping ----------

// The items with their category, provider types, effective status and application counts (one query each per page)
const enrich = async (items) => {
  const ids = items.map((item) => item._id);
  const professionIds = [...new Set(items.flatMap((item) => (item.professionIds || []).map(String)))];
  const categoryIds = [...new Set(items.map((item) => item.categoryId).filter(Boolean).map(String))];
  const [professions, categories, counts] = await Promise.all([
    Profession.find({ _id: trusted({ $in: professionIds }) }).select('code nameAr nameEn').lean(),
    ServiceCategory.find({ _id: trusted({ $in: categoryIds }) }).select('code nameAr nameEn icon').lean(),
    ProviderServiceAccess.aggregate([
      { $match: { catalogId: trusted({ $in: ids }) } },
      {
        $group: {
          _id: '$catalogId',
          approved: { $sum: { $cond: [{ $eq: ['$status', 'approved'] }, 1, 0] } },
          open: { $sum: { $cond: [{ $in: ['$status', OPEN_ACCESS_STATUSES] }, 1, 0] } },
        },
      },
    ]),
  ]);
  const professionOf = new Map(professions.map((p) => [String(p._id), { id: p._id, code: p.code, nameAr: p.nameAr, nameEn: p.nameEn }]));
  const categoryOf = new Map(categories.map((c) => [String(c._id), { id: c._id, code: c.code, nameAr: c.nameAr, nameEn: c.nameEn, icon: c.icon }]));
  const countOf = new Map(counts.map((row) => [String(row._id), row]));
  return items.map((item) => {
    const count = countOf.get(String(item._id));
    return {
      ...item,
      id: item._id,
      // always { nameEn, nameAr } objects (legacy plain strings are normalised), so the form edits both languages
      requirementsDetail: item.requirementsDetail
        ? { ...item.requirementsDetail, additional: additionalOf(item, { mergeLegacy: false }) }
        : null,
      status: statusOf(item),
      isLive: isLiveOf(item),
      minPrice: minPriceOf(item),
      assessment: assessmentOf(item),
      category: item.categoryId ? categoryOf.get(String(item.categoryId)) || null : null,
      professions: (item.professionIds || []).map((id) => professionOf.get(String(id))).filter(Boolean),
      approvedProvidersCount: count?.approved || 0,
      openApplicationsCount: count?.open || 0,
    };
  });
};

const findItem = async (id) => {
  const item = await ServiceCatalog.findById(id);
  if (!item) throw new AppError('No service found with that ID', 404);
  return item;
};

// ---------- reading ----------

// GET /service-catalog?status=&isActive=&categoryId=&professionId=&assessmentType=&featured=&q=&page=&limit=
// Sorted by display order, then newest first.
exports.list = async (query) => {
  const { page, limit, skip } = paginate(query);
  const filter = {};
  const and = [];
  if (query.status === 'archived') filter.status = 'archived';
  else if (query.status === 'draft') filter.status = 'draft';
  else if (query.status === 'published') {
    // v2 rows have no status but were published
    and.push({ $or: [{ status: 'published' }, { status: trusted({ $exists: false }), code: trusted({ $type: 'string' }) }] });
  } else if (query.status !== 'all') {
    filter.status = trusted({ $ne: 'archived' }); // the default list hides archived services
  }
  if (query.isActive !== undefined) filter.isActive = query.isActive === 'true';
  if (query.featured !== undefined) filter.isFeatured = query.featured === 'true';
  if (query.categoryId) filter.categoryId = query.categoryId;
  if (query.professionId) filter.professionIds = query.professionId;
  if (query.assessmentType === 'none') filter['assessment.required'] = false;
  else if (query.assessmentType) {
    filter['assessment.required'] = trusted({ $ne: false });
    filter['assessment.defaultType'] = query.assessmentType;
  }
  if (query.q) {
    const pattern = new RegExp(escapeRegex(query.q), 'i');
    and.push({ $or: [{ nameAr: pattern }, { nameEn: pattern }, { code: pattern }] });
  }
  filter.code = filter.code || trusted({ $type: 'string' }); // v1 rows written by the Client API have no code
  if (and.length) filter.$and = and;

  const [items, total] = await Promise.all([
    ServiceCatalog.find(filter).sort({ displayOrder: 1, createdAt: -1, _id: -1 }).skip(skip).limit(limit).lean(),
    ServiceCatalog.countDocuments(filter),
  ]);
  return { catalogItems: await enrich(items), total, page };
};

// GET /service-catalog/:id
exports.get = async (id) => {
  const item = await ServiceCatalog.findById(id).lean();
  if (!item) throw new AppError('No service found with that ID', 404);
  const [shaped] = await enrich([item]);
  return {
    ...shaped,
    onlineExam: null,
    publishProblems: await publishProblems(item),
  };
};

// ---------- writing ----------

// POST /service-catalog   data: the checked body (status draft = "Save draft", published = "Publish service")
exports.create = async (ctx, data) => {
  if (data.professionIds) await checkProfessions(data.professionIds);
  await checkCategory(data.categoryId);

  // The code is generated for the admin (or accepted when sent) and made unique here: it is never typed by hand
  const category = data.categoryId ? await ServiceCategory.findById(data.categoryId).select('code').lean() : null;
  const base = data.code && CODE_PATTERN.test(data.code) ? data.code : baseServiceCode(data.nameEn, category?.code);
  const payload = { ...data, code: await uniqueServiceCode(base), createdBy: ctx.staff._id, updatedBy: ctx.staff._id };

  let item;
  for (let attempt = 0; attempt < 5; attempt += 1) {
    item = new ServiceCatalog(payload);
    mirrorLegacy(item);
    if (item.status === 'published') await checkReadyToPublish(item);
    try {
      await item.save();
      break;
    } catch (err) {
      // someone took the code between the check and the write: pick the next free one and try again
      if (err.code === 11000 && attempt < 4) {
        payload.code = await uniqueServiceCode(payload.code);
        continue;
      }
      if (err.code === 11000) throw new AppError('A service with this code already exists', 409);
      throw err;
    }
  }
  await auditService.record(ctx, item.status === 'published' ? 'catalog.published' : 'catalog.created', {
    target: item._id,
    targetModel: 'ServiceCatalog',
    meta: { code: item.code, status: item.status },
  });
  return exports.get(item._id);
};

// PATCH /service-catalog/:id   changes: any editable field (code never changes; an archived service is read-only)
exports.update = async (ctx, id, changes) => {
  const item = await findItem(id);
  if (statusOf(item) === 'archived') throw new AppError('An archived service cannot be edited', 400);
  if (changes.professionIds) await checkProfessions(changes.professionIds);
  if (changes.categoryId !== undefined) await checkCategory(changes.categoryId, item.categoryId);

  const previousStatus = statusOf(item);
  const wasActive = item.isActive !== false;
  // nested sections are merged, so a section sent with one field keeps the others
  const merged = { ...changes };
  ['requirementsDetail', 'assessment', 'pricing', 'coverage'].forEach((key) => {
    if (changes[key]) merged[key] = { ...(item[key]?.toObject ? item[key].toObject() : item[key] || {}), ...changes[key] };
  });
  if (!item.status) item.status = previousStatus; // a v2 row gets its status written once
  item.set({ ...merged, updatedBy: ctx.staff._id });
  mirrorLegacy(item);
  // A live service (published and switched on) must stay complete; switching it off never needs that
  if (item.status === 'published' && (previousStatus !== 'published' || item.isActive !== false)) {
    await checkReadyToPublish(item, { allowExistingDisabledCategory: previousStatus === 'published' && wasActive && changes.status !== 'published' });
  }
  await item.save();

  const action = item.status === 'published' && previousStatus !== 'published' ? 'catalog.published' : 'catalog.updated';
  await auditService.record(ctx, action, {
    target: item._id,
    targetModel: 'ServiceCatalog',
    meta: { code: item.code, status: item.status, previousStatus, fields: Object.keys(changes) },
  });
  return exports.get(item._id);
};

// PATCH /service-catalog/:id/publish   (draft -> published, needs everything publishProblems checks)
exports.publish = (ctx, id) => exports.update(ctx, id, { status: 'published', isActive: true });

// PATCH /service-catalog/:id/activate | /deactivate: the Active / Inactive switch. Activating a draft publishes it.
exports.activate = async (ctx, id) => {
  const item = await findItem(id);
  const changes = statusOf(item) === 'draft' ? { status: 'published', isActive: true } : { isActive: true };
  const updated = await exports.update(ctx, id, changes);
  await auditService.record(ctx, 'catalog.activated', { target: item._id, targetModel: 'ServiceCatalog', meta: { code: item.code } });
  return updated;
};

exports.deactivate = async (ctx, id) => {
  const item = await findItem(id);
  const updated = await exports.update(ctx, id, { isActive: false });
  await auditService.record(ctx, 'catalog.deactivated', { target: item._id, targetModel: 'ServiceCatalog', meta: { code: item.code } });
  return updated;
};

// PATCH /service-catalog/:id/archive: hidden everywhere, read-only. Applications, requests and bookings keep it.
exports.archive = async (ctx, id) => {
  const item = await findItem(id);
  if (statusOf(item) === 'archived') throw new AppError('This service is already archived', 400);
  const updated = await ServiceCatalog.findOneAndUpdate(
    { _id: item._id, updatedAt: item.updatedAt },
    { $set: { status: 'archived', isActive: false, archivedAt: new Date(), updatedBy: ctx.staff._id } },
    { returnDocument: 'after' }
  );
  if (!updated) throw new AppError('This service was changed meanwhile. Reload and try again.', 409);
  await auditService.record(ctx, 'catalog.archived', { target: item._id, targetModel: 'ServiceCatalog', meta: { code: item.code } });
  return exports.get(item._id);
};
