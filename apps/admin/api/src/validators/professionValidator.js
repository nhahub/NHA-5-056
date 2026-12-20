// Request checks for /professions (provider types, v3). readProfessionBody is the ONE function POST and PATCH share:
// it returns the clean object (trimmed text, unknown keys dropped) or throws a 400 that names the field.
// The form sections: A basic information, B qualifications, C required documents, D verification, E publication.
const AppError = require('../utils/appError');
const pick = require('../utils/pick');
const { validate, readSearch } = require('./common');
const f = require('./fields');
const { PROVIDER_TYPE_STATUSES, INTERVIEW_MODES } = require('../constants');

const EDITABLE = [
  'nameAr',
  'nameEn',
  'mainCategoryAr',
  'mainCategoryEn',
  'shortDescriptionAr',
  'shortDescriptionEn',
  'descriptionAr',
  'descriptionEn',
  'icon',
  'imageUrl',
  'displayOrder',
  'qualifications',
  'documentRequirements',
  'verification',
  'visibleInRegistration',
  'isFeatured',
  'status',
  'isActive', // v2 switch: true = active, false = inactive
];

const readQualifications = (value) => {
  if (!value || typeof value !== 'object') f.fail('qualifications must be an object');
  const out = {};
  ['academic', 'degrees', 'specializations', 'certifications'].forEach((key) => {
    if (value[key] !== undefined) out[key] = f.list(value[key], `qualifications.${key}`, { maxItems: 15, maxLength: 200 });
  });
  if (value.additional !== undefined) out.additional = f.list(value.additional, 'qualifications.additional', { maxItems: 15, maxLength: 300 });
  if (value.minExperienceYears !== undefined && value.minExperienceYears !== null) {
    out.minExperienceYears = f.int(value.minExperienceYears, 'qualifications.minExperienceYears', 0, 60);
  }
  return out;
};

const readVerification = (value) => {
  if (!value || typeof value !== 'object') f.fail('verification must be an object');
  const out = {};
  ['documentReviewRequired', 'interviewRequired', 'allowRescheduling'].forEach((key) => {
    if (value[key] !== undefined) out[key] = f.bool(value[key], `verification.${key}`);
  });
  if (value.interviewMode !== undefined) out.interviewMode = f.oneOf(value.interviewMode, 'verification.interviewMode', INTERVIEW_MODES);
  if (value.interviewDurationMinutes !== undefined) {
    out.interviewDurationMinutes = f.int(value.interviewDurationMinutes, 'verification.interviewDurationMinutes', 10, 240);
  }
  if (value.instructions !== undefined) out.instructions = f.optionalText(value.instructions, 'verification.instructions', 1000);
  return out;
};

// Returns the clean object. partial (PATCH): only the fields that were sent; otherwise (POST) the required ones too.
const readProfessionBody = (body, { partial }) => {
  const input = pick(body, ...(partial ? EDITABLE : ['code', ...EDITABLE]));
  const out = {};
  if (!partial) {
    if (typeof input.code !== 'string' || !/^[a-z0-9_]{3,30}$/.test(input.code)) {
      f.fail('code must be 3 to 30 lowercase letters, digits or underscores');
    }
    out.code = input.code;
  }
  const has = (key) => input[key] !== undefined;
  const required = (key) => !partial || has(key);

  if (required('nameAr')) out.nameAr = f.text(input.nameAr, 'nameAr', 2, 60);
  if (required('nameEn')) out.nameEn = f.text(input.nameEn, 'nameEn', 2, 60);
  if (has('mainCategoryAr')) out.mainCategoryAr = f.optionalText(input.mainCategoryAr, 'mainCategoryAr', 60);
  if (has('mainCategoryEn')) out.mainCategoryEn = f.optionalText(input.mainCategoryEn, 'mainCategoryEn', 60);
  if (has('shortDescriptionAr')) out.shortDescriptionAr = f.optionalText(input.shortDescriptionAr, 'shortDescriptionAr', 200);
  if (has('shortDescriptionEn')) out.shortDescriptionEn = f.optionalText(input.shortDescriptionEn, 'shortDescriptionEn', 200);
  if (has('descriptionAr')) out.descriptionAr = f.optionalText(input.descriptionAr, 'descriptionAr', 2000);
  if (has('descriptionEn')) out.descriptionEn = f.optionalText(input.descriptionEn, 'descriptionEn', 2000);
  if (has('icon')) out.icon = f.icon(input.icon, 'icon');
  if (has('imageUrl')) out.imageUrl = f.imageUrl(input.imageUrl, 'imageUrl');
  if (has('displayOrder')) out.displayOrder = f.int(input.displayOrder, 'displayOrder', 0, 9999);
  if (has('qualifications')) out.qualifications = readQualifications(input.qualifications);
  if (has('documentRequirements')) out.documentRequirements = f.documentRequirements(input.documentRequirements, 'documentRequirements', 20);
  if (has('verification')) out.verification = readVerification(input.verification);
  if (has('visibleInRegistration')) out.visibleInRegistration = f.bool(input.visibleInRegistration, 'visibleInRegistration');
  if (has('isFeatured')) out.isFeatured = f.bool(input.isFeatured, 'isFeatured');
  if (has('status')) out.status = f.oneOf(input.status, 'status', PROVIDER_TYPE_STATUSES);
  if (has('isActive') && !has('status')) out.status = f.bool(input.isActive, 'isActive') ? 'active' : 'inactive';
  if (!partial && !out.status) out.status = 'draft'; // "Save draft" unless the form said "Save and activate"
  return out;
};

// GET /professions?status=draft|active|inactive|all&active=true|false|all&q=
exports.list = validate((req) => {
  const { status, active } = req.query;
  if (status !== undefined && !['all', ...PROVIDER_TYPE_STATUSES].includes(status)) {
    throw new AppError(`status must be all or one of: ${PROVIDER_TYPE_STATUSES.join(', ')}`, 400);
  }
  if (active !== undefined && !['true', 'false', 'all'].includes(active)) {
    throw new AppError('active must be true, false or all', 400);
  }
  req.query.q = readSearch(req.query.q);
});

exports.create = validate((req) => {
  req.body = readProfessionBody(req.body, { partial: false });
});

exports.update = validate((req) => {
  const clean = readProfessionBody(req.body, { partial: true });
  if (!Object.keys(clean).length) throw new AppError(`Send at least one of: ${EDITABLE.join(', ')}`, 400);
  req.body = clean;
});
