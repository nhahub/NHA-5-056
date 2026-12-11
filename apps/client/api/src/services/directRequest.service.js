// Direct requests (v3.1): a patient asks ONE chosen provider for one of the services that provider is approved for.
// The provider accepts the patient's terms (a booking is created), declines with a reason, or sends a
// counter-proposal (another time and/or price) that the patient then accepts (POST /api/requests/:id/select)
// or declines. The request itself is created by request.service.createDirectRequest.
//
// Rules shared with the public marketplace (marketplace.service.js / providerEligibility.service.js):
//   * the provider must be generally verified and approved for THIS service, cover the governorate and be
//     available at the time; the patient must be eligible (complete profile + verified identity)
//   * the provider's time must be free (no active booking overlapping the visit)
//   * one offer row per provider and request; an agreement creates exactly one booking (pending_payment)
const mongoose = require("mongoose");
const { PatientRequest } = require("../models/PatientRequest");
const { Offer } = require("../models/Offer");
const { Booking } = require("../models/Booking");
const PatientProfile = require("../models/PatientProfile");
const ServiceCatalog = require("../models/ServiceCatalog");
const eligibility = require("./providerEligibility.service");
const market = require("./marketplace.service");
const { sendNotification } = require("./notification.service");
const { httpError, isObjectId, pageOf } = require("../utils/httpError");
const { fromCairoLocal } = require("../utils/cairoTime");

const MIN_LEAD_MS = 2 * 60 * 60 * 1000;
const SCOPES = ["open", "history", "all"];

const firstName = (fullName) => String(fullName || "").trim().split(/\s+/)[0] || null;

const shapeOffer = (offer) =>
  offer
    ? {
        id: offer._id,
        kind: offer.kind || "offer",
        status: offer.status,
        price: offer.price,
        availableAt: offer.availableAt,
        durationMinutes: offer.durationMinutes,
        message: offer.message || null,
        createdAt: offer.createdAt || null,
        updatedAt: offer.updatedAt || null
      }
    : null;

const shapeService = (catalog) =>
  catalog
    ? {
        id: catalog._id,
        code: catalog.code,
        nameAr: catalog.nameAr,
        nameEn: catalog.nameEn,
        imageUrl: catalog.imageUrl || null,
        deliveryType: catalog.pricing?.deliveryType || null,
        minPrice: ServiceCatalog.minPriceOf(catalog),
        estimatedDuration: ServiceCatalog.durationOf(catalog)
      }
    : null;

/** What the chosen provider sees. The exact address stays private until there is a booking (same as public). */
const shapeForProvider = (request, { catalog, patient, offer, now = new Date() }) => {
  const open = request.status === "open" && new Date(request.expiresAt) > now;
  const counterPending = open && offer?.kind === "counter" && offer.status === "sent";
  return {
    id: request._id,
    type: "direct",
    status: request.status === "open" && !open ? "expired" : request.status,
    awaitingResponse: open && !counterPending,
    counterPending,
    description: request.description,
    notes: request.notes || null,
    preferredTime: request.preferredTime,
    respondBy: request.expiresAt,
    governorate: request.address?.governorate || null,
    city: request.address?.city || null,
    budget: request.budget ?? null,
    minPriceSnapshot: request.minPriceSnapshot ?? null,
    currency: request.currency || "EGP",
    patient: { firstName: firstName(patient?.fullName) },
    providerResponse: request.providerResponse?.action ? request.providerResponse : null,
    myOffer: shapeOffer(offer),
    bookingId: request.assignedBookingId || null,
    createdAt: request.createdAt,
    service: shapeService(catalog)
  };
};

const decorate = async (requests, provider, now = new Date()) => {
  const ids = requests.map((r) => r._id);
  const [catalogs, patients, offers] = await Promise.all([
    ServiceCatalog.find({ _id: { $in: [...new Set(requests.map((r) => String(r.catalogId)))] } })
      .select("code nameAr nameEn imageUrl pricing durationOptions priceReference")
      .lean(),
    PatientProfile.find({ _id: { $in: [...new Set(requests.map((r) => String(r.patientId)))] } }).select("fullName").lean(),
    ids.length ? Offer.find({ requestId: { $in: ids }, providerId: provider._id }).lean() : []
  ]);
  const catalogOf = new Map(catalogs.map((c) => [String(c._id), c]));
  const patientOf = new Map(patients.map((p) => [String(p._id), p]));
  const offerOf = new Map(offers.map((o) => [String(o.requestId), o]));
  return requests.map((request) =>
    shapeForProvider(request, {
      catalog: catalogOf.get(String(request.catalogId)),
      patient: patientOf.get(String(request.patientId)),
      offer: offerOf.get(String(request._id)),
      now
    })
  );
};

const scopeFilter = (scope, now) => {
  if (scope === "open") return { status: "open", expiresAt: { $gt: now } };
  if (scope === "history") return { $or: [{ status: { $ne: "open" } }, { status: "open", expiresAt: { $lte: now } }] };
  return {};
};

/** GET /api/provider/direct-requests?scope=open|history|all&page=&limit= */
const listDirectRequests = async (user, query = {}) => {
  const scope = query.scope === undefined ? "open" : query.scope;
  if (!SCOPES.includes(scope)) throw httpError(400, "Invalid scope.", "VALIDATION_ERROR");
  const provider = await eligibility.providerOfUser(user._id);
  const now = new Date();
  const filter = { type: "direct", targetProviderId: provider._id, ...scopeFilter(scope, now) };
  const { page, limit, skip } = pageOf(query);
  const openFilter = { type: "direct", targetProviderId: provider._id, status: "open", expiresAt: { $gt: now } };
  const [rows, total, openCount, awaitingCount] = await Promise.all([
    PatientRequest.find(filter)
      .sort(scope === "open" ? { expiresAt: 1, _id: 1 } : { updatedAt: -1, _id: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    PatientRequest.countDocuments(filter),
    PatientRequest.countDocuments(openFilter),
    // still waiting for THIS provider's answer (a sent counter-proposal waits for the patient instead)
    PatientRequest.countDocuments({ ...openFilter, "providerResponse.action": { $ne: "countered" } })
  ]);
  return {
    requests: await decorate(rows, provider, now),
    pagination: { total, page, limit, pages: Math.ceil(total / limit) },
    counts: { open: openCount, awaiting: awaitingCount }
  };
};

const loadOwnRequest = async (provider, requestId, session = null) => {
  if (!isObjectId(requestId)) throw httpError(404, "Request not found.", "NOT_FOUND");
  let query = PatientRequest.findOne({ _id: requestId, type: "direct", targetProviderId: provider._id });
  if (session) query = query.session(session);
  const request = await query;
  if (!request) throw httpError(404, "Request not found.", "NOT_FOUND");
  return request;
};

/** GET /api/provider/direct-requests/:id */
const getDirectRequest = async (user, requestId) => {
  const provider = await eligibility.providerOfUser(user._id);
  const request = await loadOwnRequest(provider, requestId);
  const [shaped] = await decorate([request.toObject ? request.toObject() : request], provider);
  return shaped;
};

const assertOpen = (request, now = new Date()) => {
  if (request.status !== "open" || request.assignedOfferId || request.assignedBookingId) {
    throw httpError(409, "This request is no longer waiting for an answer.", "REQUEST_NOT_OPEN");
  }
  if (!(new Date(request.expiresAt) > now)) throw httpError(409, "This request has expired.", "REQUEST_EXPIRED");
};

const readDuration = (value, fallback) => {
  const minutes = value === undefined || value === null || value === "" ? fallback : value;
  if (!Number.isInteger(minutes) || minutes < 15 || minutes > 600) {
    throw httpError(400, "Duration must be a whole number of minutes between 15 and 600.", "INVALID_DURATION");
  }
  return minutes;
};

const readMessage = (message) => {
  if (message === undefined || message === null) return null;
  if (typeof message !== "string" || message.length > 2000) throw httpError(400, "Invalid message.", "VALIDATION_ERROR");
  return message.trim() || null;
};

/** The provider must be able to take the visit at `at` (approved for the service, area, hours, free slot). */
const assertProviderCanTake = async (userId, request, at, durationMinutes, session) => {
  const { provider } = await market.checkProviderEligibility(userId, request.catalogId, session);
  if (provider.isAvailable === false) throw httpError(403, "Turn on accepting requests first.", "PROVIDER_UNAVAILABLE");
  if (!eligibility.coversGovernorate(provider, request.address?.governorate)) {
    throw httpError(403, "This address is outside your service areas.", "AREA_NOT_COVERED");
  }
  if (!eligibility.isAvailableAt(provider, at)) throw httpError(403, "This time is outside your working hours.", "OUTSIDE_PROVIDER_HOURS");
  if (await market.providerBusy(provider._id, at, durationMinutes, session)) throw market.slotTaken();
  return provider;
};

const inTransaction = async (work) => {
  const session = await mongoose.startSession();
  try {
    return await session.withTransaction(() => work(session));
  } catch (error) {
    if (error.code === 20 || error.codeName === "IllegalOperation") throw httpError(503, "This action requires a transaction-capable database.", "TRANSACTIONS_REQUIRED");
    if (error.code === 11000 || error.code === 112 || error.hasErrorLabel?.("TransientTransactionError")) throw httpError(409, "Request changed. Refresh and try again.", "CONCURRENT_MODIFICATION");
    throw error;
  } finally {
    await session.endSession();
  }
};

/**
 * POST /api/provider/direct-requests/:id/accept   { durationMinutes?, message? }
 * Accepts the patient's own terms (time + budget) and creates the booking.
 */
const acceptDirectRequest = async (user, requestId, body = {}) => {
  if (!body || typeof body !== "object" || Array.isArray(body)) throw httpError(400, "Invalid payload.", "VALIDATION_ERROR");
  const verified = await eligibility.requireVerifiedProvider(user);
  const message = readMessage(body.message);
  const snapshot = await loadOwnRequest(verified, requestId);

  if (snapshot.status === "assigned" && snapshot.assignedBookingId) {
    const booking = await Booking.findOne({ _id: snapshot.assignedBookingId, providerId: verified._id }).lean();
    if (!booking) throw httpError(409, "This request is no longer waiting for an answer.", "REQUEST_NOT_OPEN");
    return { replayed: true, booking: { id: booking._id, status: booking.status, scheduledAt: booking.scheduledAt }, request: { id: snapshot._id, status: "assigned", bookingId: booking._id } };
  }
  assertOpen(snapshot);
  const catalog = await ServiceCatalog.findById(snapshot.catalogId).lean();
  const durationMinutes = readDuration(body.durationMinutes, ServiceCatalog.durationOf(catalog || {}));
  const at = new Date(snapshot.preferredTime.from);
  const price = snapshot.budget ?? snapshot.minPriceSnapshot ?? null;
  if (!(Number(price) > 0)) throw httpError(409, "This request has no price to accept. Send a proposal with your price.", "PRICE_REQUIRED");
  // The patient must still be eligible at the moment of agreement.
  await require("./request.service").checkPatientEligibility(snapshot.patientUserId);

  const booking = await inTransaction(async (session) => {
    const now = new Date();
    const request = await loadOwnRequest(verified, requestId, session);
    assertOpen(request, now);
    const provider = await assertProviderCanTake(user._id, request, at, durationMinutes, session);
    const patient = await PatientProfile.findOne({ userId: request.patientUserId }).session(session);
    if (!patient || String(patient._id) !== String(request.patientId)) throw httpError(409, "Patient profile no longer matches request.", "DATA_LOAD_FAILED");
    const fields = { kind: "offer", price: Number(price), availableAt: at, durationMinutes, message, status: "accepted", acceptedAt: now, withdrawnAt: null, closedAt: null };
    let offer = await Offer.findOneAndUpdate({ requestId: request._id, providerId: provider._id }, { $set: fields }, { session, returnDocument: "after" });
    if (!offer) [offer] = await Offer.create([{ requestId: request._id, providerId: provider._id, providerUserId: user._id, ...fields }], { session });
    const changed = await PatientRequest.updateOne(
      { _id: request._id, status: "open", assignedOfferId: null, assignedBookingId: null, expiresAt: { $gt: now } },
      { $set: { status: "assigned", assignedOfferId: offer._id, assignedAt: now, providerResponse: { action: "accepted", at: now, reason: null } } }
    ).session(session);
    if (!changed.modifiedCount) throw httpError(409, "Request changed. Refresh and try again.", "CONCURRENT_MODIFICATION");
    const created = await market.createBookingFromAgreement({ session, request, offer, provider, patient });
    const note = market.paymentNote(created);
    await sendNotification({
      userId: request.patientUserId, role: "patient", type: "direct_request_accepted",
      title: "البروفايدر وافق على طلبك", titleEn: "Your request was accepted",
      body: `وافق على الميعاد والسعر اللي طلبتهم. ${note.ar}`, bodyEn: `The provider accepted your time and price. ${note.en}`,
      referenceType: "booking", referenceId: created._id
    }, { session });
    return created;
  });

  await market.afterBookingCreated(booking);
  return {
    replayed: false,
    booking: { id: booking._id, status: booking.status, scheduledAt: booking.scheduledAt },
    request: { id: booking.requestId, status: "assigned", bookingId: booking._id }
  };
};

/** POST /api/provider/direct-requests/:id/decline   { reason }  (5 to 500 characters) */
const declineDirectRequest = async (user, requestId, body = {}) => {
  const reason = typeof body?.reason === "string" ? body.reason.trim() : "";
  if (reason.length < 5 || reason.length > 500) throw httpError(400, "Write a reason between 5 and 500 characters.", "REASON_REQUIRED");
  const provider = await eligibility.providerOfUser(user._id);
  const request = await loadOwnRequest(provider, requestId);
  assertOpen(request);

  await inTransaction(async (session) => {
    const now = new Date();
    const changed = await PatientRequest.updateOne(
      { _id: request._id, status: "open", assignedOfferId: null, assignedBookingId: null },
      { $set: { status: "declined", providerResponse: { action: "declined", at: now, reason } } }
    ).session(session);
    if (!changed.modifiedCount) throw httpError(409, "Request changed. Refresh and try again.", "CONCURRENT_MODIFICATION");
    await Offer.updateMany({ requestId: request._id, status: "sent" }, { $set: { status: "closed", closedAt: now } }).session(session);
    await sendNotification({
      userId: request.patientUserId, role: "patient", type: "direct_request_declined",
      title: "البروفايدر اعتذر عن طلبك", titleEn: "Your request was declined",
      body: `السبب: ${reason}. تقدر تختار بروفايدر تاني أو تنزل الطلب عام.`, bodyEn: `Reason: ${reason}. You can choose another provider or post the request publicly.`,
      referenceType: "request", referenceId: request._id
    }, { session });
  });
  return { request: { id: request._id, status: "declined" } };
};

/**
 * POST /api/provider/direct-requests/:id/counter
 *   { price, availableAt | availableDate + availableTime (Egypt time), durationMinutes, message? }
 * The patient must answer before the proposed time, so the request now waits until then.
 */
const counterDirectRequest = async (user, requestId, body = {}) => {
  if (!body || typeof body !== "object" || Array.isArray(body)) throw httpError(400, "Invalid payload.", "VALIDATION_ERROR");
  const verified = await eligibility.requireVerifiedProvider(user);
  const snapshot = await loadOwnRequest(verified, requestId);
  assertOpen(snapshot);

  const price = body.price;
  if (typeof price !== "number" || !Number.isFinite(price) || price <= 0) throw httpError(400, "Price must be a positive number.", "INVALID_PRICE");
  if (price < (snapshot.minPriceSnapshot || 0)) throw httpError(400, "Price is below the service minimum.", "PRICE_TOO_LOW");
  const raw = body.availableAt ?? fromCairoLocal(body.availableDate, body.availableTime);
  const at = raw ? new Date(raw) : null;
  if (!at || Number.isNaN(at.getTime())) throw httpError(400, "Choose a valid date and time.", "INVALID_TIME_FORMAT");
  if (at.getTime() < Date.now() + MIN_LEAD_MS) throw httpError(400, "The proposed time must be at least 2 hours from now.", "TIME_TOO_SOON");
  const catalog = await ServiceCatalog.findById(snapshot.catalogId).lean();
  const durationMinutes = readDuration(body.durationMinutes, ServiceCatalog.durationOf(catalog || {}));
  const message = readMessage(body.message);

  const offer = await inTransaction(async (session) => {
    const now = new Date();
    const request = await loadOwnRequest(verified, requestId, session);
    assertOpen(request, now);
    const provider = await assertProviderCanTake(user._id, request, at, durationMinutes, session);
    const fields = { kind: "counter", price, availableAt: at, durationMinutes, message, status: "sent", acceptedAt: null, withdrawnAt: null, closedAt: null };
    let row = await Offer.findOneAndUpdate(
      { requestId: request._id, providerId: provider._id, status: { $in: ["sent", "withdrawn", "closed", "rejected"] } },
      { $set: fields },
      { session, returnDocument: "after" }
    );
    if (!row) {
      if (await Offer.findOne({ requestId: request._id, providerId: provider._id }).session(session)) {
        throw httpError(409, "Request changed. Refresh and try again.", "CONCURRENT_MODIFICATION");
      }
      [row] = await Offer.create([{ requestId: request._id, providerId: provider._id, providerUserId: user._id, ...fields }], { session });
    }
    const changed = await PatientRequest.updateOne(
      { _id: request._id, status: "open", assignedOfferId: null, assignedBookingId: null },
      { $set: { expiresAt: at, providerResponse: { action: "countered", at: now, reason: null } } }
    ).session(session);
    if (!changed.modifiedCount) throw httpError(409, "Request changed. Refresh and try again.", "CONCURRENT_MODIFICATION");
    await sendNotification({
      userId: request.patientUserId, role: "patient", type: "counter_offer_received",
      title: "البروفايدر اقترح ميعاد أو سعر تاني", titleEn: "The provider proposed another time or price",
      body: "افتح الطلب ووافق على الاقتراح أو ارفضه.", bodyEn: "Open the request to accept or decline the proposal.",
      referenceType: "request", referenceId: request._id
    }, { session });
    return row;
  });
  return { offer: shapeOffer(offer), request: { id: snapshot._id, status: "open", respondBy: at } };
};

/** POST /api/requests/:id/offers/:offerId/decline (patient): decline the provider's counter-proposal. */
const declineCounterOffer = async (patientUserId, requestId, offerId) => {
  if (!isObjectId(requestId) || !isObjectId(offerId)) throw httpError(404, "Request or offer not found.", "NOT_FOUND");
  const result = await inTransaction(async (session) => {
    const now = new Date();
    const request = await PatientRequest.findOne({ _id: requestId, patientUserId, type: "direct" }).session(session);
    if (!request) throw httpError(404, "Request not found.", "NOT_FOUND");
    assertOpen(request, now);
    const offer = await Offer.findOne({ _id: offerId, requestId: request._id, kind: "counter", status: "sent" }).session(session);
    if (!offer) throw httpError(409, "This proposal is no longer waiting for your answer.", "INVALID_OFFER_STATUS");
    await Offer.updateOne({ _id: offer._id, status: "sent" }, { $set: { status: "rejected", closedAt: now } }).session(session);
    const changed = await PatientRequest.updateOne({ _id: request._id, status: "open", assignedOfferId: null }, { $set: { status: "declined" } }).session(session);
    if (!changed.modifiedCount) throw httpError(409, "Request changed. Refresh and try again.", "CONCURRENT_MODIFICATION");
    await sendNotification({
      userId: offer.providerUserId, role: "provider", type: "counter_offer_declined",
      title: "المريض رفض اقتراحك", titleEn: "Your proposal was declined",
      body: "الطلب اتقفل من غير حجز.", bodyEn: "The request closed without a booking.",
      referenceType: "request", referenceId: request._id
    }, { session });
    return { id: request._id, status: "declined" };
  });
  return { request: result };
};

module.exports = {
  listDirectRequests,
  getDirectRequest,
  acceptDirectRequest,
  declineDirectRequest,
  counterDirectRequest,
  declineCounterOffer,
  shapeForProvider
};
