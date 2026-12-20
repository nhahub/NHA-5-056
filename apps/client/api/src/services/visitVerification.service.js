"use strict";

const crypto = require("node:crypto");
const { getAccessTokenSecret } = require("./token.service");
const bookingService = require("./booking.service");
const rateStore = require("../utils/visitVerificationRateStore");

const CHALLENGE_TTL_MS = 5 * 60 * 1000;
const ISSUE_LIMIT = 5;
const ISSUE_WINDOW_SECONDS = 10 * 60;
const VERIFY_LIMIT = 6;
const VERIFY_WINDOW_SECONDS = 5 * 60;
// wrong codes allowed against one challenge (a 6-digit code then has a 5 in 1,000,000 chance)
const MAX_CODE_ATTEMPTS = 5;

const fail = (statusCode, code, message, publicDetails) => Object.assign(new Error(message), { statusCode, code, ...(publicDetails ? { publicDetails } : {}) });

let rateStoreWarned = false;
/**
 * The Redis window limit is a second layer. The per-challenge attempt cap (stored with the booking)
 * is what bounds guessing, so a Redis outage must not stop every visit from starting.
 */
async function limit(options) {
  try {
    await rateStore.consume(options);
  } catch (error) {
    if (error?.code !== "RATE_LIMIT_UNAVAILABLE") throw error;
    if (!rateStoreWarned) {
      rateStoreWarned = true;
      console.warn("Visit verification: Redis rate limit unavailable; per-code attempt limit still applies.");
    }
  }
}

function credentialHash(action, bookingId, challengeId, value) {
  const message = ["tabibi-visit-v1", action, String(bookingId), challengeId, value].join("\n");
  return crypto.createHmac("sha256", getAccessTokenSecret()).update(message).digest("hex");
}

function matchesHash(expected, actual) {
  if (!/^[a-f0-9]{64}$/.test(expected || "") || !/^[a-f0-9]{64}$/.test(actual || "")) return false;
  return crypto.timingSafeEqual(Buffer.from(expected, "hex"), Buffer.from(actual, "hex"));
}

async function generateStartCredentials(patientUserId, bookingId, ip) {
  await limit({
    operation: "issue-start",
    bookingId,
    actorId: patientUserId,
    ip,
    limit: ISSUE_LIMIT,
    windowSeconds: ISSUE_WINDOW_SECONDS
  });
  const challengeId = crypto.randomBytes(16).toString("hex");
  const token = crypto.randomBytes(32).toString("base64url");
  const code = String(crypto.randomInt(0, 1_000_000)).padStart(6, "0");
  const expiresAt = new Date(Date.now() + CHALLENGE_TTL_MS);
  const challenge = {
    challengeId,
    tokenHash: credentialHash("start", bookingId, challengeId, token),
    codeHash: credentialHash("start", bookingId, challengeId, code),
    expiresAt
  };
  await bookingService.issueStartChallenge(patientUserId, bookingId, challenge);
  // ttlSeconds lets the phone count down from its own clock, whatever time it shows
  return { action: "start", token, code, expiresAt, ttlSeconds: Math.round(CHALLENGE_TTL_MS / 1000) };
}

async function verifyStartCredentials(providerUserId, bookingId, body, ip) {
  const hasToken = typeof body?.token === "string";
  const hasCode = typeof body?.code === "string";
  if (hasToken === hasCode) throw fail(400, "VALIDATION_ERROR", "Provide either a QR token or a six-digit code.");
  if (hasToken && !/^[A-Za-z0-9_-]{43}$/.test(body.token)) throw fail(400, "VALIDATION_ERROR", "The QR token is invalid.");
  if (hasCode && !/^\d{6}$/.test(body.code)) throw fail(400, "VALIDATION_ERROR", "Enter the six-digit verification code.");

  const challenge = await bookingService.getProviderStartChallenge(providerUserId, bookingId);
  if (!challenge) throw fail(410, "VISIT_CHALLENGE_MISSING", "Ask the patient to show the visit-start QR code.");
  if (new Date(challenge.expiresAt).getTime() <= Date.now()) {
    throw fail(410, "VISIT_CHALLENGE_EXPIRED", "The visit-start QR code has expired. Ask the patient to generate a new one.");
  }
  if (Number(challenge.failedAttempts || 0) >= MAX_CODE_ATTEMPTS) {
    throw fail(410, "VISIT_CHALLENGE_EXHAUSTED", "Too many wrong codes. Ask the patient to generate a new one.");
  }
  await limit({
    operation: "verify-start",
    bookingId,
    actorId: providerUserId,
    ip,
    limit: VERIFY_LIMIT,
    windowSeconds: VERIFY_WINDOW_SECONDS
  });

  const field = hasToken ? "tokenHash" : "codeHash";
  const value = hasToken ? body.token : body.code;
  const hash = credentialHash("start", bookingId, challenge.challengeId, value);
  if (!matchesHash(challenge[field], hash)) {
    const attempt = await bookingService.recordFailedStartAttempt(bookingId, challenge.challengeId, MAX_CODE_ATTEMPTS);
    if (attempt?.exhausted) throw fail(410, "VISIT_CHALLENGE_EXHAUSTED", "Too many wrong codes. Ask the patient to generate a new one.");
    throw fail(400, "VISIT_CREDENTIAL_INVALID", "The visit-start code is not valid.", { remainingAttempts: attempt?.remainingAttempts ?? null });
  }
  return bookingService.transitionVerifiedVisit({
    bookingId,
    providerUserId,
    action: "start",
    method: hasToken ? "qr" : "manual",
    credential: { challengeId: challenge.challengeId, field, hash }
  });
}

module.exports = {
  CHALLENGE_TTL_MS,
  MAX_CODE_ATTEMPTS,
  generateStartCredentials,
  verifyStartCredentials
};
