// Patient service requests (v3): one patient creates a request, many providers apply (send offers), the patient
// compares them and selects one (which creates a booking). This service handles request creation, listing, detail,
// and cancellation. Provider feed and application submission are in marketplace.service.js.
const mongoose = require("mongoose");
const { PatientRequest, REQUEST_MARKETPLACE_STATUSES } = require("../models/PatientRequest");
const { Offer } = require("../models/Offer");
const PatientProfile = require("../models/PatientProfile");
const ProviderProfile = require("../models/ProviderProfile");
const ServiceCatalog = require("../models/ServiceCatalog");
const { UserDocument } = require("../models/UserDocument");
const { PATIENT_DOCUMENTS_CONFIG } = require("../config/documentRequirements");
const { sendNotification } = require("./notification.service");
const { httpError, isObjectId, pageOf } = require("../utils/httpError");
const { fromCairoLocal } = require("../utils/cairoTime");
const { toGovernorateKey } = require("../utils/governorates");
const ServiceAccess = require("../models/ServiceAccess");
const eligibility = require("./providerEligibility.service");

/**
 * Check patient booking eligibility (profile complete + identity verified OR required docs approved)
 * This is the SINGLE SOURCE OF TRUTH for eligibility (same logic as patient.controller.js)
 */
const checkPatientEligibility = async (userId) => {
  const profile = await PatientProfile.findOne({ userId }).lean();
  if (!profile) {
    throw httpError(400, "Patient profile not found. Please complete your profile first.", "PROFILE_NOT_FOUND");
  }

  const missingFields = [];
  if (!profile.fullName || !profile.fullName.trim()) missingFields.push("fullName");
  if (!profile.dateOfBirth) missingFields.push("dateOfBirth");
  if (!profile.gender) missingFields.push("gender");
  if (!profile.location || !profile.location.governorate) missingFields.push("governorate");
  if (!profile.location || !profile.location.city) missingFields.push("city");

  if (missingFields.length > 0) {
    const error = httpError(400, "Profile incomplete. Please complete all required fields.", "PROFILE_INCOMPLETE");
    error.details = { missingFields };
    throw error;
  }

  // Check identity verification OR required documents
  const isIdentityVerified = profile.identityStatus === "verified";
  
  if (!isIdentityVerified) {
    // Check if required documents are approved
    const requiredPatientRules = PATIENT_DOCUMENTS_CONFIG.filter((r) => r.required);
    const activeDocs = await UserDocument.find({
      userId,
      isActiveVersion: true,
      status: "approved"
    }).lean();
    const approvedTypes = new Set(activeDocs.map((d) => d.documentType));
    const hasRequiredDocs = requiredPatientRules.every((r) => approvedTypes.has(r.type));

    if (!hasRequiredDocs) {
      const error = httpError(
        400,
        "Identity verification required. Please complete identity verification or upload required documents.",
        "PATIENT_NOT_VERIFIED"
      );
      error.details = { 
        identityStatus: profile.identityStatus,
        message: "Complete your profile and verify your identity to book services."
      };
      throw error;
    }
  }

  return { profile, eligible: true };
};

/**
 * Validate service request data against service configuration
 */
const validateRequestData = (catalog, requestData) => {
  const { description, address, preferredTime, budget, notes } = requestData;

  // Description required
  if (!description || typeof description !== "string" || description.trim().length < 10) {
    throw httpError(400, "Description must be at least 10 characters.", "INVALID_DESCRIPTION");
  }

  if (description.trim().length > 2000) {
    throw httpError(400, "Description must not exceed 2000 characters.", "DESCRIPTION_TOO_LONG");
  }

  if (notes !== undefined && notes !== null && (typeof notes !== "string" || notes.trim().length > 1000)) {
    throw httpError(400, "Notes must not exceed 1000 characters.", "NOTES_TOO_LONG");
  }

  // Address validation
  if (!address || ![address.governorate, address.city, address.street].every(value => typeof value === "string" && value.trim())) {
    throw httpError(400, "Complete address (governorate, city, street) is required.", "INCOMPLETE_ADDRESS");
  }

  // The database keeps governorate KEYS ("alexandria"); screens may send a key, an English or an Arabic name.
  const governorate = toGovernorateKey(address.governorate);
  if (!governorate) throw httpError(400, "Choose a valid governorate.", "INVALID_GOVERNORATE");

  // Check if service covers the governorate (catalog coverage is stored as keys by the Admin API)
  const coverage = Array.isArray(catalog.coverage?.governorates) ? catalog.coverage.governorates.map(toGovernorateKey).filter(Boolean) : [];
  if (coverage.length > 0 && !coverage.includes(governorate)) {
    throw httpError(400, "This service is not available in your governorate.", "GOVERNORATE_NOT_COVERED");
  }

  // Preferred time validation
  if (!preferredTime || !preferredTime.from) {
    throw httpError(400, "Preferred start time is required.", "INVALID_PREFERRED_TIME");
  }

  const preferredFrom = new Date(preferredTime.from);
  const now = new Date();
  const minLeadTime = new Date(now.getTime() + 2 * 60 * 60 * 1000); // 2 hours from now

  if (isNaN(preferredFrom.getTime())) {
    throw httpError(400, "Invalid preferred time format.", "INVALID_TIME_FORMAT");
  }

  if (preferredFrom < minLeadTime) {
    throw httpError(400, "Preferred time must be at least 2 hours from now.", "TIME_TOO_SOON");
  }

  // Preferred time range validation (if 'to' is provided)
  if (preferredTime.to) {
    const preferredTo = new Date(preferredTime.to);
    if (isNaN(preferredTo.getTime())) {
      throw httpError(400, "Invalid preferred time range.", "INVALID_TIME_RANGE");
    }
    if (preferredTo <= preferredFrom) {
      throw httpError(400, "Preferred end time must be after start time.", "INVALID_TIME_RANGE");
    }
  }

  // Budget validation (optional, but must be >= minimum price if provided)
  const minPrice = ServiceCatalog.minPriceOf(catalog);
  if (budget !== undefined && budget !== null) {
    if (typeof budget !== "number" || !Number.isFinite(budget) || budget < 0) {
      throw httpError(400, "Budget must be a positive number.", "INVALID_BUDGET");
    }
    if (minPrice > 0 && budget < minPrice) {
      const error = httpError(400, `Budget must be at least ${minPrice} EGP (service minimum price).`, "BUDGET_TOO_LOW");
      error.details = { minPrice, budget };
      throw error;
    }
  }

  return { governorate };
};

/** A request address as stored: trimmed parts, governorate as its key. */
const storedAddress = (address, governorate) => ({
  governorate,
  city: address.city.trim(),
  street: address.street.trim(),
  buildingNumber: address.buildingNumber?.trim() || undefined,
  apartmentNumber: address.apartmentNumber?.trim() || undefined,
  locationNotes: address.locationNotes?.trim() || undefined
});

/** "2026-12-08" + "14:00" (Egypt time) becomes preferredTime.from; an ISO preferredTime object passes through. */
const withPreferredTime = (requestData) =>
  typeof requestData.preferredTime === "string" && requestData.preferredDate
    ? { ...requestData, preferredTime: { from: fromCairoLocal(requestData.preferredDate, requestData.preferredTime) } }
    : requestData;

/**
 * Create a service request (Patient)
 * Checks eligibility, validates data, creates request, sets expiry, notifies eligible providers
 */
const createServiceRequest = async (userId, requestData = {}) => {
  if (!requestData || typeof requestData !== "object" || Array.isArray(requestData)) throw httpError(400, "Invalid request payload.", "VALIDATION_ERROR");
  requestData = withPreferredTime(requestData);
  const { catalogId, description, address, preferredTime, budget, notes, coordinates } = requestData;

  // Validate catalogId
  if (!isObjectId(catalogId)) {
    throw httpError(400, "Invalid service ID.", "INVALID_CATALOG_ID");
  }

  // Check patient eligibility (SINGLE SOURCE OF TRUTH)
  const { profile } = await checkPatientEligibility(userId);

  // Load service catalog and validate it's live
  const catalog = await ServiceCatalog.findById(catalogId).lean();
  if (!catalog) {
    throw httpError(404, "Service not found.", "SERVICE_NOT_FOUND");
  }

  if (!ServiceCatalog.isLiveOf(catalog)) {
    throw httpError(400, "This service is not currently available for booking.", "SERVICE_NOT_AVAILABLE");
  }

  // Validate request data against service configuration
  const { governorate } = validateRequestData(catalog, requestData);

  // Calculate expiry: 7 days from now or 1 hour before preferred time (whichever comes first)
  const now = new Date();
  const sevenDaysFromNow = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
  const oneHourBeforePreferred = new Date(new Date(preferredTime.from).getTime() - 60 * 60 * 1000);
  const expiresAt = sevenDaysFromNow < oneHourBeforePreferred ? sevenDaysFromNow : oneHourBeforePreferred;

  // Create the request
  const request = await PatientRequest.create({
    patientId: profile._id,
    patientUserId: userId,
    catalogId,
    type: "public", // direct requests: createDirectRequest
    description: description.trim(),
    address: storedAddress(address, governorate),
    coordinates: coordinates || undefined,
    preferredTime: {
      from: new Date(preferredTime.from),
      to: preferredTime.to ? new Date(preferredTime.to) : undefined
    },
    budget: budget || undefined,
    notes: notes?.trim() || undefined,
    minPriceSnapshot: ServiceCatalog.minPriceOf(catalog),
    currency: catalog.pricing?.currency || "EGP",
    status: "open",
    offersCount: 0,
    expiresAt
  });

  // Tell the providers who can take it (approved for the service, covering the area, available). Best-effort:
  // a notification problem never fails the request.
  notifyMatchingProviders(request).catch((error) => console.error("Failed to notify matching providers", error.code || error.name));

  return {
    request,
    service: {
      id: catalog._id,
      code: catalog.code,
      nameAr: catalog.nameAr,
      nameEn: catalog.nameEn
    }
  };
};

const MAX_MATCH_NOTIFICATIONS = 200;

/**
 * New public request: notify the providers who can take it (approved for the service, covering the governorate,
 * accepting requests and working at that time). One notification per provider and request (eventKey).
 */
const notifyMatchingProviders = async (request) => {
  const accesses = await ServiceAccess.find({ catalogId: request.catalogId, ...eligibility.ELIGIBLE_ACCESS_FILTER }).select("providerId").lean();
  if (!accesses.length) return 0;
  const providers = await ProviderProfile.find({ _id: { $in: accesses.map((a) => a.providerId) }, isApproved: true, isAvailable: { $ne: false } })
    .select("userId serviceArea availability isAvailable")
    .lean();
  const matching = providers.filter(
    (provider) => eligibility.coversGovernorate(provider, request.address?.governorate) && eligibility.isAvailableAt(provider, request.preferredTime?.from)
  );
  if (!matching.length) return 0;
  const active = await eligibility.activeUserIds(matching.map((provider) => provider.userId));
  const targets = matching.filter((provider) => active.has(String(provider.userId))).slice(0, MAX_MATCH_NOTIFICATIONS);
  await Promise.allSettled(
    targets.map((provider) =>
      sendNotification({
        userId: provider.userId,
        role: "provider",
        type: "request_new_match",
        title: "طلب جديد في منطقتك",
        titleEn: "New request in your area",
        body: "مريض نزل طلب لخدمة إنت معتمد فيها. افتح الماركت وقدّم عرضك.",
        bodyEn: "A patient posted a request for a service you are approved for. Open the marketplace to send your offer.",
        referenceType: "request",
        referenceId: request._id,
        eventKey: `request_new_match:${request._id}`
      })
    )
  );
  return targets.length;
};

/**
 * Create a DIRECT request (Patient → one chosen provider, for one service that provider is approved for).
 * Same eligibility, address, time and price rules as a public request, plus the provider's own rules: approved
 * for the service, covers the governorate, accepting requests, working at that time, and free at that time.
 * The provider then accepts, declines or proposes another time/price (directRequest.service.js).
 */
const createDirectRequest = async (userId, requestData = {}) => {
  if (!requestData || typeof requestData !== "object" || Array.isArray(requestData)) throw httpError(400, "Invalid request payload.", "VALIDATION_ERROR");
  requestData = withPreferredTime(requestData);
  const { providerId, catalogId, description, address, preferredTime, budget, notes } = requestData;
  if (!isObjectId(providerId)) throw httpError(400, "Choose a provider.", "INVALID_PROVIDER_ID");
  if (!isObjectId(catalogId)) throw httpError(400, "Invalid service ID.", "INVALID_CATALOG_ID");
  if (typeof budget !== "number" || !Number.isFinite(budget) || budget <= 0) {
    throw httpError(400, "Write the amount you want to pay.", "INVALID_BUDGET");
  }

  const { profile } = await checkPatientEligibility(userId);

  const catalog = await ServiceCatalog.findById(catalogId).lean();
  if (!catalog) throw httpError(404, "Service not found.", "SERVICE_NOT_FOUND");
  if (!ServiceCatalog.isLiveOf(catalog)) throw httpError(400, "This service is not currently available for booking.", "SERVICE_NOT_AVAILABLE");
  const { governorate } = validateRequestData(catalog, requestData);

  const provider = await ProviderProfile.findById(providerId).lean();
  if (!provider) throw httpError(404, "Provider not found.", "PROVIDER_NOT_FOUND");
  if (String(provider.userId) === String(userId)) throw httpError(400, "You cannot request your own service.", "SELF_REQUEST");
  const { checkProviderEligibility, providerBusy, slotTaken } = require("./marketplace.service");
  await checkProviderEligibility(provider.userId, catalog._id);
  const at = new Date(preferredTime.from);
  if (provider.isAvailable === false) throw httpError(403, "This provider is not accepting requests right now.", "PROVIDER_UNAVAILABLE");
  if (!eligibility.coversGovernorate(provider, governorate)) throw httpError(403, "This provider does not serve this governorate.", "AREA_NOT_COVERED");
  if (!eligibility.isAvailableAt(provider, at)) throw httpError(403, "Choose a time inside the provider's working hours.", "OUTSIDE_PROVIDER_HOURS");
  if (await providerBusy(provider._id, at, ServiceCatalog.durationOf(catalog))) throw slotTaken();

  const duplicate = await PatientRequest.exists({
    patientUserId: userId, type: "direct", targetProviderId: provider._id, catalogId: catalog._id, status: "open", expiresAt: { $gt: new Date() }
  });
  if (duplicate) throw httpError(409, "You already have an open request with this provider for this service.", "DIRECT_REQUEST_EXISTS");

  const request = await PatientRequest.create({
    patientId: profile._id,
    patientUserId: userId,
    catalogId: catalog._id,
    type: "direct",
    targetProviderId: provider._id,
    description: description.trim(),
    address: storedAddress(address, governorate),
    preferredTime: { from: at, to: null },
    budget,
    notes: notes?.trim() || undefined,
    minPriceSnapshot: ServiceCatalog.minPriceOf(catalog),
    currency: catalog.pricing?.currency || "EGP",
    status: "open",
    offersCount: 0,
    // The provider has until the visit time to answer; the patient is reminded 60 and 30 minutes before
    // (requestTimers.service.js), and the request expires at that time if nobody answered.
    expiresAt: at
  });

  await sendNotification({
    userId: provider.userId,
    role: "provider",
    type: "direct_request_received",
    title: "طلب مباشر جديد ليك",
    titleEn: "New direct request",
    body: "مريض طلب خدمة منك. وافق، أو اقترح ميعاد أو سعر تاني، أو اعتذر.",
    bodyEn: "A patient requested a service from you. Accept, propose another time or price, or decline.",
    referenceType: "request",
    referenceId: request._id
  });

  return {
    request,
    service: { id: catalog._id, code: catalog.code, nameAr: catalog.nameAr, nameEn: catalog.nameEn },
    provider: { id: provider._id, fullName: provider.fullName }
  };
};

/**
 * List patient's own requests
 */
const listPatientRequests = async (userId, query = {}) => {
  const { status, page = 1, limit = 20 } = query;
  
  const filter = { patientUserId: userId };
  const now = new Date();
  if (status === "closed") {
    filter.$or = [{ status: { $ne: "open" } }, { status: "open", expiresAt: { $lte: now } }];
  } else if (status === "expired") {
    filter.$or = [{ status: "expired" }, { status: "open", expiresAt: { $lte: now } }];
  } else if (status === "open") {
    filter.status = "open";
    filter.expiresAt = { $gt: now };
  } else if (status && REQUEST_MARKETPLACE_STATUSES.includes(status)) {
    filter.status = status;
  }

  const { skip, limit: actualLimit, page: actualPage } = pageOf({ page, limit });

  const [requests, total] = await Promise.all([
    PatientRequest.find(filter)
      .sort({ createdAt: -1, _id: -1 })
      .skip(skip)
      .limit(actualLimit)
      .lean(),
    PatientRequest.countDocuments(filter)
  ]);

  // Enrich with service info
  const catalogIds = [...new Set(requests.map((r) => r.catalogId).filter(Boolean))];
  const catalogs = await ServiceCatalog.find({ _id: { $in: catalogIds } })
    .select("code nameAr nameEn imageUrl")
    .lean();
  const catalogMap = new Map(catalogs.map((c) => [String(c._id), c]));
  // Reuse exactly the same eligibility checks as the offer detail projection.
  const { offerSelectionSnapshots, acceptsOffers } = require("./marketplace.service");
  const openRequests = requests.filter(r => acceptsOffers(r, now));
  const candidateOffers = openRequests.length ? await Offer.find({ requestId: { $in: openRequests.map(r => r._id) }, status: "sent", availableAt: { $gt: now } }).select("requestId providerId providerUserId status kind availableAt").lean() : [];
  const offerSnapshots = await offerSelectionSnapshots(openRequests, candidateOffers, { now, includeProfiles: false });
  // Only selections belonging to requests already scoped to this patient are read.
  const assignedIds = requests.map(r => r.assignedOfferId).filter(Boolean);
  const selectedOffers = assignedIds.length ? await Offer.find({ _id: { $in: assignedIds }, requestId: { $in: requests.map(r => r._id) }, status: "accepted" }).select("requestId providerId").lean() : [];
  const providerIds = [...new Set(selectedOffers.map(o => String(o.providerId)))];
  const selectedProviders = providerIds.length ? await ProviderProfile.find({ _id: { $in: providerIds } }).select("fullName").lean() : [];
  const selectedByRequest = new Map(selectedOffers.map(o => [String(o.requestId), o]));
  const providerById = new Map(selectedProviders.map(p => [String(p._id), p]));
  // Direct requests: the chosen provider and a counter-proposal waiting for the patient.
  const direct = requests.filter(r => r.type === "direct");
  const targetIds = [...new Set(direct.map(r => String(r.targetProviderId)).filter(id => id !== "null"))];
  const targets = targetIds.length ? await ProviderProfile.find({ _id: { $in: targetIds } }).select("fullName photoUrl").lean() : [];
  const targetById = new Map(targets.map(p => [String(p._id), p]));
  const counters = direct.length ? await Offer.find({ requestId: { $in: direct.map(r => r._id) }, kind: "counter", status: "sent" }).select("requestId price availableAt durationMinutes").lean() : [];
  const counterByRequest = new Map(counters.map(o => [String(o.requestId), o]));

  return {
    requests: requests.map((request) => {
      const catalog = catalogMap.get(String(request.catalogId));
      const selected = selectedByRequest.get(String(request._id));
      const selectedProvider = selected && providerById.get(String(selected.providerId));
      return {
        id: request._id,
        type: request.type || "public",
        status: request.status === "open" && new Date(request.expiresAt) <= new Date() ? "expired" : request.status,
        acceptingOffers: request.type === "public" && request.status === "open" && !request.assignedOfferId && !request.assignedBookingId && new Date(request.expiresAt) > new Date(),
        assignedOfferId: request.assignedOfferId || null,
        assignedAt: request.assignedAt || null,
        description: request.description,
        governorate: request.address?.governorate || null,
        city: request.address?.city || null,
        preferredAt: request.preferredTime?.from || null,
        currency: request.currency || "EGP",
        selectedProvider: selectedProvider ? { id: selectedProvider._id, fullName: selectedProvider.fullName } : null,
        budget: request.budget ?? null,
        offersCount: request.offersCount || 0,
        availableOffersCount: offerSnapshots.get(String(request._id))?.request.availableOffersCount ?? 0,
        bookingId: request.assignedBookingId || null,
        expiresAt: request.expiresAt,
        createdAt: request.createdAt,
        ...(request.type === "direct" ? directExtras(request, targetById.get(String(request.targetProviderId)), counterByRequest.get(String(request._id))) : {}),
        service: catalog
          ? {
              id: catalog._id,
              code: catalog.code,
              nameAr: catalog.nameAr,
              nameEn: catalog.nameEn,
              imageUrl: catalog.imageUrl || null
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

/** The direct-request part of a patient's request: who it went to, their answer, and a counter-proposal. */
function directExtras(request, target, counter, now = new Date()) {
  const open = request.status === "open" && new Date(request.expiresAt) > now;
  return {
    targetProvider: target ? { id: target._id, fullName: target.fullName, photoUrl: target.photoUrl || null } : null,
    providerResponse: request.providerResponse?.action ? request.providerResponse : null,
    respondBy: request.expiresAt,
    counter: open && counter
      ? { id: counter._id, price: counter.price, availableAt: counter.availableAt, durationMinutes: counter.durationMinutes, message: counter.message || null, status: counter.status }
      : null
  };
}

/**
 * Get request detail (Patient view - owner only)
 */
const getRequestDetail = async (requestId, userId) => {
  if (!isObjectId(requestId)) {
    throw httpError(404, "Request not found.", "NOT_FOUND");
  }

  const request = await PatientRequest.findOne({
    _id: requestId,
    patientUserId: userId
  }).lean();

  if (!request) {
    throw httpError(404, "Request not found.", "NOT_FOUND");
  }

  // Load service catalog
  const catalog = await ServiceCatalog.findById(request.catalogId)
    .select("code nameAr nameEn shortDescriptionAr shortDescriptionEn imageUrl pricing")
    .lean();

  let extras = {};
  if (request.type === "direct") {
    const [target, counter] = await Promise.all([
      request.targetProviderId ? ProviderProfile.findById(request.targetProviderId).select("fullName photoUrl").lean() : null,
      Offer.findOne({ requestId: request._id, kind: "counter", status: "sent" }).select("price availableAt durationMinutes message status").lean()
    ]);
    extras = directExtras(request, target, counter);
  }

  return {
    request: {
      id: request._id,
      ...extras,
      type: request.type || "public",
      status: request.status === "open" && new Date(request.expiresAt) <= new Date() ? "expired" : request.status,
        acceptingOffers: request.type === "public" && request.status === "open" && !request.assignedOfferId && !request.assignedBookingId && new Date(request.expiresAt) > new Date(),
        assignedOfferId: request.assignedOfferId || null,
        assignedAt: request.assignedAt || null,
      description: request.description,
      address: request.address,
      preferredTime: request.preferredTime,
      budget: request.budget ?? null,
      minPriceSnapshot: request.minPriceSnapshot ?? null,
      currency: request.currency || "EGP",
      notes: request.notes || null,
      offersCount: request.offersCount || 0,
        bookingId: request.assignedBookingId || null,
      expiresAt: request.expiresAt,
      cancellationReason: request.cancellationReason || null,
      createdAt: request.createdAt,
      updatedAt: request.updatedAt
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
          minPrice: ServiceCatalog.minPriceOf(catalog),
          currency: catalog.pricing?.currency || "EGP"
        }
      : null
  };
};

/**
 * Cancel a request (Patient only, before it's assigned)
 */
const cancelRequest = async (requestId, userId, reason) => {
  if (!isObjectId(requestId)) {
    throw httpError(404, "Request not found.", "NOT_FOUND");
  }

  if (!reason || typeof reason !== "string" || reason.trim().length < 5) {
    throw httpError(400, "Cancellation reason must be at least 5 characters.", "REASON_REQUIRED");
  }

  const request = await PatientRequest.findOne({
    _id: requestId,
    patientUserId: userId
  });

  if (!request) {
    throw httpError(404, "Request not found.", "NOT_FOUND");
  }

  if (request.status !== "open") {
    throw httpError(400, `Cannot cancel a request with status '${request.status}'.`, "INVALID_STATUS");
  }

  // Serialize cancellation with application and selection.
  const session = await mongoose.startSession();
  try {
    await session.withTransaction(async () => {
      const changed = await PatientRequest.updateOne({ _id: request._id, patientUserId: userId, status: "open" }, { $set: { status: "cancelled", cancellationReason: reason.trim() } }, { session });
      if (!changed.modifiedCount) throw httpError(409, "Request no longer open.", "REQUEST_NOT_OPEN");
      await Offer.updateMany({ requestId: request._id, status: "sent" }, { $set: { status: "closed", closedAt: new Date() } }, { session });
    });
  } finally { await session.endSession(); }
  request.status = "cancelled";
  request.cancellationReason = reason.trim();

  // Notify providers who applied (best-effort, non-blocking)
  const offers = await Offer.find({ requestId: request._id }).select("providerUserId").lean().catch(error => {
    console.error("Unable to load providers for cancellation notification", error.code || error.name);
    return [];
  });
  if (request.type === "direct" && request.targetProviderId) {
    const target = await ProviderProfile.findById(request.targetProviderId).select("userId").lean().catch(() => null);
    if (target && !offers.some((offer) => String(offer.providerUserId) === String(target.userId))) {
      sendNotification({
        userId: target.userId,
        role: "provider",
        type: "direct_request_cancelled",
        title: "المريض لغى الطلب",
        titleEn: "Request cancelled",
        body: "المريض لغى الطلب المباشر اللي كان مستنيك.",
        bodyEn: "The patient cancelled the direct request that was waiting for you.",
        referenceType: "request",
        referenceId: request._id
      }).catch(() => {});
    }
  }
  for (const offer of offers) {
    sendNotification({
      userId: offer.providerUserId,
      role: "provider",
      type: request.type === "direct" ? "direct_request_cancelled" : "request_cancelled",
      title: "تم إلغاء طلب الخدمة",
      titleEn: "Request Cancelled",
      body: "طلب خدمة تم إلغاؤه من قبل المريض.",
      bodyEn: "A service request you applied to has been cancelled by the patient.",
      referenceType: "request",
      referenceId: request._id
    }).catch(() => {});
  }

  return request;
};

module.exports = {
  checkPatientEligibility,
  createServiceRequest,
  createDirectRequest,
  notifyMatchingProviders,
  listPatientRequests,
  getRequestDetail,
  cancelRequest
};

