// Small field readers shared by the v3 validators (provider types, categories, catalog, applications, online exams).
// Each one returns the clean value or throws a 400 AppError that names the field. Checks that need the database stay
// in the services.
const AppError = require('../utils/appError');
const { isId } = require('../utils/objectId');
const { DOCUMENT_TYPES, DOCUMENT_KEY_PATTERN, FILE_FORMATS, GOVERNORATES } = require('../constants');

const fail = (message) => {
  throw new AppError(message, 400);
};
exports.fail = fail;

const isNumber = (n) => typeof n === 'number' && Number.isFinite(n);
// at most `places` decimals, without floating-point surprises (0.1 * 100 is 10.000000000000002)
const hasDecimals = (n, places) => Math.abs(Math.round(n * 10 ** places) - n * 10 ** places) < 1e-9;

// Required text: min to max characters after trimming
exports.text = (value, field, min, max) => {
  if (typeof value !== 'string' || value.trim().length < min || value.trim().length > max) {
    fail(`${field} must be ${min} to ${max} characters`);
  }
  return value.trim();
};

// Optional text: null or '' clears it (returns ''), otherwise up to max characters
exports.optionalText = (value, field, max) => {
  if (value === null || value === '') return '';
  if (typeof value !== 'string' || value.trim().length > max) fail(`${field} must be text, up to ${max} characters`);
  return value.trim();
};

exports.bool = (value, field) => {
  if (typeof value !== 'boolean') fail(`${field} must be true or false`);
  return value;
};

exports.int = (value, field, min, max) => {
  if (!Number.isInteger(value) || value < min || value > max) fail(`${field} must be a whole number from ${min} to ${max}`);
  return value;
};

// EGP amounts: at most 2 decimals
exports.money = (value, field, min, max) => {
  if (!isNumber(value) || value < min || value > max || !hasDecimals(value, 2)) {
    fail(`${field} must be an amount from ${min} to ${max} with at most 2 decimals`);
  }
  return value;
};

exports.oneOf = (value, field, values) => {
  if (!values.includes(value)) fail(`${field} must be one of: ${values.join(', ')}`);
  return value;
};

// A list of short texts (empty items are dropped, duplicates removed)
exports.list = (value, field, { maxItems, maxLength }) => {
  if (!Array.isArray(value)) fail(`${field} must be a list`);
  const items = value.map((item) => {
    if (typeof item !== 'string' || item.trim().length > maxLength) fail(`every ${field} item must be text, up to ${maxLength} characters`);
    return item.trim();
  });
  const clean = [...new Set(items.filter(Boolean))];
  if (clean.length > maxItems) fail(`${field} can have at most ${maxItems} items`);
  return clean;
};

exports.id = (value, field) => {
  if (!isId(value)) fail(`${field} must be a valid id`);
  return value;
};

exports.optionalId = (value, field) => (value === null || value === '' ? null : exports.id(value, field));

exports.ids = (value, field, { min, max }) => {
  if (!Array.isArray(value) || value.length < min || value.length > max || !value.every(isId) || new Set(value).size !== value.length) {
    fail(`${field} must be ${min} to ${max} different ids`);
  }
  return value;
};

// An image link: https only (images are hosted outside the Admin API)
exports.imageUrl = (value, field) => {
  if (value === null || value === '') return '';
  let ok = typeof value === 'string' && value.length <= 500;
  if (ok) {
    try {
      ok = new URL(value).protocol === 'https:';
    } catch {
      ok = false;
    }
  }
  if (!ok) fail(`${field} must be an https link, up to 500 characters`);
  return value;
};

// A lucide icon name such as "stethoscope" or "heart-pulse"
exports.icon = (value, field) => {
  if (value === null || value === '') return '';
  if (typeof value !== 'string' || !/^[a-z0-9-]{2,40}$/.test(value)) fail(`${field} must be an icon name (a-z, 0-9, -)`);
  return value;
};

// An ISO date (or null to clear)
exports.date = (value, field) => {
  if (value === null) return null;
  const when = typeof value === 'string' ? new Date(value) : null;
  if (!when || Number.isNaN(when.getTime())) fail(`${field} must be a date, for example 2026-12-01T10:00:00Z`);
  return when;
};

exports.governorates = (value, field) => {
  if (!Array.isArray(value) || !value.every((item) => GOVERNORATES.includes(item))) {
    fail(`${field} must be a list of governorate keys`);
  }
  return [...new Set(value)];
};

// Document requirements of a provider type or a catalog service
exports.documentRequirements = (value, field, maxItems) => {
  if (!Array.isArray(value) || value.length > maxItems) fail(`${field} must be a list of up to ${maxItems} documents`);
  const out = value.map((item, index) => {
    const at = `${field}[${index}]`;
    if (!item || typeof item !== 'object') fail(`${at} must be an object`);
    if (typeof item.key !== 'string' || !DOCUMENT_KEY_PATTERN.test(item.key)) {
      fail(`${at}.key must be 2 to 60 lowercase letters, digits or _ (starting with a letter or a digit)`);
    }
    const doc = {
      key: item.key,
      nameAr: exports.text(item.nameAr, `${at}.nameAr`, 2, 100),
      nameEn: exports.text(item.nameEn, `${at}.nameEn`, 2, 100),
      required: item.required === undefined ? true : exports.bool(item.required, `${at}.required`),
      expiryRequired: item.expiryRequired === undefined ? false : exports.bool(item.expiryRequired, `${at}.expiryRequired`),
      maxSizeMb: item.maxSizeMb === undefined ? 5 : exports.int(item.maxSizeMb, `${at}.maxSizeMb`, 1, 5),
      displayOrder: item.displayOrder === undefined ? index : exports.int(item.displayOrder, `${at}.displayOrder`, 0, 999),
    };
    if (item.description !== undefined) doc.description = exports.optionalText(item.description, `${at}.description`, 500);
    const formats = item.acceptedFormats === undefined ? ['pdf', 'jpg', 'jpeg', 'png'] : item.acceptedFormats;
    if (!Array.isArray(formats) || formats.length < 1 || !formats.every((f) => FILE_FORMATS.includes(f))) {
      fail(`${at}.acceptedFormats must be 1 or more of: ${FILE_FORMATS.join(', ')}`);
    }
    doc.acceptedFormats = [...new Set(formats)];
    if (item.legacyType !== undefined && item.legacyType !== null && item.legacyType !== '') {
      doc.legacyType = exports.oneOf(item.legacyType, `${at}.legacyType`, DOCUMENT_TYPES);
    }
    return doc;
  });
  if (new Set(out.map((doc) => doc.key)).size !== out.length) fail(`${field}: every document needs a different key`);
  return out;
};

exports.isNumber = isNumber;
exports.hasDecimals = hasDecimals;

// Bilingual additional requirements of a catalog service: each item is { nameEn, nameAr }. Both keys are kept and at
// least one must be filled (a legacy plain string is accepted and stored as English). Empty items are dropped.
exports.additionalRequirements = (value, field, maxItems) => {
  if (!Array.isArray(value)) fail(`${field} must be a list`);
  const out = [];
  value.forEach((item, index) => {
    const at = `${field}[${index}]`;
    if (typeof item === 'string') {
      const text = item.trim();
      if (!text) return;
      if (text.length > 300) fail(`${at} must be up to 300 characters`);
      out.push({ nameEn: text, nameAr: '' });
      return;
    }
    if (!item || typeof item !== 'object') fail(`${at} must be an object with nameEn and nameAr`);
    const nameEn = typeof item.nameEn === 'string' ? item.nameEn.trim() : '';
    const nameAr = typeof item.nameAr === 'string' ? item.nameAr.trim() : '';
    if (nameEn.length > 300 || nameAr.length > 300) fail(`${at}: each translation must be up to 300 characters`);
    if (!nameEn && !nameAr) return;
    out.push({ nameEn, nameAr });
  });
  const seen = new Set();
  const clean = out.filter((item) => {
    const key = `${item.nameEn}\u0000${item.nameAr}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
  if (clean.length > maxItems) fail(`${field} can have at most ${maxItems} items`);
  return clean;
};
