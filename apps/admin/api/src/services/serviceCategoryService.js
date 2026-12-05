// Service categories (v3): Nursing, Medical visits, Physical therapy ... The owner and super-admins create, edit,
// activate and deactivate them; every staff with the services permission reads them. Never deleted.
const mongoose = require('mongoose');
const ServiceCategory = require('../models/serviceCategoryModel');
const ServiceCatalog = require('../models/serviceCatalogModel');
const AppError = require('../utils/appError');
const auditService = require('./auditService');
const pick = require('../utils/pick');
const f = require('../validators/fields');

const EDITABLE = ['nameAr', 'nameEn', 'descriptionAr', 'descriptionEn', 'icon', 'imageUrl', 'displayOrder', 'isActive'];

// The ONE body reader for POST and PATCH (kept next to the service: it is small)
exports.readBody = (body, { partial }) => {
  const input = pick(body, ...(partial ? EDITABLE : ['code', ...EDITABLE]));
  const out = {};
  if (!partial) {
    if (typeof input.code !== 'string' || !/^[a-z0-9][a-z0-9_-]{1,39}$/.test(input.code)) {
      f.fail('code must be 2 to 40 lowercase letters, digits, - or _');
    }
    out.code = input.code;
  }
  const has = (key) => input[key] !== undefined;
  const required = (key) => !partial || has(key);
  if (required('nameAr')) out.nameAr = f.text(input.nameAr, 'nameAr', 2, 60);
  if (required('nameEn')) out.nameEn = f.text(input.nameEn, 'nameEn', 2, 60);
  if (has('descriptionAr')) out.descriptionAr = f.optionalText(input.descriptionAr, 'descriptionAr', 500);
  if (has('descriptionEn')) out.descriptionEn = f.optionalText(input.descriptionEn, 'descriptionEn', 500);
  if (has('icon')) out.icon = f.icon(input.icon, 'icon');
  if (has('imageUrl')) out.imageUrl = f.imageUrl(input.imageUrl, 'imageUrl');
  if (has('displayOrder')) out.displayOrder = f.int(input.displayOrder, 'displayOrder', 0, 9999);
  if (has('isActive')) out.isActive = f.bool(input.isActive, 'isActive');
  if (partial && !Object.keys(out).length) f.fail(`Send at least one of: ${EDITABLE.join(', ')}`);
  return out;
};

const shape = (doc, counts) => {
  const plain = typeof doc.toJSON === 'function' ? doc.toJSON() : doc;
  return { ...plain, id: plain._id, servicesCount: counts?.get(String(plain._id)) || 0 };
};

const countsFor = async (ids) => {
  const rows = await ServiceCatalog.aggregate([
    { $match: { categoryId: mongoose.trusted({ $in: ids }) } },
    { $group: { _id: '$categoryId', n: { $sum: 1 } } },
  ]);
  return new Map(rows.map((row) => [String(row._id), row.n]));
};

// GET /service-categories?active=true|false|all
exports.list = async ({ active = 'all' } = {}) => {
  const filter = active === 'all' ? {} : { isActive: active === 'true' };
  const rows = await ServiceCategory.find(filter).sort({ displayOrder: 1, nameEn: 1, _id: 1 }).lean();
  const counts = await countsFor(rows.map((row) => row._id));
  return rows.map((row) => shape(row, counts));
};

const find = async (id) => {
  const category = await ServiceCategory.findById(id);
  if (!category) throw new AppError('No service category found with that ID', 404);
  return category;
};

exports.get = async (id) => {
  const category = await find(id);
  return shape(category, await countsFor([category._id]));
};

exports.create = async (ctx, data) => {
  let category;
  try {
    category = await ServiceCategory.create({ ...data, createdBy: ctx.staff._id, updatedBy: ctx.staff._id });
  } catch (err) {
    if (err.code === 11000) throw new AppError('A category with this code already exists', 409);
    throw err;
  }
  await auditService.record(ctx, 'category.created', {
    target: category._id,
    targetModel: 'ServiceCategory',
    meta: { code: category.code },
  });
  return shape(category, new Map());
};

exports.update = async (ctx, id, changes) => {
  const category = await find(id);
  const wasActive = category.isActive;
  category.set({ ...changes, updatedBy: ctx.staff._id });
  await category.save();
  let action = 'category.updated';
  if (changes.isActive === true && !wasActive) action = 'category.activated';
  if (changes.isActive === false && wasActive) action = 'category.deactivated';
  await auditService.record(ctx, action, {
    target: category._id,
    targetModel: 'ServiceCategory',
    meta: { code: category.code, fields: Object.keys(changes) },
  });
  return shape(category, await countsFor([category._id]));
};
