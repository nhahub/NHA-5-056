// Provider types (the `professions` collection, v3): any logged-in staff reads them; the owner and super-admins create
// and edit them. A new provider type is a new row with no code change: the Client API builds the registration form,
// the documents checklist and the verification rules from it. Activating needs the minimum a provider can register
// with (names and at least one document requirement). Deactivating only hides it from new registrations; providers
// already registered under it keep everything.
const mongoose = require('mongoose');
const Profession = require('../models/professionModel');
const ProviderProfile = require('../models/providerProfileModel');
const ServiceCatalog = require('../models/serviceCatalogModel');
const AppError = require('../utils/appError');
const escapeRegex = require('../utils/escapeRegex');
const auditService = require('./auditService');
const { effectiveDocumentRequirements } = require('../constants');

const { statusOf } = Profession;

// What every reader gets: the row, its effective status, the documents a provider of this type uploads (the saved
// list, or the default one until it is saved: documentRequirementsSource), and how many providers and services use it
const shape = (doc, counts = {}) => {
  const plain = typeof doc.toJSON === 'function' ? doc.toJSON() : doc;
  const documents = effectiveDocumentRequirements(plain);
  return {
    ...plain,
    id: plain._id,
    status: statusOf(plain),
    documentRequirements: documents.requirements,
    documentRequirementsSource: documents.source,
    providersCount: counts.providers?.get(String(plain._id)) || 0,
    servicesCount: counts.services?.get(String(plain._id)) || 0,
  };
};

const countsFor = async (ids) => {
  const inIds = mongoose.trusted({ $in: ids });
  const [providers, services] = await Promise.all([
    ProviderProfile.aggregate([{ $match: { professionId: inIds } }, { $group: { _id: '$professionId', n: { $sum: 1 } } }]),
    ServiceCatalog.aggregate([
      { $match: { professionIds: inIds } },
      { $unwind: '$professionIds' },
      { $match: { professionIds: inIds } },
      { $group: { _id: '$professionIds', n: { $sum: 1 } } },
    ]),
  ]);
  return {
    providers: new Map(providers.map((row) => [String(row._id), row.n])),
    services: new Map(services.map((row) => [String(row._id), row.n])),
  };
};

// v2 code still reads requiredDocumentTypes: keep it equal to the legacy types of the required documents
const syncLegacyTypes = (data) => {
  if (!data.documentRequirements) return data;
  const legacy = [
    ...new Set(data.documentRequirements.filter((item) => item.required && item.legacyType).map((item) => item.legacyType)),
  ];
  return { ...data, requiredDocumentTypes: legacy };
};

// The minimum before a provider type can be active
const checkReadyToActivate = (doc) => {
  const configured = doc.documentRequirements;
  const requirements = Array.isArray(configured) ? configured.filter((item) => item.required !== false) : doc.requiredDocumentTypes || [];
  const problems = [];
  if (!requirements.length) problems.push('documents_missing');
  if (!doc.nameAr || !doc.nameEn) problems.push('names_missing');
  if (problems.length) {
    throw new AppError('This provider type cannot be activated yet', 400, { code: 'NOT_READY_TO_ACTIVATE', details: problems });
  }
};

// GET /professions?status=&active=&q=   (small list: not paginated, sorted by display order then name)
exports.list = async ({ status = 'all', active = 'all', q = '' } = {}) => {
  const filter = {};
  if (active !== 'all') filter.isActive = active === 'true';
  if (status === 'active') filter.isActive = true;
  if (status === 'inactive' || status === 'draft') filter.isActive = false;
  if (q) {
    const pattern = new RegExp(escapeRegex(q), 'i');
    filter.$or = mongoose.trusted([{ nameAr: pattern }, { nameEn: pattern }, { code: pattern }]);
  }
  let rows = await Profession.find(filter).sort({ displayOrder: 1, nameEn: 1, _id: 1 }).lean();
  // draft and inactive are both isActive false: tell them apart with the effective status
  if (status === 'draft' || status === 'inactive') rows = rows.filter((row) => statusOf(row) === status);
  const counts = await countsFor(rows.map((row) => row._id));
  return rows.map((row) => shape(row, counts));
};

const find = async (id) => {
  const profession = await Profession.findById(id);
  if (!profession) throw new AppError('No provider type found with that ID', 404);
  return profession;
};

// GET /professions/:id
exports.get = async (id) => {
  const profession = await find(id);
  return shape(profession, await countsFor([profession._id]));
};

// POST /professions   data: the checked body (validators/professionValidator.js)
exports.create = async (ctx, data) => {
  const clean = syncLegacyTypes(data);
  if (clean.status === 'active') checkReadyToActivate(clean);
  let profession;
  try {
    profession = await Profession.create({ ...clean, createdBy: ctx.staff._id, updatedBy: ctx.staff._id });
  } catch (err) {
    if (err.code === 11000) throw new AppError('A provider type with this code already exists', 409);
    throw err;
  }
  await auditService.record(ctx, 'profession.created', {
    target: profession._id,
    targetModel: 'Profession',
    meta: { code: profession.code, status: profession.status },
  });
  return shape(profession, await countsFor([profession._id]));
};

// PATCH /professions/:id   changes: any editable field. code never changes.
exports.update = async (ctx, id, changes) => {
  const existing = await find(id);
  const previousStatus = statusOf(existing);
  const clean = syncLegacyTypes(changes);
  existing.set({ ...clean, updatedBy: ctx.staff._id });
  if (statusOf(existing) === 'active' && (previousStatus !== 'active' || clean.documentRequirements !== undefined)) checkReadyToActivate(existing);
  await existing.save();

  const nextStatus = statusOf(existing);
  let action = 'profession.updated';
  if (nextStatus !== previousStatus && nextStatus === 'active') action = 'profession.activated';
  else if (nextStatus !== previousStatus && previousStatus === 'active') action = 'profession.deactivated';
  await auditService.record(ctx, action, {
    target: existing._id,
    targetModel: 'Profession',
    meta: { code: existing.code, status: nextStatus, previousStatus, fields: Object.keys(changes) },
  });
  return shape(existing, await countsFor([existing._id]));
};

// PATCH /professions/:id/activate | /deactivate
exports.setActive = (ctx, id, active) => exports.update(ctx, id, { status: active ? 'active' : 'inactive' });
