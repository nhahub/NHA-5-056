// One way to throw an error the central error handler (app.js) understands:
//   throw httpError(409, "This request was already accepted.", "REQUEST_CLOSED")
// The handler answers { success: false, code, message } with that status.
const httpError = (statusCode, message, code, extra = {}) => {
  const error = new Error(message);
  error.statusCode = statusCode;
  if (code) error.code = code;
  Object.assign(error, extra);
  return error;
};

// Express 5 forwards rejected promises, but the existing controllers all use try/catch: keep that shape short.
const handle = (fn) => async (req, res, next) => {
  try {
    await fn(req, res, next);
  } catch (error) {
    next(error);
  }
};

const isObjectId = (value) =>
  (typeof value === "string" || (value && value._bsontype === "ObjectId")) && /^[0-9a-f]{24}$/i.test(String(value));

// Page / limit from a query string: default 20, never more than 50
const pageOf = (query = {}) => {
  const page = Math.max(parseInt(query.page, 10) || 1, 1);
  const limit = Math.min(Math.max(parseInt(query.limit, 10) || 20, 1), 50);
  const skip = (page - 1) * limit;
  if (!Number.isSafeInteger(skip) || skip > 100000) throw httpError(400, "Page offset is too large.", "VALIDATION_ERROR");
  return { page, limit, skip };
};

const escapeRegex = (text) => String(text).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// Text from a body: trimmed, or "" when missing; throws 400 when too long / too short
const readText = (value, field, { min = 0, max = 1000, required = false } = {}) => {
  if (value === undefined || value === null || value === "") {
    if (required) throw httpError(400, `${field} is required.`, "VALIDATION_ERROR");
    return "";
  }
  if (typeof value !== "string") throw httpError(400, `${field} must be text.`, "VALIDATION_ERROR");
  const text = value.trim();
  if (text.length < min || text.length > max) {
    throw httpError(400, `${field} must be ${min} to ${max} characters.`, "VALIDATION_ERROR");
  }
  return text;
};

const readMoney = (value, field, { min = 0, max = 100000 } = {}) => {
  const number = typeof value === "string" && value.trim() !== "" ? Number(value) : value;
  if (typeof number !== "number" || !Number.isFinite(number) || number < min || number > max) {
    throw httpError(400, `${field} must be an amount from ${min} to ${max}.`, "VALIDATION_ERROR");
  }
  return Math.round(number * 100) / 100;
};

module.exports = { httpError, handle, isObjectId, pageOf, escapeRegex, readText, readMoney };
