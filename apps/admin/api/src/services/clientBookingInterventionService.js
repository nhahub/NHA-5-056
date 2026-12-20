"use strict";

const crypto = require("node:crypto");
const AppError = require("../utils/appError");

const secret = () => process.env.INTERNAL_SERVICE_SECRET || process.env.ADMIN_SERVICE_SECRET || null;

async function callClient(path, adminId, body) {
  const baseUrl = process.env.CLIENT_API_INTERNAL_URL;
  const key = secret();
  if (!baseUrl || !key) throw new AppError("Client booking intervention service is not configured.", 503);

  let url;
  try {
    const base = new URL(baseUrl);
    url = new URL(path, base.origin);
  } catch {
    throw new AppError("Client booking intervention service is not configured correctly.", 503);
  }

  const timestamp = String(Date.now());
  const nonce = crypto.randomBytes(18).toString("base64url");
  const caller = "admin-backend";
  const bodyText = JSON.stringify(body);
  const bodyDigest = crypto.createHash("sha256").update(bodyText).digest("hex");
  const stringToSign = `PATCH:${url.pathname}:${timestamp}:${nonce}:${caller}:${adminId}:${bodyDigest}`;
  const signature = crypto.createHmac("sha256", key).update(stringToSign).digest("hex");

  let response;
  try {
    response = await fetch(url, {
      method: "PATCH",
      headers: {
        "content-type": "application/json",
        "x-internal-signature": signature,
        "x-internal-timestamp": timestamp,
        "x-internal-nonce": nonce,
        "x-internal-caller": caller,
        "x-admin-id": String(adminId)
      },
      body: bodyText,
      signal: AbortSignal.timeout(10_000)
    });
  } catch {
    throw new AppError("Client booking service is unavailable. Try again shortly.", 503);
  }

  let payload;
  try {
    payload = await response.json();
  } catch {
    throw new AppError("Client booking service returned an invalid response.", 502);
  }
  if (!response.ok || payload?.success !== true) {
    const statusCode = response.ok ? 502 : response.status;
    const error = new AppError(
      statusCode < 500 ? payload?.message || "The intervention could not be completed." : "Client booking service is unavailable.",
      statusCode < 500 ? statusCode : 502
    );
    if (typeof payload?.code === "string") error.code = payload.code;
    throw error;
  }
  return payload.data;
}

exports.overrideVisitStart = (bookingId, adminId, reason) =>
  callClient(`/api/internal/reviews/bookings/${encodeURIComponent(bookingId)}/visit-start/override`, adminId, { reason });

exports.acknowledgeVisitReview = (bookingId, adminId, note) =>
  callClient(`/api/internal/reviews/bookings/${encodeURIComponent(bookingId)}/visit-review/acknowledge`, adminId, { note });

exports.resolveVisitDispute = (bookingId, adminId, decision, reason) =>
  callClient(`/api/internal/reviews/bookings/${encodeURIComponent(bookingId)}/visit-dispute/resolve`, adminId, { decision, reason });
