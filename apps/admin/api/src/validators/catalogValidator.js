// Request checks for /service-catalog (v3). validateCatalogBody is the ONE function POST and PATCH share: it returns
// the clean object (trimmed strings, unknown keys dropped) or throws a 400 that names the field. The form sections:
//   A basic information   B eligible provider types   C requirements   D assessment
//   E pricing and booking  F geographic availability   G publication
// What needs the database (category, provider types, exam exist; ready to publish) is in serviceCatalogService.js.
const AppError = require('../utils/appError');
const pick = require('../utils/pick');
const { isId } = require('../utils/objectId');
const { validate, readSearch } = require('./common');
const f = require('./fields');
const {
  ASSESSMENT_METHODS,
  PRICING_UNITS,
  DELIVERY_TYPES,
  CATALOG_VISIBILITIES,
} = require('../constants');

const EDITABLE = [
  // A
  'nameAr', 'nameEn', 'categoryId', 'shortDescriptionAr', 'shortDescriptionEn', 'descriptionAr', 'descriptionEn',
  'imageUrl', 'icon', 'displayOrder',
  // B
  'professionIds',
  // C
  'requirementsDetail', 'requirements',
  // D
  'assessment', 'practicalChecklist',
  // E
  'pricing', 'durationOptions', 'priceReference', 'eligibility',
  // F
  'coverage',
  // G (archive has its own route)
  'status', 'isActive', 'isFeatured', 'publishAt', 'visibility',
];

const readRequirementsDetail = (value) => {
  if (!value || typeof value !== 'object') f.fail('requirementsDetail must be an object');
  const out = {};
  if (value.qualifications !== undefined) out.qualifications = f.list(value.qualifications, 'requirementsDetail.qualifications', { maxItems: 15, maxLength: 200 });
  if (value.skills !== undefined) out.skills = f.list(value.skills, 'requirementsDetail.skills', { maxItems: 20, maxLength: 200 });
  if (value.certificates !== undefined) out.certificates = f.list(value.certificates, 'requirementsDetail.certificates', { maxItems: 15, maxLength: 200 });
  if (value.additional !== undefined) out.additional = f.additionalRequirements(value.additional, 'requirementsDetail.additional', 15);
  if (value.experienceYears !== undefined && value.experienceYears !== null) {
    out.experienceYears = f.int(value.experienceYears, 'requirementsDetail.experienceYears', 0, 60);
  }
  if (value.documents !== undefined) out.documents = f.documentRequirements(value.documents, 'requirementsDetail.documents', 10);
  return out;
};

const readAssessment = (value) => {
  if (!value || typeof value !== 'object') f.fail('assessment must be an object');
  const out = {};
  if (value.required !== undefined) out.required = f.bool(value.required, 'assessment.required');
  if (value.defaultType !== undefined) out.defaultType = f.oneOf(value.defaultType, 'assessment.defaultType', ['practical']);
  if (value.requiredSkills !== undefined) out.requiredSkills = f.list(value.requiredSkills, 'assessment.requiredSkills', { maxItems: 20, maxLength: 200 });
  if (value.criteria !== undefined) out.criteria = f.list(value.criteria, 'assessment.criteria', { maxItems: 20, maxLength: 200 });
  return out;
};

const readPricing = (value) => {
  if (!value || typeof value !== 'object') f.fail('pricing must be an object');
  const out = {};
  if (value.minPrice !== undefined) out.minPrice = f.money(value.minPrice, 'pricing.minPrice', 0, 100000);
  if (value.currency !== undefined) out.currency = f.oneOf(value.currency, 'pricing.currency', ['EGP']);
  if (value.unit !== undefined) out.unit = f.oneOf(value.unit, 'pricing.unit', PRICING_UNITS);
  if (value.estimatedDurationMinutes !== undefined) {
    out.estimatedDurationMinutes = value.estimatedDurationMinutes === null ? null : f.int(value.estimatedDurationMinutes, 'pricing.estimatedDurationMinutes', 5, 1440);
  }
  if (value.deliveryType !== undefined) out.deliveryType = f.oneOf(value.deliveryType, 'pricing.deliveryType', DELIVERY_TYPES);
  if (value.bookingInstructionsAr !== undefined) out.bookingInstructionsAr = f.optionalText(value.bookingInstructionsAr, 'pricing.bookingInstructionsAr', 1000);
  if (value.bookingInstructionsEn !== undefined) out.bookingInstructionsEn = f.optionalText(value.bookingInstructionsEn, 'pricing.bookingInstructionsEn', 1000);
  return out;
};

const readCoverage = (value) => {
  if (!value || typeof value !== 'object') f.fail('coverage must be an object');
  const out = {};
  if (value.governorates !== undefined) out.governorates = f.governorates(value.governorates, 'coverage.governorates');
  if (value.notesAr !== undefined) out.notesAr = f.optionalText(value.notesAr, 'coverage.notesAr', 500);
  if (value.notesEn !== undefined) out.notesEn = f.optionalText(value.notesEn, 'coverage.notesEn', 500);
  return out;
};

const durationOptions = (value) => {
  const ok =
    Array.isArray(value) &&
    value.length <= 6 &&
    new Set(value).size === value.length &&
    value.every((n) => Number.isInteger(n) && n >= 15 && n <= 480 && n % 5 === 0);
  if (!ok) f.fail('durationOptions must be up to 6 different whole minutes from 15 to 480, each a multiple of 5');
  return [...value].sort((a, b) => a - b);
};

// null removes it
const priceReference = (value) => {
  if (value === null) return null;
  const ok =
    value && typeof value === 'object' && f.isNumber(value.min) && f.isNumber(value.max) &&
    f.hasDecimals(value.min, 2) && f.hasDecimals(value.max, 2) && value.min > 0 && value.min <= value.max && value.max <= 100000;
  if (!ok) f.fail('priceReference must be { min, max } in EGP with 0 < min <= max <= 100000 and at most 2 decimals (or null)');
  return { min: value.min, max: value.max };
};

// null removes it. Both limits are optional, but at least one must be sent.
const eligibility = (value) => {
  if (value === null) return null;
  const rating = (n) => n === undefined || (f.isNumber(n) && n >= 0 && n <= 5 && f.hasDecimals(n, 1));
  const ok =
    value && typeof value === 'object' && (value.minRating !== undefined || value.maxRating !== undefined) &&
    rating(value.minRating) && rating(value.maxRating) &&
    (value.minRating === undefined || value.maxRating === undefined || value.minRating < value.maxRating);
  if (!ok) f.fail('eligibility must be { minRating, maxRating }: each 0 to 5 with at most one decimal, minRating below maxRating (or null)');
  return pick(value, 'minRating', 'maxRating');
};

// Returns the clean object. partial (PATCH): only the fields that were sent; otherwise (POST) the required ones too.
const validateCatalogBody = (body, { partial }) => {
  const input = pick(body, ...(partial ? EDITABLE : ['code', ...EDITABLE]));
  const out = {};
  if (!partial && input.code !== undefined && input.code !== null && input.code !== '') {
    // Optional: when the admin does not send one, the service generates a unique code (serviceCatalogService.js)
    if (typeof input.code !== 'string' || !/^[a-z0-9][a-z0-9_-]{2,39}$/.test(input.code)) {
      f.fail('code must be 3 to 40 characters: lowercase letters, digits, - or _, starting with a letter or a digit');
    }
    out.code = input.code;
  }
  const has = (key) => input[key] !== undefined;
  const required = (key) => !partial || has(key);

  // A
  if (required('nameAr')) out.nameAr = f.text(input.nameAr, 'nameAr', 3, 100);
  if (required('nameEn')) out.nameEn = f.text(input.nameEn, 'nameEn', 3, 100);
  if (has('categoryId')) out.categoryId = f.optionalId(input.categoryId, 'categoryId');
  if (has('shortDescriptionAr')) out.shortDescriptionAr = f.optionalText(input.shortDescriptionAr, 'shortDescriptionAr', 300);
  if (has('shortDescriptionEn')) out.shortDescriptionEn = f.optionalText(input.shortDescriptionEn, 'shortDescriptionEn', 300);
  if (has('descriptionAr')) out.descriptionAr = f.optionalText(input.descriptionAr, 'descriptionAr', 3000);
  if (has('descriptionEn')) out.descriptionEn = f.optionalText(input.descriptionEn, 'descriptionEn', 3000);
  if (has('imageUrl')) out.imageUrl = f.imageUrl(input.imageUrl, 'imageUrl');
  if (has('icon')) out.icon = f.icon(input.icon, 'icon');
  if (has('displayOrder')) out.displayOrder = f.int(input.displayOrder, 'displayOrder', 0, 9999);
  // B
  if (has('professionIds')) out.professionIds = f.ids(input.professionIds, 'professionIds', { min: 0, max: 10 });
  else if (!partial) out.professionIds = [];
  // C
  if (has('requirementsDetail')) out.requirementsDetail = readRequirementsDetail(input.requirementsDetail);
  if (has('requirements')) out.requirements = f.list(input.requirements, 'requirements', { maxItems: 10, maxLength: 200 });
  // D
  if (has('assessment')) out.assessment = readAssessment(input.assessment);
  if (has('practicalChecklist')) {
    out.practicalChecklist = f.list(input.practicalChecklist, 'practicalChecklist', { maxItems: 15, maxLength: 200 });
    if (out.practicalChecklist.some((item) => item.length < 3)) f.fail('every practicalChecklist item must be 3 to 200 characters');
  }
  // E
  if (has('pricing')) out.pricing = readPricing(input.pricing);
  if (has('durationOptions')) out.durationOptions = durationOptions(input.durationOptions);
  if (has('priceReference')) out.priceReference = priceReference(input.priceReference);
  if (has('eligibility')) out.eligibility = eligibility(input.eligibility);
  // F
  if (has('coverage')) out.coverage = readCoverage(input.coverage);
  // G
  if (has('status')) out.status = f.oneOf(input.status, 'status', ['draft', 'published']); // archive: PATCH /:id/archive
  if (has('isActive')) out.isActive = f.bool(input.isActive, 'isActive');
  if (has('isFeatured')) out.isFeatured = f.bool(input.isFeatured, 'isFeatured');
  if (has('publishAt')) out.publishAt = f.date(input.publishAt, 'publishAt');
  if (has('visibility')) out.visibility = f.oneOf(input.visibility, 'visibility', CATALOG_VISIBILITIES);
  if (!partial && !out.status) out.status = 'draft'; // "Save draft" unless the form said "Publish service"
  return out;
};

// GET /service-catalog?status=&isActive=&categoryId=&professionId=&assessmentType=&featured=&q=&page=&limit=
exports.list = validate((req) => {
  const { status, isActive, categoryId, professionId, assessmentType, featured } = req.query;
  if (status !== undefined && !['all', 'draft', 'published', 'archived'].includes(status)) {
    throw new AppError('status must be all, draft, published or archived', 400);
  }
  if (isActive !== undefined && !['true', 'false'].includes(isActive)) throw new AppError('isActive must be true or false', 400);
  if (featured !== undefined && !['true', 'false'].includes(featured)) throw new AppError('featured must be true or false', 400);
  if (categoryId !== undefined && !isId(categoryId)) throw new AppError('categoryId must be a valid id', 400);
  if (professionId !== undefined && !isId(professionId)) throw new AppError('professionId must be a valid id', 400);
  if (assessmentType !== undefined && !['practical', 'online', 'none'].includes(assessmentType)) {
    throw new AppError('assessmentType must be practical, online or none', 400);
  }
  req.query.q = readSearch(req.query.q);
});

exports.create = validate((req) => {
  req.body = validateCatalogBody(req.body, { partial: false });
});

exports.update = validate((req) => {
  const clean = validateCatalogBody(req.body, { partial: true });
  if (!Object.keys(clean).length) throw new AppError(`Send at least one of: ${EDITABLE.join(', ')}`, 400);
  req.body = clean;
});

exports.validateCatalogBody = validateCatalogBody;
