const WINDOW_MS = 15 * 60 * 1000;
const LIMITS = {
  request: 8,
  verify: 20
};

const buckets = new Map();

const clientKey = (req) => {
  const forwarded = req.headers["x-forwarded-for"];
  if (typeof forwarded === "string" && forwarded.trim()) {
    return forwarded.split(",")[0].trim();
  }
  return req.ip || req.socket?.remoteAddress || "unknown";
};

const hit = (kind, id) => {
  const key = `${kind}:${id}`;
  const now = Date.now();
  let bucket = buckets.get(key);
  if (!bucket || bucket.resetAt <= now) {
    bucket = { count: 0, resetAt: now + WINDOW_MS };
  }
  bucket.count += 1;
  buckets.set(key, bucket);

  if (buckets.size > 5000) {
    for (const [entryKey, entry] of buckets) {
      if (entry.resetAt <= now) buckets.delete(entryKey);
    }
  }

  if (bucket.count > LIMITS[kind]) {
    const error = new Error("Too many OTP requests. Please try again later.");
    error.statusCode = 429;
    error.code = "RATE_LIMITED";
    error.retryAfter = Math.max(1, Math.ceil((bucket.resetAt - now) / 1000));
    throw error;
  }
};

const limitOtpRequest = (req, _res, next) => {
  try {
    hit("request", clientKey(req));
    const email = typeof req.body?.email === "string" ? req.body.email.trim().toLowerCase() : "";
    if (email) hit("request", email);
    next();
  } catch (error) {
    next(error);
  }
};

const limitOtpVerify = (req, _res, next) => {
  try {
    hit("verify", clientKey(req));
    const email = typeof req.body?.email === "string" ? req.body.email.trim().toLowerCase() : "";
    if (email) hit("verify", email);
    next();
  } catch (error) {
    next(error);
  }
};

module.exports = { limitOtpRequest, limitOtpVerify };
