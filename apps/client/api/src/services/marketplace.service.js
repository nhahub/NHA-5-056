// Marketplace: Provider feed (available requests) and application submission. Providers see open requests they're
// eligible for, apply with their proposed time and price, and patients compare the offers to select one.
const mongoose = require("mongoose");
const { PatientRequest } = require("../models/PatientRequest");
const { Offer, OFFER_STATUSES } = require("../models/Offer");
const { Booking } = require("../models/Booking");
const ServiceCatalog = require("../models/ServiceCatalog");
const ProviderProfile = require("../models/ProviderProfile");
const PatientProfile = require("../models/PatientProfile");
const ServiceAccess = require("../models/ServiceAccess");
const { sendNotification } = require("./notification.service");
const { ensureConversation } = require("./chat.service");
const domainEvents = require("./domainEvents.service");
const { httpError, isObjectId, pageOf, escapeRegex } = require("../utils/httpError");
const eligibility = require("./providerEligibility.service");
const User = require("../models/User");
const Profession = require("../models/Profession");
const { scheduleFilter } = require("../utils/scheduleRange");
const { fromCairoLocal } = require("../utils/cairoTime");
const { GOVERNORATES, toGovernorateKey } = require("../utils/governorates");

// A booking in one of these states holds the provider's time (pending_payment does not: the payment re-checks it).
const ACTIVE_BOOKING_STATUSES = ["pending_provider", "confirmed", "upcoming", "provider_on_the_way", "arrived", "in_progress"];

/** True when the provider already has an active booking that overlaps [start, start + durationMinutes). */
const providerBusy = async (providerId, start, durationMinutes, session = null) => {
  const from = new Date(start);
  const to = new Date(from.getTime() + Number(durationMinutes || 60) * 60000);
  let query = Booking.findOne({
    providerId,
    status: { $in: ACTIVE_BOOKING_STATUSES },
    $expr: {
      $and: [
        { $lt: ["$scheduledAt", to] },
        { $gt: [{ $add: ["$scheduledAt", { $multiply: ["$durationMinutes", 60000] }] }, from] }
      ]
    }
  }).select("_id");
  if (session) query = query.session(session);
  return !!(await query.lean());
};

const slotTaken = () => httpError(409, "The provider already has a visit at this time.", "SLOT_TAKEN");

/**
 * The one place a booking is created from an agreement: an offer selected on a public request, a direct request
 * accepted by its provider, or the provider's counter-proposal accepted by the patient. Runs inside the caller's
 * transaction; the caller has already moved the request to "assigned" and the offer to "accepted".
 */
const createBookingFromAgreement = async ({ session, request, offer, provider, patient }) => {
  const direct = request.type === "direct";
  // Every agreement creates one unpaid booking; only the payment simulator confirms it (same rule as before v3.1).
  const [booking] = await Booking.create([{
    patientId: patient._id, patientUserId: request.patientUserId, providerId: provider._id, providerUserId: provider.userId,
    serviceId: null, catalogId: request.catalogId, requestId: request._id, offerId: offer._id,
    scheduledAt: new Date(offer.availableAt), durationMinutes: offer.durationMinutes,
    address: request.address, patientNotes: request.notes || null, priceSnapshot: offer.price,
    currencySnapshot: request.currency || "EGP", price: offer.price, source: direct ? "direct" : "request",
    deliveryMode: "home_visit", paymentMethod: "visa_simulation", paymentStatus: "unpaid",
    status: "pending_payment", bookingType: direct ? "direct_request" : "from_offer"
  }], { session });
  const linked = await PatientRequest.updateOne({ _id: request._id, assignedOfferId: offer._id }, { $set: { assignedBookingId: booking._id } }).session(session);
  if (!linked.modifiedCount) throw httpError(409, "Booking link failed.", "CONCURRENT_MODIFICATION");
  return booking;
};

/** After the transaction: chat for a confirmed booking (retry-safe, also repairs a missed one) and the domain event. */
const afterBookingCreated = async (booking, { emit = true } = {}) => {
  if (booking.status !== "pending_payment") {
    try { await ensureConversation(booking); }
    catch (error) { console.error("Failed to ensure booking conversation", error.code || error.name); }
  }
  if (emit) {
    domainEvents.emit(domainEvents.EVENT_TYPES.BOOKING_CREATED, { bookingId: booking._id, requestId: booking.requestId, offerId: booking.offerId, providerId: booking.providerId, patientId: booking.patientId, catalogId: booking.catalogId, price: booking.priceSnapshot, scheduledAt: booking.scheduledAt, status: booking.status, source: booking.source || "request", timestamp: new Date() });
  }
};

const paymentNote = () => ({ ar: "في انتظار الدفع التجريبي.", en: "Awaiting simulated payment." });

/**
 * Check if provider is eligible for a service (approved, authorized for service, not revoked)
 */
const checkProviderEligibility = async (providerUserId, catalogId, session = null) => {
  const provider = await ProviderProfile.findOne({ userId: providerUserId }).session(session).lean();
  const active = await User.exists({ _id: providerUserId, isActive: true, role: "provider" }).session(session);
  if (!active) throw httpError(403, "Provider account is inactive.", "PROVIDER_NOT_APPROVED");
  
  if (!provider) {
    throw httpError(400, "Provider profile not found.", "PROFILE_NOT_FOUND");
  }

  if (!provider.isApproved) {
    throw httpError(403, "Your provider account is not approved yet.", "PROVIDER_NOT_APPROVED");
  }

  // Check if provider has access to this service (approved service access)
  const serviceAccess = await ServiceAccess.findOne({
    providerId: provider._id,
    catalogId,
    ...eligibility.ELIGIBLE_ACCESS_FILTER
  }).session(session).lean();

  if (!serviceAccess) {
    throw httpError(403, "You are not authorized to offer this service.", "SERVICE_NOT_AUTHORIZED");
  }

  const catalog = await ServiceCatalog.findById(catalogId).session(session).lean();
  if (!catalog || !ServiceCatalog.isLiveOf(catalog)) {
    throw httpError(403, "This service is no longer published.", "SERVICE_NOT_AUTHORIZED");
  }
  return { provider, serviceAccess };
};

/**
 * Get available requests feed (Provider view)
 * Shows open requests for services the provider is authorized for, in their coverage area
 */
const getAvailableRequests = async (providerUserId, query = {}) => {
  const { catalogId, governorate, search, applicationState = "new", sort = "newest", page = 1, limit = 20 } = query;
  if (!["new", "all", "applied"].includes(applicationState) || !["newest", "appointment"].includes(sort) || (search !== undefined && (typeof search !== "string" || search.length > 100)) || (catalogId !== undefined && !isObjectId(catalogId)) || (governorate !== undefined && typeof governorate !== "string")) throw httpError(400, "Invalid marketplace filters.", "VALIDATION_ERROR");
  const dateFilter = scheduleFilter(query, { allowUnscheduled: true });

  // Get provider profile and their authorized services
  const provider = await ProviderProfile.findOne({ userId: providerUserId }).lean();
  const active = await User.exists({ _id: providerUserId, role: "provider", isActive: true });
  if (!active || !provider || !provider.isApproved || provider.isAvailable === false) {
    return { requests: [], pagination: { total: 0, page: 1, limit: 20, pages: 0 } };
  }

  // Get provider's authorized catalog services
  const authorizedServices = await ServiceAccess.find({
    providerId: provider._id,
    ...eligibility.ELIGIBLE_ACCESS_FILTER
  }).select("catalogId").lean();

  const publishedCatalogs = await ServiceCatalog.find({ _id: { $in: authorizedServices.map(s => s.catalogId) }, ...ServiceCatalog.liveFilter() }).select("_id").lean();
  const authorizedCatalogIds = publishedCatalogs.map(c => c._id);
  if (authorizedCatalogIds.length === 0) {
    return { requests: [], pagination: { total: 0, page: 1, limit: 20, pages: 0 } };
  }

  // Build filter: open requests, for authorized services, not expired
  const coverage = eligibility.coverageOf(provider);
  const areaNames = GOVERNORATES.filter(g => coverage.includes(g.key)).flatMap(g => [g.key, g.ar, g.en]);
  const filter = {
    status: "open",
    type: "public",
    assignedOfferId: null,
    assignedBookingId: null,
    catalogId: { $in: authorizedCatalogIds },
    "address.governorate": { $in: areaNames },
    expiresAt: { $gt: new Date() }
  };

  if (dateFilter) filter["preferredTime.from"] = dateFilter;

  // Filter by specific catalog if provided
  if (catalogId && isObjectId(catalogId)) {
    filter.catalogId = { $in: authorizedCatalogIds.filter(id => String(id) === String(catalogId)) };
  }

  // Filter by governorate if provided (provider coverage)
  if (governorate && typeof governorate === "string") {
    filter["address.governorate"].$in = filter["address.governorate"].$in.filter(area => toGovernorateKey(area) === toGovernorateKey(governorate));
  }

  // Search only within the authorized request filter; escape literal user text.
  if (search?.trim()) {
    const term = new RegExp(escapeRegex(search.trim()), "i");
    const matching = await ServiceCatalog.find({ _id: filter.catalogId, $or: [{nameAr: term}, {nameEn: term}, {code: term}] }).select("_id").lean();
    filter.$or = [{description: term}, {"address.city": term}, {catalogId: {$in: matching.map(c => c._id)}}];
  }

  // Default feed excludes own offers; schedule can explicitly include them.
  const existingOffers = applicationState === "all" ? [] : await Offer.find({
    providerUserId,
    requestId: { $exists: true }
  }).select("requestId status").lean();
  
  const appliedRequestIds = existingOffers.filter(o => o.status !== "withdrawn").map(o => o.requestId);
  if (applicationState === "new" && appliedRequestIds.length > 0) filter._id = { $nin: appliedRequestIds };
  if (applicationState === "applied") filter._id = { $in: appliedRequestIds };
  const ownOffers = new Map(existingOffers.map(o => [String(o.requestId), o]));

  const { skip, limit: actualLimit, page: actualPage } = pageOf({ page, limit });

  const [requests, total] = await Promise.all([
    PatientRequest.find(filter)
      .sort(sort === "appointment" ? { "preferredTime.from": 1, _id: 1 } : { createdAt: -1, _id: -1 })
      .skip(skip)
      .limit(actualLimit)
      .lean(),
    PatientRequest.countDocuments(filter)
  ]);

  if (applicationState === "all" && requests.length) {
    const own = await Offer.find({providerUserId, requestId: {$in: requests.map(r => r._id)}}).select("requestId status").lean();
    for (const offer of own) ownOffers.set(String(offer.requestId), offer);
  }

  // Enrich with service info (but NOT full patient details - privacy)
  const catalogIds = [...new Set(requests.map((r) => r.catalogId).filter(Boolean))];
  const catalogs = await ServiceCatalog.find({ _id: { $in: catalogIds } })
    .select("code nameAr nameEn imageUrl pricing")
    .lean();
  const catalogMap = new Map(catalogs.map((c) => [String(c._id), c]));

  return {
    requests: requests.map((request) => {
      const catalog = catalogMap.get(String(request.catalogId));
      return {
        id: request._id,
        alreadyApplied: ownOffers.has(String(request._id)) && ownOffers.get(String(request._id)).status !== "withdrawn",
        application: ownOffers.has(String(request._id)) ? { id: ownOffers.get(String(request._id))._id, status: ownOffers.get(String(request._id)).status } : null,
        type: request.type || "public",
        status: request.status,
        description: request.description,
        // Show coarse location only (not full address until selected)
        governorate: request.address?.governorate || null,
        city: request.address?.city || null,
        preferredTime: request.preferredTime,
        budget: request.budget || null,
        minPriceSnapshot: request.minPriceSnapshot || null,
        currency: request.currency || "EGP",
        offersCount: request.offersCount || 0,
        expiresAt: request.expiresAt,
        createdAt: request.createdAt,
        service: catalog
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
          : null
      };
    }),
    pagination: {
      total,
      page: actualPage,
      limit: actualLimit,
      pages: Math.ceil(total / actualLimit)
    }
  };
};

/**
 * Get request detail for provider (before applying)
 * Shows more details than the feed, but still not full patient info (privacy)
 */
const getRequestDetailForProvider = async (requestId, providerUserId) => {
  if (!isObjectId(requestId)) {
    throw httpError(404, "Request not found.", "NOT_FOUND");
  }

  const request = await PatientRequest.findOne({
    _id: requestId,
    type: "public",
    status: "open",
    assignedOfferId: null,
    assignedBookingId: null,
    expiresAt: { $gt: new Date() }
  }).lean();

  if (!request) {
    throw httpError(404, "Request not found or no longer available.", "NOT_FOUND");
  }

  const { provider } = await checkProviderEligibility(providerUserId, request.catalogId);
  if (!eligibility.coversGovernorate(provider, request.address?.governorate) || provider.isAvailable === false) {
    throw httpError(403, "Request outside provider coverage or availability.", "NOT_ELIGIBLE");
  }

  // Check if provider already applied
  const existingOffer = await Offer.findOne({
    requestId: request._id,
    providerUserId
  }).lean();

  // Load service catalog
  const catalog = await ServiceCatalog.findById(request.catalogId)
    .select("code nameAr nameEn shortDescriptionAr shortDescriptionEn imageUrl pricing")
    .lean();

  return {
    request: {
      id: request._id,
      type: request.type || "public",
      status: request.status,
      description: request.description,
      governorate: request.address?.governorate || null,
      city: request.address?.city || null,
      preferredTime: request.preferredTime,
      budget: request.budget || null,
      minPriceSnapshot: request.minPriceSnapshot || null,
      currency: request.currency || "EGP",
      notes: request.notes || null,
      offersCount: request.offersCount || 0,
      expiresAt: request.expiresAt,
      createdAt: request.createdAt
    },
    service: catalog
      ? {
          id: catalog._id,
          code: catalog.code,
          nameAr: catalog.nameAr,
          nameEn: catalog.nameEn,
          shortDescriptionAr: catalog.shortDescriptionAr,
          shortDescriptionEn: catalog.shortDescriptionEn,
          imageUrl: catalog.imageUrl || null,
          deliveryType: catalog.pricing?.deliveryType || null,
          minPrice: ServiceCatalog.minPriceOf(catalog),
          estimatedDuration: ServiceCatalog.durationOf(catalog)
        }
      : null,
    alreadyApplied: !!existingOffer && existingOffer.status !== "withdrawn",
    canWithdraw: existingOffer?.status === "sent" && acceptsOffers(request, new Date()),
    existingOffer: existingOffer
      ? {
          id: existingOffer._id,
          price: existingOffer.price,
          availableAt: existingOffer.availableAt,
          durationMinutes: existingOffer.durationMinutes,
          message: existingOffer.message || null,
          status: existingOffer.status,
          createdAt: existingOffer.createdAt
        }
      : null
  };
};

/**
 * Apply to a request (Provider submits an offer)
 * Creates an Offer, increments offersCount, notifies patient
 */
const applyToRequest = async (requestId, providerUserId, offerData = {}) => {
  if (!offerData || typeof offerData !== "object" || Array.isArray(offerData)) throw httpError(400, "Invalid offer payload.", "VALIDATION_ERROR");
  if (!isObjectId(requestId)) {
    throw httpError(404, "Request not found.", "NOT_FOUND");
  }

  const { price, durationMinutes, message } = offerData;
  const availableAt = offerData.availableAt ?? fromCairoLocal(offerData.availableDate, offerData.availableTime);

  // Validate offer data
  if (typeof price !== "number" || !Number.isFinite(price) || price <= 0) {
    throw httpError(400, "Price must be a positive number.", "INVALID_PRICE");
  }

  if (!availableAt) {
    throw httpError(400, "Available time is required.", "INVALID_TIME");
  }

  if (typeof availableAt !== "string" && !(availableAt instanceof Date)) throw httpError(400, "Invalid available time format.", "INVALID_TIME_FORMAT");
  const proposedTime = new Date(availableAt);
  if (isNaN(proposedTime.getTime())) {
    throw httpError(400, "Invalid available time format.", "INVALID_TIME_FORMAT");
  }

  const now = new Date();
  const minLeadTime = new Date(now.getTime() + 2 * 60 * 60 * 1000);
  if (proposedTime < minLeadTime) {
    throw httpError(400, "Available time must be at least 2 hours from now.", "TIME_TOO_SOON");
  }

  if (!Number.isInteger(durationMinutes) || durationMinutes < 15) {
    throw httpError(400, "Duration must be at least 15 minutes.", "INVALID_DURATION");
  }

  // Load request
  const request = await PatientRequest.findById(requestId);
  if (!request) {
    throw httpError(404, "Request not found.", "NOT_FOUND");
  }

  if (request.type !== "public" || request.status !== "open" || request.assignedOfferId || request.assignedBookingId) {
    throw httpError(400, `Cannot apply to a request with status '${request.status}'.`, "REQUEST_NOT_OPEN");
  }

  if (request.expiresAt <= now) {
    throw httpError(400, "This request has expired.", "REQUEST_EXPIRED");
  }

  // Check provider eligibility
  const { provider } = await checkProviderEligibility(providerUserId, request.catalogId);
  if (!eligibility.coversGovernorate(provider, request.address?.governorate) || !eligibility.isAvailableAt(provider, proposedTime)) {
    throw httpError(403, "Request outside provider coverage or availability.", "NOT_ELIGIBLE");
  }
  if (message != null && (typeof message !== "string" || message.length > 2000)) throw httpError(400, "Invalid message.", "VALIDATION_ERROR");
  if (price < (request.minPriceSnapshot || 0)) throw httpError(400, "Price below the request minimum.", "PRICE_TOO_LOW");

  // Check for duplicate application (unique index enforces this, but check early for better error)
  const existingOffer = await Offer.findOne({
    requestId: request._id,
    providerId: provider._id
  });

  // A withdrawn offer can be sent again: the same row is reused (one row per provider and request).
  if (existingOffer && existingOffer.status !== "withdrawn") {
    throw httpError(409, "You have already applied to this request.", "APPLICATION_ALREADY_EXISTS");
  }
  if (await providerBusy(provider._id, proposedTime, durationMinutes)) throw slotTaken();

  // Check if proposed time is within patient's preferred window (if specified)
  if (request.preferredTime?.to) {
    const preferredTo = new Date(request.preferredTime.to);
    if (proposedTime < new Date(request.preferredTime.from) || proposedTime > preferredTo) {
      throw httpError(400, "Proposed time is outside the patient's preferred time range.", "TIME_OUTSIDE_RANGE");
    }
  }

  // Serialize applications against assignment/cancellation.
  const session = await mongoose.startSession();
  let offer, updatedRequest;
  try {
    await session.withTransaction(async () => {
      updatedRequest = await PatientRequest.findOneAndUpdate({ _id: request._id, status: "open", type: "public", assignedOfferId: null, assignedBookingId: null, expiresAt: { $gt: new Date() } }, { $inc: { offersCount: 1 } }, { session, returnDocument: "after" });
      if (!updatedRequest) throw httpError(409, "Request no longer open.", "REQUEST_NOT_OPEN");
      const current = await checkProviderEligibility(providerUserId, updatedRequest.catalogId, session);
      if (String(current.provider._id) !== String(provider._id) || !eligibility.coversGovernorate(current.provider, updatedRequest.address?.governorate) || !eligibility.isAvailableAt(current.provider, proposedTime)) throw httpError(403, "Request outside provider coverage or availability.", "NOT_ELIGIBLE");
      const fields = {
        kind: "offer",
        price,
        message: message?.trim() || null,
        availableAt: proposedTime,
        durationMinutes: parseInt(durationMinutes, 10),
        status: "sent"
      };
      if (existingOffer) {
        offer = await Offer.findOneAndUpdate(
          { _id: existingOffer._id, status: "withdrawn" },
          { $set: { ...fields, withdrawnAt: null, closedAt: null } },
          { session, returnDocument: "after" }
        );
        if (!offer) throw httpError(409, "You have already applied to this request.", "APPLICATION_ALREADY_EXISTS");
      } else {
        [offer] = await Offer.create([{ requestId: request._id, providerId: provider._id, providerUserId, ...fields }], { session });
      }
      // Commit notification records together with the new offer.
      await sendNotification({
        userId: request.patientUserId,
        role: "patient",
        type: "offer_received",
        title: "عرض جديد",
        titleEn: "New Offer",
        body: `تلقيت عرضًا جديدًا لطلب الخدمة.`,
        bodyEn: `You received a new offer for your service request.`,
        referenceType: "request",
        referenceId: request._id
      }, { session });

      // Notify provider (confirmation)
      await sendNotification({
        userId: providerUserId,
        role: "provider",
        type: "application_submitted",
        title: "تم إرسال العرض",
        titleEn: "Application Submitted",
        body: "تم إرسال عرضك بنجاح.",
        bodyEn: "Your offer has been submitted successfully.",
        referenceType: "offer",
        referenceId: offer._id
      }, { session });

    });
  } catch (error) {
    if (error.code === 11000) throw httpError(409, "You have already applied to this request.", "APPLICATION_ALREADY_EXISTS");
    throw error;
  } finally { await session.endSession(); }


  return {
    offer,
    request: {
      id: request._id,
      offersCount: updatedRequest.offersCount
    }
  };
};

/**
 * List provider's own applications (offers they sent)
 */
const getMyApplications = async (providerUserId, query = {}, applicationId = null) => {
  const { status, page = 1, limit = 20 } = query;

  const filter = { providerUserId };
  if (status !== undefined) {
    if (!OFFER_STATUSES.includes(status)) throw httpError(400, "Invalid application status.", "VALIDATION_ERROR");
    filter.status = status;
  }
  if (applicationId) filter._id = applicationId;
  const dateFilter = scheduleFilter(query);
  if (dateFilter) filter.availableAt = dateFilter;

  const { skip, limit: actualLimit, page: actualPage } = pageOf({ page, limit });

  // The new Marketplace UI is scoped to public-request offers. Keep the legacy
  // unscoped own-offer list contract for other existing API consumers.
  const publicOnly = query.marketplaceOnly === "true";
  if (query.marketplaceOnly !== undefined && !publicOnly) throw httpError(400, "Invalid marketplace scope.", "VALIDATION_ERROR");
  let offers, total;
  if (publicOnly) {
    // Mongoose does not cast aggregation filters; cast authenticated and validated IDs explicitly.
    const castId = id => mongoose.Types.ObjectId.createFromHexString(String(id));
    const match = { ...filter, providerUserId: castId(providerUserId), ...(applicationId ? { _id: castId(applicationId) } : {}) };
    const [result] = await Offer.aggregate([
      { $match: match },
      { $sort: { createdAt: -1, _id: -1 } },
      { $lookup: { from: PatientRequest.collection.name, localField: "requestId", foreignField: "_id", pipeline: [{ $match: {type: "public"} }, { $project: {_id: 1} }], as: "requestScope" } },
      { $match: { "requestScope.0": { $exists: true } } },
      { $facet: { rows: [{ $skip: skip }, { $limit: actualLimit }, { $unset: "requestScope" }], meta: [{ $count: "total" }] } }
    ]);
    offers = result?.rows ?? [];
    total = result?.meta?.[0]?.total ?? 0;
  } else {
    [offers, total] = await Promise.all([
      Offer.find(filter).sort({ createdAt: -1, _id: -1 }).skip(skip).limit(actualLimit).lean(),
      Offer.countDocuments(filter)
    ]);
  }

  // Enrich with request and service info
  const requestIds = [...new Set(offers.map((o) => o.requestId).filter(Boolean))];
  const requests = await PatientRequest.find({ _id: { $in: requestIds } })
    .select("catalogId type assignedOfferId assignedBookingId address preferredTime status expiresAt createdAt currency budget" + (applicationId ? " description notes minPriceSnapshot" : ""))
    .lean();
  const requestMap = new Map(requests.map((r) => [String(r._id), r]));

  const catalogIds = [...new Set(requests.map((r) => r.catalogId).filter(Boolean))];
  const catalogs = await ServiceCatalog.find({ _id: { $in: catalogIds } })
    .select("code nameAr nameEn imageUrl pricing")
    .lean();
  const catalogMap = new Map(catalogs.map((c) => [String(c._id), c]));

  return {
    applications: offers.map((offer) => {
      const request = requestMap.get(String(offer.requestId));
      const catalog = request ? catalogMap.get(String(request.catalogId)) : null;
      
      return {
        id: offer._id,
        status: offer.status,
        price: offer.price,
        availableAt: offer.availableAt,
        durationMinutes: offer.durationMinutes,
        message: offer.message || null,
        createdAt: offer.createdAt,
        updatedAt: offer.updatedAt || null,
        withdrawnAt: offer.withdrawnAt || null,
        canWithdraw: !!request && offer.status === "sent" && acceptsOffers(request, new Date()),
        canResubmit: !!request && offer.status === "withdrawn" && acceptsOffers(request, new Date()),
        acceptedAt: offer.acceptedAt || null,
        closedAt: offer.closedAt || null,
        request: request
          ? {
              id: request._id,
              status: request.status === "open" && new Date(request.expiresAt) <= new Date() ? "expired" : request.status,
              preferredTime: request.preferredTime,
              ...(applicationId ? { description: request.description, notes: request.notes || null, minPriceSnapshot: request.minPriceSnapshot ?? null } : {}),
              currency: request.currency || "EGP",
              budget: request.budget ?? null,
              governorate: request.address?.governorate || null,
              city: request.address?.city || null,
              createdAt: request.createdAt
            }
          : null,
        service: catalog
          ? {
              id: catalog._id,
              code: catalog.code,
              nameAr: catalog.nameAr,
              nameEn: catalog.nameEn,
              imageUrl: catalog.imageUrl || null,
              deliveryType: catalog.pricing?.deliveryType || null
            }
          : null
      };
    }),
    pagination: {
      total,
      page: actualPage,
      limit: actualLimit,
      pages: Math.ceil(total / actualLimit)
    }
  };
};

// Historical detail is independent of the request's current open/expired state.
const getMyApplication = async (providerUserId, applicationId) => {
  if (!isObjectId(applicationId)) throw httpError(404, "Application not found.", "NOT_FOUND");
  const result = await getMyApplications(providerUserId, {limit: 1, marketplaceOnly: "true"}, applicationId);
  if (!result.applications.length) throw httpError(404, "Application not found.", "NOT_FOUND");
  return result.applications[0];
};

/**
 * Get offers for a request (Patient view - full provider profiles for comparison)
 * No N+1 queries, privacy enforced (no phone/email/documents)
 */
const getRequestOffers = async (requestId, patientUserId, onlyOfferId = null) => {
  if (!isObjectId(requestId) || (onlyOfferId !== null && !isObjectId(onlyOfferId))) {
    throw httpError(404, "Request or offer not found.", "NOT_FOUND");
  }
  const request = await PatientRequest.findOne({ _id: requestId, patientUserId }).lean();
  if (!request) throw httpError(404, "Request not found.", "NOT_FOUND");
  const offers = await Offer.find({ requestId: request._id, ...(onlyOfferId ? { _id: onlyOfferId } : {}) })
    .sort({ createdAt: 1, _id: 1 }).lean();
  if (onlyOfferId && !offers.length) throw httpError(404, "Offer not found.", "OFFER_NOT_FOUND");
  const snapshots = await offerSelectionSnapshots([request], offers);
  const { offers: shaped, request: summary } = snapshots.get(String(request._id));
  return onlyOfferId ? { offer: shaped[0] } : { offers: shaped, request: summary };
};

const acceptsOffers = (request, now) => request.type === "public" && request.status === "open" && !request.assignedOfferId && !request.assignedBookingId && new Date(request.expiresAt) > now;
// A direct request is answered by its own provider; the patient can then accept that provider's counter-proposal.
const acceptsCounter = (request, now) => request.type === "direct" && request.status === "open" && !request.assignedOfferId && !request.assignedBookingId && new Date(request.expiresAt) > now;

// Shared batched selection projection, used by owner-scoped list and detail reads.
// Callers must supply only requests already authorized for the acting patient.
async function offerSelectionSnapshots(requests, offers, { now = new Date(), includeProfiles = true } = {}) {
  const providerIds = [...new Set(offers.map(o => String(o.providerId)))];
  const userIds = [...new Set(offers.map(o => String(o.providerUserId)))];
  const catalogIds = [...new Set(requests.map(r => String(r.catalogId)))];
  const [catalogs, providers, activeUsers, accesses] = await Promise.all([
    catalogIds.length ? ServiceCatalog.find({ _id: { $in: catalogIds } }).select("code nameAr nameEn status isActive publishAt").lean() : [],
    providerIds.length ? ProviderProfile.find({ _id: { $in: providerIds } }).select("userId isApproved isAvailable availability serviceArea" + (includeProfiles ? " fullName photoUrl yearsOfExperience ratingAvg ratingCount professionId education certifications" : "")).lean() : [],
    userIds.length ? User.find({ _id: { $in: userIds }, role: "provider", isActive: true }).select("_id").lean() : [],
    providerIds.length ? ServiceAccess.find({ providerId: { $in: providerIds }, catalogId: { $in: catalogIds }, ...eligibility.ELIGIBLE_ACCESS_FILTER }).select("providerId catalogId").lean() : []
  ]);
  const professionIds = includeProfiles ? [...new Set(providers.map(p => p.professionId).filter(Boolean).map(String))] : [];
  const professions = professionIds.length ? await Profession.find({ _id: { $in: professionIds } }).select("name nameAr nameEn").lean() : [];
  const providerMap = new Map(providers.map(p => [String(p._id), p]));
  const professionMap = new Map(professions.map(p => [String(p._id), p]));
  const catalogMap = new Map(catalogs.map(c => [String(c._id), c]));
  const active = new Set(activeUsers.map(u => String(u._id)));
  const approved = new Set(accesses.map(a => `${a.providerId}:${a.catalogId}`));
  const grouped = new Map(requests.map(r => [String(r._id), []]));
  for (const offer of offers) grouped.get(String(offer.requestId))?.push(offer);
  return new Map(requests.map(request => {
    const catalog = catalogMap.get(String(request.catalogId));
    const serviceLive = !!catalog && ServiceCatalog.isLiveOf(catalog, now);
    const direct = request.type === "direct";
    const acceptingOffers = direct ? acceptsCounter(request, now) : acceptsOffers(request, now);
    const shaped = grouped.get(String(request._id)).map(offer => {
      const provider = providerMap.get(String(offer.providerId));
      const publicProfile = !!provider?.isApproved && String(provider.userId) === String(offer.providerUserId) && active.has(String(offer.providerUserId));
      const serviceApproved = publicProfile && serviceLive && approved.has(`${provider._id}:${request.catalogId}`);
      const rightKind = direct ? offer.kind === "counter" && String(offer.providerId) === String(request.targetProviderId) : offer.kind !== "counter";
      const selectable = acceptingOffers && offer.status === "sent" && rightKind && new Date(offer.availableAt) > now && serviceApproved &&
        eligibility.coversGovernorate(provider, request.address?.governorate) && eligibility.isAvailableAt(provider, offer.availableAt);
      if (!includeProfiles) return { selectable: Boolean(selectable) };
      const profession = professionMap.get(String(provider?.professionId));
      return {
        id: offer._id, kind: offer.kind || "offer", status: offer.status, price: offer.price, availableAt: offer.availableAt,
        durationMinutes: offer.durationMinutes, message: offer.message || null,
        createdAt: offer.createdAt, updatedAt: offer.updatedAt, acceptedAt: offer.acceptedAt || null,
        selectable: Boolean(selectable),
        provider: provider ? {
          id: provider._id, fullName: provider.fullName, publicProfile,
          ...(publicProfile ? {
            photoUrl: provider.photoUrl || null,
            title: profession ? { nameAr: profession.nameAr || profession.name, nameEn: profession.nameEn || profession.name } : null,
            yearsOfExperience: provider.yearsOfExperience ?? null,
            education: (provider.education || []).map(({ degree, institution, graduationYear }) => ({ degree, institution, graduationYear })),
            certifications: (provider.certifications || []).map(({ name, issuer }) => ({ name, issuer })),
            ratingAvg: provider.ratingCount ? provider.ratingAvg : null, ratingCount: provider.ratingCount || 0,
            approvedServices: serviceApproved ? [{ id: catalog._id, nameAr: catalog.nameAr, nameEn: catalog.nameEn }] : []
          } : {})
        } : null
      };
    });
    return [String(request._id), { offers: shaped, request: {
      id: request._id, status: request.status === "open" && new Date(request.expiresAt) <= now ? "expired" : request.status,
      offersCount: shaped.length, availableOffersCount: shaped.filter(o => o.selectable).length,
      acceptingOffers, selectionAvailable: shaped.some(o => o.selectable),
      assignedOfferId: request.assignedOfferId || null, bookingId: request.assignedBookingId || null,
      assignedAt: request.assignedAt || null, currency: request.currency || "EGP"
    }}];
  }));
}

/**
 * Select an offer (Patient accepts one provider's offer) - ATOMIC TRANSACTION
 * This is THE CORE of the booking system: creates exactly one booking per request
 * 
 * Transaction steps:
 * 1. PatientRequest: open → assigned (conditional on current status)
 * 2. Selected Offer: sent → accepted (conditional)
 * 3. All other Offers: sent → closed (batch update)
 * 4. Create Booking (source: "request", copy schedule from offer, snapshot tracking flag)
 * 5. Create/activate Conversation (idempotent via unique index)
 * 
 * Selection notifications commit with the request, offers and booking.
 * Existing conversation and domain event integration runs after commit.
 */
const selectOffer = async (requestId, offerId, patientUserId) => {
  if (!isObjectId(requestId) || !isObjectId(offerId)) throw httpError(400, "Invalid request or offer ID.", "INVALID_ID");
  const session = await mongoose.startSession();
  let outcome;
  try {
    // Driver retries transient transactions and ambiguous commits. No non-atomic fallback on standalone MongoDB.
    outcome = await session.withTransaction(async () => {
      const request = await PatientRequest.findOne({ _id: requestId, patientUserId }).session(session);
      if (!request) throw httpError(404, "Request not found.", "NOT_FOUND");
      const direct = request.type === "direct";
      const now = new Date();
      if (request.status === "assigned") {
        if (String(request.assignedOfferId) !== String(offerId)) throw httpError(409, "Another offer has already been selected.", "OFFER_ALREADY_SELECTED");
        const existing = await Booking.findOne({ _id: request.assignedBookingId, requestId: request._id, offerId, patientUserId }).session(session);
        const offer = await Offer.findOne({ _id: offerId, requestId: request._id, status: "accepted" }).session(session);
        if (!existing || !offer || String(existing.providerId) !== String(offer.providerId)) throw httpError(409, "Selection record requires reconciliation.", "SELECTION_INCONSISTENT");
        return { booking: existing, request: selectionSummary(request, existing, offer, request.assignedAt), replayed: true };
      }
      const open = direct ? acceptsCounter(request, now) : acceptsOffers(request, now);
      if (!open) throw httpError(409, "Request is no longer open.", "REQUEST_NOT_OPEN");
      const selectedOffer = await Offer.findOne({ _id: offerId, requestId: request._id }).session(session);
      if (!selectedOffer) throw httpError(404, "Offer not found.", "OFFER_NOT_FOUND");
      // Public request: one of the providers' offers. Direct request: the chosen provider's counter-proposal.
      const rightKind = direct
        ? selectedOffer.kind === "counter" && String(selectedOffer.providerId) === String(request.targetProviderId)
        : selectedOffer.kind !== "counter";
      if (selectedOffer.status !== "sent" || !rightKind) throw httpError(409, "Offer is no longer available.", "INVALID_OFFER_STATUS");
      if (!(new Date(selectedOffer.availableAt) > now)) throw httpError(409, "The proposed appointment has passed.", "OFFER_EXPIRED");
      const { provider } = await checkProviderEligibility(selectedOffer.providerUserId, request.catalogId, session);
      if (String(provider._id) !== String(selectedOffer.providerId) || !eligibility.coversGovernorate(provider, request.address?.governorate) || !eligibility.isAvailableAt(provider, selectedOffer.availableAt)) throw httpError(409, "The provider is no longer eligible.", "NOT_ELIGIBLE");
      if (await providerBusy(provider._id, selectedOffer.availableAt, selectedOffer.durationMinutes, session)) throw slotTaken();
      const patient = await PatientProfile.findOne({ userId: patientUserId }).session(session);
      if (!patient || String(patient._id) !== String(request.patientId)) throw httpError(409, "Patient profile no longer matches request.", "DATA_LOAD_FAILED");
      // Same request write as apply/cancel serializes those operations. Preserve original preferredTime.
      const assignedAt = new Date();
      const changed = await PatientRequest.updateOne({ _id: request._id, patientUserId, type: request.type, status: "open", assignedOfferId: null, assignedBookingId: null, expiresAt: { $gt: assignedAt } }, { $set: { status: "assigned", assignedOfferId: selectedOffer._id, assignedAt } }).session(session);
      if (!changed.modifiedCount) throw httpError(409, "Request changed. Refresh and try again.", "CONCURRENT_MODIFICATION");
      const accepted = await Offer.updateOne({ _id: selectedOffer._id, requestId: request._id, status: "sent", availableAt: { $gt: assignedAt } }, { $set: { status: "accepted", acceptedAt: assignedAt } }).session(session);
      if (!accepted.modifiedCount) throw httpError(409, "Offer changed. Refresh and try again.", "CONCURRENT_MODIFICATION");
      const otherFilter = { requestId: request._id, _id: { $ne: selectedOffer._id }, status: "sent" };
      const others = await Offer.find(otherFilter).select("_id providerUserId").session(session).lean();
      await Offer.updateMany(otherFilter, { $set: { status: "closed", closedAt: assignedAt } }).session(session);
      const booking = await createBookingFromAgreement({ session, request, offer: selectedOffer, provider, patient });
      const note = paymentNote(booking);
      // Existing notification collection participates in the same transaction. Retries cannot create duplicates.
      if (direct) {
        await sendNotification({ userId: provider.userId, role: "provider", type: "counter_offer_accepted", title: "المريض وافق على اقتراحك", titleEn: "Your proposal was accepted", body: `المريض وافق على الميعاد والسعر اللي اقترحتهم. ${note.ar}`, bodyEn: `The patient accepted your proposed time and price. ${note.en}`, referenceType: "booking", referenceId: booking._id }, { session });
        await sendNotification({ userId: patientUserId, role: "patient", type: "counter_offer_accepted", title: "اتعمل الحجز", titleEn: "Booking created", body: note.ar, bodyEn: note.en, referenceType: "booking", referenceId: booking._id }, { session });
      } else {
        for (const user of [{ id: patientUserId, role: "patient" }, { id: provider.userId, role: "provider" }]) {
          await sendNotification({ userId: user.id, role: user.role, type: "offer_accepted", title: "تم اختيار العرض", titleEn: "Offer selected", body: note.ar, bodyEn: note.en, referenceType: "booking", referenceId: booking._id }, { session });
        }
        for (const other of others) {
          await sendNotification({ userId: other.providerUserId, role: "provider", type: "offer_closed", title: "لم يتم اختيار العرض", titleEn: "Offer not selected", body: "تم اختيار مقدم خدمة آخر لهذا الطلب.", bodyEn: "Another provider was selected for this request.", referenceType: "offer", referenceId: other._id }, { session });
        }
      }
      return { booking, request: selectionSummary(request, booking, selectedOffer, assignedAt), replayed: false };
    });
  } catch (error) {
    if (error.code === 20 || error.codeName === "IllegalOperation") throw httpError(503, "Selection requires a transaction-capable database.", "TRANSACTIONS_REQUIRED");
    if (error.code === 11000 || error.code === 112 || error.hasErrorLabel?.("TransientTransactionError")) throw httpError(409, "Request changed. Refresh and try again.", "CONCURRENT_MODIFICATION");
    throw error;
  } finally { await session.endSession(); }
  // Preserve the existing idempotent downstream integration; retry can repair a missed conversation.
  await afterBookingCreated(outcome.booking, { emit: !outcome.replayed });
  return outcome;
};

/**
 * Provider takes back an offer (public request) or a counter-proposal (direct request) the patient has not
 * answered yet. The row stays (one row per provider and request): sending again reuses it.
 */
const withdrawOffer = async (offerId, providerUserId) => {
  if (!isObjectId(offerId)) throw httpError(404, "Offer not found.", "OFFER_NOT_FOUND");
  const session = await mongoose.startSession();
  try {
    return await session.withTransaction(async () => {
      const offer = await Offer.findOne({ _id: offerId, providerUserId }).session(session);
      if (!offer) throw httpError(404, "Offer not found.", "OFFER_NOT_FOUND");
      if (offer.status !== "sent") throw httpError(409, "Only an offer waiting for the patient can be withdrawn.", "OFFER_NOT_WITHDRAWABLE");
      const request = await PatientRequest.findOne({ _id: offer.requestId }).session(session);
      if (!request || request.status !== "open" || request.assignedOfferId || request.assignedBookingId) {
        throw httpError(409, "Request no longer open.", "REQUEST_NOT_OPEN");
      }
      const now = new Date();
      if (request.type === "public" && !acceptsOffers(request, now)) {
        throw httpError(409, "Request no longer open.", "REQUEST_NOT_OPEN");
      }
      const changed = await Offer.updateOne({ _id: offer._id, status: "sent" }, { $set: { status: "withdrawn", withdrawnAt: now } }).session(session);
      if (!changed.modifiedCount) throw httpError(409, "Offer changed. Refresh and try again.", "CONCURRENT_MODIFICATION");
      const direct = request.type === "direct";
      if (direct) {
        // Back to waiting for this provider's answer, until the patient's own time.
        await PatientRequest.updateOne(
          { _id: request._id, status: "open" },
          { $set: { expiresAt: request.preferredTime?.from || request.expiresAt, providerResponse: { action: null, at: null, reason: null } } }
        ).session(session);
      } else {
        await PatientRequest.updateOne({ _id: request._id, offersCount: { $gt: 0 } }, { $inc: { offersCount: -1 } }).session(session);
      }
      await sendNotification({
        userId: request.patientUserId, role: "patient", type: direct ? "counter_offer_withdrawn" : "offer_withdrawn",
        title: "مقدم خدمة سحب عرضه", titleEn: "An offer was withdrawn",
        body: direct ? "البروفايدر سحب اقتراحه، وطلبك رجع مستني رده." : "سحب أحد مقدمي الخدمة عرضه على طلبك.",
        bodyEn: direct ? "The provider withdrew the proposal; your request is waiting for their answer again." : "A provider withdrew their offer on your request.",
        referenceType: "request", referenceId: request._id
      }, { session });
      return { offer: { id: offer._id, status: "withdrawn", withdrawnAt: now }, request: { id: request._id, type: request.type } };
    });
  } catch (error) {
    if (error.code === 20 || error.codeName === "IllegalOperation") throw httpError(503, "This action requires a transaction-capable database.", "TRANSACTIONS_REQUIRED");
    throw error;
  } finally { await session.endSession(); }
};

function selectionSummary(request, booking, offer, assignedAt) {
  return { id: request._id, status: "assigned", assignedOfferId: booking.offerId, selectedProviderId: booking.providerId,
    bookingId: booking._id, assignedAt, preferredTime: request.preferredTime, proposedAt: offer.availableAt, acceptingOffers: false };
}

module.exports = {
  ACTIVE_BOOKING_STATUSES,
  providerBusy,
  slotTaken,
  createBookingFromAgreement,
  afterBookingCreated,
  paymentNote,
  acceptsCounter,
  checkProviderEligibility,
  getAvailableRequests,
  getRequestDetailForProvider,
  applyToRequest,
  getMyApplications,
  getMyApplication,
  getRequestOffers,
  offerSelectionSnapshots,
  acceptsOffers,
  selectOffer,
  withdrawOffer
};

