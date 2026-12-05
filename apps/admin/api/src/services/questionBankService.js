// Reusable Question Bank service (v3): CRUD + search by category / tag / type / text.
const mongoose = require('mongoose');
const QuestionBank = require('../models/questionBankModel');
const ServiceCategory = require('../models/serviceCategoryModel');
const AppError = require('../utils/appError');
const paginate = require('../utils/paginate');
const escapeRegex = require('../utils/escapeRegex');
const auditService = require('./auditService');

const { trusted } = mongoose;

const shapeQuestionBank = (doc, category) => {
  const options = (doc.options || []).map((o) => ({
    id: o._id,
    text: o.text,
    textEn: o.textEn || o.text || '',
    textAr: o.textAr || '',
  }));
  const out = {
    id: doc._id,
    code: doc.code || null,
    categoryId: doc.categoryId || null,
    category: category ? { id: category._id, code: category.code, nameAr: category.nameAr, nameEn: category.nameEn } : null,
    tags: doc.tags || [],
    type: doc.type,
    text: doc.text,
    textEn: doc.textEn || doc.text || '',
    textAr: doc.textAr || '',
    explanationEn: doc.explanationEn || '',
    explanationAr: doc.explanationAr || '',
    isRequired: doc.isRequired !== false,
    points: doc.points,
    isActive: doc.isActive !== false,
    options,
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
  };
  if (doc.type === 'mcq') {
    out.correctOptionIndex = options.findIndex((o) => String(o.id) === String(doc.correctOptionId));
  } else if (doc.type === 'multi_select') {
    const idSet = new Set((doc.correctOptionIds || []).map(String));
    out.correctOptionIndices = options.map((o, idx) => (idSet.has(String(o.id)) ? idx : -1)).filter((idx) => idx >= 0);
  } else if (doc.type === 'true_false') {
    out.correctBoolean = doc.correctBoolean;
  }
  return out;
};

const buildBankFields = (input) => {
  const out = {
    type: input.type,
    text: input.text || input.textEn || input.textAr,
    textEn: input.textEn || '',
    textAr: input.textAr || '',
    explanationEn: input.explanationEn || '',
    explanationAr: input.explanationAr || '',
    isRequired: input.isRequired !== false,
    points: input.points ?? 5,
    categoryId: input.categoryId === undefined ? undefined : input.categoryId,
    tags: input.tags || [],
  };
  if (input.type === 'mcq' || input.type === 'multi_select') {
    out.options = (input.options || []).map((o) => ({
      _id: o.id || new mongoose.Types.ObjectId(),
      text: o.text || o.textEn || o.textAr,
      textEn: o.textEn || '',
      textAr: o.textAr || '',
    }));
    if (input.type === 'mcq') {
      out.correctOptionId = out.options[input.correctOptionIndex]._id;
      out.correctOptionIds = undefined;
    } else {
      out.correctOptionIds = input.correctOptionIndices.map((idx) => out.options[idx]._id);
      out.correctOptionId = undefined;
    }
    out.correctBoolean = undefined;
  } else if (input.type === 'true_false') {
    out.correctBoolean = input.correctBoolean;
    out.options = undefined;
    out.correctOptionId = undefined;
    out.correctOptionIds = undefined;
  } else {
    out.options = undefined;
    out.correctOptionId = undefined;
    out.correctOptionIds = undefined;
    out.correctBoolean = undefined;
  }
  return out;
};

const checkCategory = async (categoryId) => {
  if (!categoryId) return null;
  const category = await ServiceCategory.findById(categoryId).select('code nameAr nameEn').lean();
  if (!category) throw new AppError('categoryId: no such category', 400);
  return category;
};

exports.list = async (query = {}) => {
  const { page, limit, skip } = paginate(query);
  const filter = {};
  if (query.isActive === 'false') filter.isActive = false;
  else if (query.isActive !== 'all') filter.isActive = true;
  if (query.categoryId) filter.categoryId = query.categoryId;
  if (query.type) filter.type = query.type;
  if (query.tag) filter.tags = query.tag.trim().toLowerCase();
  if (query.q) {
    const pattern = new RegExp(escapeRegex(query.q), 'i');
    filter.$or = [{ text: pattern }, { textEn: pattern }, { textAr: pattern }, { code: pattern }, { tags: pattern }];
  }
  const [items, total] = await Promise.all([
    QuestionBank.find(filter).sort({ updatedAt: -1, _id: -1 }).skip(skip).limit(limit).lean(),
    QuestionBank.countDocuments(filter),
  ]);
  const catIds = [...new Set(items.map((i) => i.categoryId).filter(Boolean).map(String))];
  const categories = catIds.length
    ? await ServiceCategory.find({ _id: trusted({ $in: catIds }) }).select('code nameAr nameEn').lean()
    : [];
  const catMap = new Map(categories.map((c) => [String(c._id), c]));
  return {
    questions: items.map((doc) => shapeQuestionBank(doc, doc.categoryId ? catMap.get(String(doc.categoryId)) : null)),
    total,
    page,
  };
};

exports.create = async (ctx, input) => {
  const category = await checkCategory(input.categoryId);
  const fields = buildBankFields(input);
  const doc = await QuestionBank.create({
    ...fields,
    createdBy: ctx.staff._id,
    updatedBy: ctx.staff._id,
  });
  await auditService.record(ctx, 'question_bank.created', {
    target: doc._id,
    targetModel: 'QuestionBank',
    meta: { code: doc.code, type: doc.type },
  });
  return shapeQuestionBank(doc.toObject(), category);
};

exports.update = async (ctx, id, input) => {
  const doc = await QuestionBank.findById(id);
  if (!doc) throw new AppError('No question bank entry found with that ID', 404);
  if (input.categoryId) await checkCategory(input.categoryId);
  const mergedInput = {
    type: input.type ?? doc.type,
    text: input.text ?? input.textEn ?? input.textAr ?? doc.text,
    textEn: input.textEn ?? doc.textEn,
    textAr: input.textAr ?? doc.textAr,
    explanationEn: input.explanationEn ?? doc.explanationEn,
    explanationAr: input.explanationAr ?? doc.explanationAr,
    isRequired: input.isRequired ?? doc.isRequired,
    points: input.points ?? doc.points,
    categoryId: input.categoryId === undefined ? doc.categoryId : input.categoryId,
    tags: input.tags ?? doc.tags,
    options: input.options ?? (doc.options || []).map((o) => ({ id: o._id, text: o.text, textEn: o.textEn, textAr: o.textAr })),
    correctOptionIndex:
      input.correctOptionIndex !== undefined
        ? input.correctOptionIndex
        : (doc.options || []).findIndex((o) => String(o._id) === String(doc.correctOptionId)),
    correctOptionIndices:
      input.correctOptionIndices !== undefined
        ? input.correctOptionIndices
        : (doc.options || []).map((o, idx) => ((doc.correctOptionIds || []).some((cid) => String(cid) === String(o._id)) ? idx : -1)).filter((i) => i >= 0),
    correctBoolean: input.correctBoolean ?? doc.correctBoolean,
  };
  const fields = buildBankFields(mergedInput);
  doc.set({ ...fields, updatedBy: ctx.staff._id });
  await doc.save();
  const category = doc.categoryId ? await checkCategory(doc.categoryId) : null;
  await auditService.record(ctx, 'question_bank.updated', {
    target: doc._id,
    targetModel: 'QuestionBank',
    meta: { code: doc.code, type: doc.type },
  });
  return shapeQuestionBank(doc.toObject(), category);
};

exports.archive = async (ctx, id) => {
  const doc = await QuestionBank.findByIdAndUpdate(
    id,
    { $set: { isActive: false, updatedBy: ctx.staff._id } },
    { returnDocument: 'after' }
  ).lean();
  if (!doc) throw new AppError('No question bank entry found with that ID', 404);
  await auditService.record(ctx, 'question_bank.archived', {
    target: doc._id,
    targetModel: 'QuestionBank',
    meta: { code: doc.code },
  });
  return shapeQuestionBank(doc, null);
};
