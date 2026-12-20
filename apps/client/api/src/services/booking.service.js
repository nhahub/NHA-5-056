const mongoose = require("mongoose");
const { Booking } = require("../models/Booking");
const { Service } = require("../models/Service");
const ProviderProfile = require("../models/ProviderProfile");
const PatientProfile = require("../models/PatientProfile");
const Rating = require("../models/Rating");
const TimeProposal = require("../models/TimeProposal");
const { PatientRequest } = require("../models/PatientRequest");
const { getOrCreateProviderBalance, deductCommission } = require("./balance.service");
const { sendNotification } = require("./notification.service");
const domainEvents = require("./domainEvents.service");
const { scheduleFilter } = require("../utils/scheduleRange");
const { pageOf, isObjectId } = require("../utils/httpError");
const { visitReviewFlags, durationReason } = require("../utils/visitReview");

const VISIT_START_STATUSES = ["confirmed", "upcoming", "provider_on_the_way", "arrived"];

/**
 * Check if a scheduled timestamp falls inside a provider's availability slots
 */
const isInsideProviderAvailability = (availability, scheduledDate) => {
  if (!availability || !Array.isArray(availability) || availability.length === 0) {
    return true; // No strict availability configured -> open
  }

  const DAYS = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];
  const dayName = DAYS[scheduledDate.getDay()];

  const daySlots = availability.filter((slot) => slot.day && slot.day.toLowerCase() === dayName);
  if (daySlots.length === 0) return false;

  const hours = scheduledDate.getHours();
  const minutes = scheduledDate.getMinutes();
  const scheduledMins = hours * 60 + minutes;

  return daySlots.some((slot) => {
    if (!slot.startTime || !slot.endTime) return true;
    const [startH, startM] = slot.startTime.split(":").map(Number);
    const [endH, endM] = slot.endTime.split(":").map(Number);
    const startMins = startH * 60 + (startM || 0);
    const endMins = endH * 60 + (endM || 0);
    return scheduledMins >= startMins && scheduledMins <= endMins;
  });
};

/**
 * Check provider schedule overlap for a time window [start, start + durationMinutes]
 */
const checkProviderOverlap = async (providerId, startTime, durationMinutes, excludeBookingId = null) => {
  const windowStart = new Date(startTime);
  const windowEnd = new Date(windowStart.getTime() + durationMinutes * 60 * 1000);

  const query = {
    providerId,
    status: { $in: ["pending_provider", "confirmed", "upcoming", "provider_on_the_way", "arrived", "in_progress"] },
    $and: [{ $or: [{ status: { $ne: "in_progress" } }, { visitEndedAt: null }] }],
    $expr: {
      $and: [
        { $lt: ["$scheduledAt", windowEnd] },
        {
          $gt: [
            { $add: ["$scheduledAt", { $multiply: ["$durationMinutes", 60 * 1000] }] },
            windowStart
          ]
        }
      ]
    }
  };

  if (excludeBookingId) {
    query._id = { $ne: excludeBookingId };
  }

  const conflictingBooking = await Booking.findOne(query);
  return !!conflictingBooking;
};

/**
 * Patient: Create Booking
 */
const createPatientBooking = async (patientUserId, bookingData) => {
  const { serviceId, scheduledAt, address, patientNotes } = bookingData;
  if (!serviceId || !scheduledAt || !address || !address.governorate || !address.city || !address.street) {
    const error = new Error("Missing required fields (serviceId, scheduledAt, complete address).");
    error.statusCode = 400;
    throw error;
  }

  const bookingDate = new Date(scheduledAt);
  const now = new Date();
  const minLeadTime = new Date(now.getTime() + 2 * 60 * 60 * 1000);

  if (isNaN(bookingDate.getTime()) || bookingDate < minLeadTime) {
    const error = new Error("scheduledAt must be at least 2 hours from now.");
    error.statusCode = 400;
    error.code = "TOO_SOON";
    throw error;
  }

  const patientProfile = await PatientProfile.findOne({ userId: patientUserId });
  if (!patientProfile || !patientProfile.fullName) {
    const error = new Error("Patient profile incomplete.");
    error.statusCode = 400;
    error.code = "PROFILE_INCOMPLETE";
    throw error;
  }

  const service = await Service.findById(serviceId).populate("providerId");
  if (!service || service.publicationStatus !== "published" || ["rejected", "suspended"].includes(service.moderationStatus)) {
    const error = new Error("Service is currently unavailable for booking.");
    error.statusCode = 400;
    throw error;
  }

  const provider = service.providerId;
  if (!provider || !provider.isApproved) {
    const error = new Error("Provider is not currently authorized to accept bookings.");
    error.statusCode = 400;
    throw error;
  }

  if (provider.userId.toString() === patientUserId.toString()) {
    const error = new Error("You cannot book your own service.");
    error.statusCode = 400;
    throw error;
  }

  // Check provider availability
  if (!isInsideProviderAvailability(provider.availability, bookingDate)) {
    const error = new Error("The requested time falls outside of the provider's active availability.");
    error.statusCode = 400;
    throw error;
  }

  // Check provider calendar overlap
  const duration = service.durationMinutes || 60;
  const hasOverlap = await checkProviderOverlap(provider._id, bookingDate, duration);
  if (hasOverlap) {
    const error = new Error("The provider already has an overlapping active booking at this time slot.");
    error.statusCode = 409;
    error.code = "SLOT_TAKEN";
    throw error;
  }

  const booking = await Booking.create({
    patientId: patientProfile._id,
    patientUserId,
    providerId: provider._id,
    providerUserId: provider.userId,
    serviceId: service._id,
    catalogId: service.catalogId || null,
    scheduledAt: bookingDate,
    durationMinutes: duration,
    address,
    patientNotes: patientNotes || null,
    priceSnapshot: service.price,
    currencySnapshot: service.currency || "EGP",
    // Shared-contract mirrors read by the Admin API (SCHEMA.md 4.14).
    price: service.price,
    source: "service",
    deliveryMode: "home_visit",
    paymentMethod: "cash",
    status: "pending_provider",
    bookingType: "direct"
  });

  // Notify provider
  await sendNotification({
    userId: provider.userId,
    role: "provider",
    type: "new_booking_request",
    title: "طلب حجز جديد",
    titleEn: "New Booking Request",
    body: "وصلك طلب حجز جديد. راجع التفاصيل.",
    bodyEn: `You received a new booking request for ${service.title} on ${bookingDate.toLocaleDateString()}.`,
    referenceType: "booking",
    referenceId: booking._id
  });

  return booking;
};

/**
 * List patient's bookings
 */
const getPatientBookings = async (patientUserId, queryParams = {}) => {
  const { status, scope } = queryParams;
  const { page, limit, skip } = pageOf(queryParams);
  const filter = { patientUserId };
  if (scope === "active") filter.status = { $in: ["pending_payment", "pending_provider", "confirmed", "upcoming", "provider_on_the_way", "arrived", "in_progress"] };
  else if (scope === "history") filter.status = { $in: ["completed", "provider_rejected", "cancelled"] };
  if (status && typeof status === "string") filter.status = status;

  const bookings = await Booking.find(filter)
    .populate({
      path: "providerId",
      select: "fullName photoUrl yearsOfExperience ratingAvg"
    })
    .populate({
      path: "serviceId",
      select: "title description price durationMinutes"
    })
    .populate({ path: "catalogId", select: "nameAr nameEn" })
    .sort({ scheduledAt: -1 })
    .skip(skip)
    .limit(parseInt(limit, 10));

  const total = await Booking.countDocuments(filter);

  return {
    bookings,
    pagination: {
      total,
      page: parseInt(page, 10),
      limit: parseInt(limit, 10),
      pages: Math.ceil(total / parseInt(limit, 10))
    }
  };
};

/**
 * List provider's bookings
 */
const getProviderBookings = async (providerUserId, queryParams = {}) => {
  const { status } = queryParams;
  const { page, limit, skip } = pageOf(queryParams);
  const filter = { providerUserId };
  const dateFilter = scheduleFilter(queryParams);
  if (dateFilter) filter.scheduledAt = dateFilter;
  if (status && typeof status === "string") filter.status = status;

  const bookings = await Booking.find(filter)
    .populate({
      path: "patientId",
      select: "fullName gender dateOfBirth photoUrl"
    })
    .populate({
      path: "serviceId",
      select: "title description price durationMinutes"
    })
    .populate({ path: "catalogId", select: "nameAr nameEn" })
    .sort({ scheduledAt: -1, _id: -1 })
    .skip(skip)
    .limit(parseInt(limit, 10));

  const total = await Booking.countDocuments(filter);

  return {
    bookings,
    pagination: {
      total,
      page: parseInt(page, 10),
      limit: parseInt(limit, 10),
      pages: Math.ceil(total / parseInt(limit, 10))
    }
  };
};

/**
 * Get booking details with ownership check
 */
const getBookingDetails = async (userId, bookingId) => {
  if (!/^[a-f0-9]{24}$/i.test(String(bookingId))) {
    const error = new Error("Booking not found."); error.statusCode = 404; throw error;
  }
  const booking = await Booking.findById(bookingId)
    .populate({
      path: "patientId",
      // photoUrl is the signed-in photo route (GET /api/profiles/patient-photo/:id), never a storage link
      select: "fullName gender dateOfBirth photoUrl"
    })
    .populate({
      path: "providerId",
      select: "fullName photoUrl yearsOfExperience ratingAvg"
    })
    .populate("serviceId")
    .populate({ path: "catalogId", select: "nameAr nameEn" })
    .populate("ratingId", "stars comment createdAt visibility")
    .populate("timeProposalId");

  if (!booking) {
    const error = new Error("Booking not found.");
    error.statusCode = 404;
    throw error;
  }

  if (
    booking.patientUserId.toString() !== userId.toString() &&
    booking.providerUserId.toString() !== userId.toString()
  ) {
    const error = new Error("Access denied: You do not own this booking.");
    error.statusCode = 403;
    throw error;
  }

  if (String(booking.providerUserId)===String(userId) && booking.ratingId && ![undefined,'published'].includes(booking.ratingId.visibility)) booking.ratingId=undefined;
  return booking;
};

/**
 * Cancel a booking (Patient or Provider)
 */
const cancelBooking = async (userId, bookingId, reason, actorRole) => {
  if (typeof reason !== "string" || !reason.trim() || reason.length > 1000) {
    const error = new Error("Cancellation reason is required (maximum 1000 characters).");
    error.statusCode = 400;
    throw error;
  }

  const booking = await Booking.findById(bookingId);
  if (!booking) {
    const error = new Error("Booking not found.");
    error.statusCode = 404;
    throw error;
  }

  const isPatient = actorRole === "patient" && booking.patientUserId.toString() === userId.toString();
  const isProvider = actorRole === "provider" && booking.providerUserId.toString() === userId.toString();
  if (!isPatient && !isProvider) {
    const error = new Error("Access denied: You do not own this booking.");
    error.statusCode = 403;
    throw error;
  }

  if(booking.status==='cancelled' && booking.cancelledBy===actorRole) return booking;
  const ALLOWED_CANCEL_STATUSES = ["pending_payment", "pending_provider", "confirmed", "upcoming", "provider_on_the_way", "arrived"];
  if (!ALLOWED_CANCEL_STATUSES.includes(booking.status)) {
    const error = new Error(`Cannot cancel a booking in '${booking.status}' status.`);
    error.statusCode = 400;
    throw error;
  }

  const cancelledAt = new Date();
  const session = await mongoose.startSession();
  try { await session.withTransaction(async()=>{
    const fresh=await Booking.findOne({_id:booking._id,status:booking.status}).session(session);
    if(!fresh) throw Object.assign(new Error("Booking changed. Refresh and try again."),{statusCode:409,code:"STATUS_CHANGED"});
    const refund=fresh.paymentMethod==='visa_simulation' && fresh.status!=='pending_payment';
    if(refund) await require('./paymentSimulation.service').move(fresh,'refund',session,reason.trim());
    const cancelUpdate=await Booking.updateOne({_id:booking._id,status:booking.status},{$set:{status:'cancelled',cancelledBy:isPatient?'patient':'provider',cancellationReason:reason.trim(),cancelledAt,...(refund?{paymentStatus:'refunded_simulation'}:{})},$push:{statusHistory:{from:booking.status,to:'cancelled',actor:isPatient?'patient':'provider',actorId:userId,timestamp:cancelledAt}}},{session,runValidators:true});
    if(!cancelUpdate.modifiedCount)throw Object.assign(new Error('Booking changed.'),{statusCode:409,code:'STATUS_CHANGED'});
    if(fresh.paymentMethod==='visa_simulation' && fresh.requestId)await PatientRequest.updateOne({_id:fresh.requestId,assignedBookingId:fresh._id,status:'assigned'},{$set:{status:'cancelled',cancellationReason:reason.trim()}},{session});
    if (fresh.paymentMethod !== 'visa_simulation' && fresh.bookingType === 'from_offer' && fresh.requestId &&
        new Date(fresh.scheduledAt).getTime() - cancelledAt.getTime() >= 2 * 60 * 60 * 1000) {
      const reopened = await PatientRequest.updateOne(
        { _id: fresh.requestId, assignedBookingId: fresh._id, status: 'assigned' },
        { $set: { status: 'open', assignedOfferId: null, assignedBookingId: null } }, { session });
      if (!reopened.matchedCount) throw Object.assign(new Error('Request assignment changed.'), { statusCode: 409, code: 'REQUEST_CHANGED' });
    }
  }); } finally { await session.endSession(); }
  booking.status = "cancelled";
  booking.cancelledBy = isPatient ? "patient" : "provider";
  booking.cancellationReason = reason.trim();
  booking.cancelledAt = cancelledAt;

  // Notify counterparty
  const recipientUserId = isPatient ? booking.providerUserId : booking.patientUserId;
  await sendNotification({
    userId: recipientUserId,
    role: isPatient ? "provider" : "patient",
    type: "booking_cancelled",
    title: "تم إلغاء الحجز",
    titleEn: "Booking cancelled",
    body: "تم إلغاء الحجز. راجع تفاصيل الحجز لمعرفة السبب.",
    bodyEn: "The booking was cancelled. Open booking details for the reason.",
    referenceType: "booking",
    referenceId: booking._id
  });

  return Booking.findById(bookingId);
};

/**
 * Provider: Accept Booking
 */
const acceptBooking = async (providerUserId, bookingId) => {
  const booking = await Booking.findOne({ _id: bookingId, providerUserId });
  if (!booking) {
    const error = new Error("Booking not found or not assigned to you.");
    error.statusCode = 404;
    throw error;
  }

  if (booking.status !== "pending_provider" || booking.paymentMethod === "visa_simulation") {
    const error = new Error(`Cannot accept a booking with status '${booking.status}'.`);
    error.statusCode = 400;
    throw error;
  }

  // Re-check overlap with confirmed, upcoming, in_progress bookings
  const hasOverlap = await checkProviderOverlap(
    booking.providerId,
    booking.scheduledAt,
    booking.durationMinutes,
    booking._id
  );
  if (hasOverlap) {
    const error = new Error("Slot collision: You have an overlapping active booking at this time.");
    error.statusCode = 409;
    error.code = "SLOT_TAKEN";
    throw error;
  }

  // Balance & Commission check
  const { balanceDoc } = await getOrCreateProviderBalance(providerUserId);
  const commissionRate = balanceDoc.commissionRate ?? 0.15;
  const estimatedCommission = Math.round(booking.priceSnapshot * commissionRate * 100) / 100;

  if (balanceDoc.balance < estimatedCommission) {
    const error = new Error(
      `Insufficient balance (${balanceDoc.balance} EGP). At least ${estimatedCommission} EGP required for commission.`
    );
    error.statusCode = 400;
    error.code = "INSUFFICIENT_BALANCE";
    throw error;
  }

  booking.status = "confirmed";
  booking.commissionRateSnapshot = commissionRate;
  booking.commissionAmountSnapshot = estimatedCommission;
  await booking.save();

  // Chat is available after confirmation; lazy booking lookup repairs a missed post-commit creation.
  try { await require("./chat.service").ensureConversation(booking); }
  catch (error) { console.error("Failed to ensure booking conversation", error.code || error.name); }

  // Notify patient
  await sendNotification({
    userId: booking.patientUserId,
    role: "patient",
    type: "booking_accepted",
    title: "تم تأكيد الحجز",
    titleEn: "Booking confirmed",
    body: "تم تأكيد حجزك.",
    bodyEn: `Your booking for ${new Date(booking.scheduledAt).toLocaleDateString()} has been confirmed!`,
    referenceType: "booking",
    referenceId: booking._id
  });

  return booking;
};

/**
 * Provider: Reject Booking
 */
const rejectBooking = async (providerUserId, bookingId, reason) => {
  const booking = await Booking.findOne({ _id: bookingId, providerUserId });
  if (!booking) {
    const error = new Error("Booking not found or not assigned to you.");
    error.statusCode = 404;
    throw error;
  }

  if (booking.status !== "pending_provider") {
    const error = new Error(`Cannot reject a booking with status '${booking.status}'.`);
    error.statusCode = 400;
    throw error;
  }

  booking.status = "provider_rejected";
  booking.rejectionReason = reason ? reason.trim() : "Declined by provider";
  await booking.save();

  await sendNotification({
    userId: booking.patientUserId,
    role: "patient",
    type: "booking_rejected",
    title: "تم رفض الحجز",
    titleEn: "Booking declined",
    body: "تم رفض طلب الحجز. راجع تفاصيل الحجز.",
    bodyEn: `Your booking request was declined: ${booking.rejectionReason}`,
    referenceType: "booking",
    referenceId: booking._id
  });

  return booking;
};

/**
 * State machine for booking status transitions
 * Defines legal transitions and their requirements
 */
const STATUS_TRANSITIONS = {
  pending_provider: ["confirmed", "provider_rejected", "cancelled"],
  confirmed: ["provider_on_the_way", "in_progress", "cancelled"],
  provider_on_the_way: ["arrived", "in_progress", "cancelled"],
  arrived: ["in_progress", "cancelled"],
  in_progress: ["completed"],
  upcoming: ["provider_on_the_way", "in_progress", "cancelled"],
  // Terminal states: completed, cancelled, provider_rejected
};

/**
 * Check if a status transition is legal
 */
const isLegalTransition = (fromStatus, toStatus) => {
  const allowedTransitions = STATUS_TRANSITIONS[fromStatus];
  return allowedTransitions && allowedTransitions.includes(toStatus);
};

/**
 * Add status transition to history
 */
const addStatusHistory = (booking, fromStatus, toStatus, actor, userId) => {
  if (!booking.statusHistory) {
    booking.statusHistory = [];
  }
  
  booking.statusHistory.push({
    from: fromStatus,
    to: toStatus,
    actor: actor, // 'patient', 'provider', 'system'
    actorId: userId || null,
    timestamp: new Date()
  });
};

/**
 * Advance booking status (with state machine validation and history tracking)
 * This is the SINGLE FUNCTION for all status changes (except creation)
 */
const advanceBookingStatus = async (bookingId, newStatus, userId, role) => {
  if (!isObjectId(bookingId)) throw Object.assign(new Error("Booking not found."), { statusCode: 404 });
  if (newStatus === "in_progress" || newStatus === "completed") {
    throw Object.assign(new Error("Visit transitions require the dedicated verification or completion action."), {
      statusCode: 409,
      code: newStatus === "in_progress" ? "VISIT_VERIFICATION_REQUIRED" : "VISIT_COMPLETION_REQUIRED"
    });
  }
  const booking = await Booking.findById(bookingId);
  
  if (!booking) {
    const error = new Error("Booking not found.");
    error.statusCode = 404;
    throw error;
  }

  const currentStatus = booking.status;

  const isProvider = role === "provider" && String(booking.providerUserId) === String(userId);
  const isPatient = role === "patient" && String(booking.patientUserId) === String(userId);
  if (!isProvider && !isPatient) throw Object.assign(new Error("You are not authorized to modify this booking."), { statusCode: 403 });

  if (booking.paymentMethod === "visa_simulation" && booking.paymentStatus !== "paid_simulation") throw Object.assign(new Error("Simulated payment is required."), {statusCode:409,code:"PAYMENT_REQUIRED"});
  if (newStatus === "cancelled" || newStatus === "confirmed" || !isLegalTransition(currentStatus, newStatus)) {
    const error = new Error(`Invalid status transition from '${currentStatus}' to '${newStatus}'. Allowed transitions: ${STATUS_TRANSITIONS[currentStatus]?.join(", ") || "none"}`);
    error.statusCode = 400;
    error.code = "INVALID_STATUS_TRANSITION";
    throw error;
  }
  if (["provider_on_the_way", "arrived", "in_progress", "completed"].includes(newStatus) && !isProvider) {
    throw Object.assign(new Error("Only the assigned provider can advance the visit status."), { statusCode: 403 });
  }

  const timestamp = new Date();
  const fields = { status: newStatus };
  let updatedBooking;
  const transition = async () => {
    const result = await Booking.updateOne(
      { _id: bookingId, status: currentStatus },
      { $set: fields, $push: { statusHistory: { from: currentStatus, to: newStatus, actor: role, actorId: userId, timestamp } } },
      { runValidators: true }
    );
    if (!result.modifiedCount) throw Object.assign(new Error(`Booking status changed from '${currentStatus}'. Please refresh and try again.`), { statusCode: 409, code: "STATUS_CHANGED" });
    updatedBooking = await Booking.findById(bookingId);
  };
  await transition();

  const progressLabels = {
    provider_on_the_way: ["مقدم الخدمة في الطريق", "Provider is on the way"],
    arrived: ["وصل مقدم الخدمة", "Provider has arrived"],
    in_progress: ["بدأت الزيارة", "Visit started"]
  };
  if (progressLabels[newStatus]) {
    const [title, titleEn] = progressLabels[newStatus];
    await sendNotification({ userId: updatedBooking.patientUserId, role: "patient", type: "booking_status_changed", title, titleEn, body: title, bodyEn: titleEn, referenceType: "booking", referenceId: updatedBooking._id });
  }

  // Emit status-specific domain events
  const eventMap = {
    confirmed: domainEvents.EVENT_TYPES.BOOKING_CONFIRMED,
    provider_on_the_way: domainEvents.EVENT_TYPES.BOOKING_ON_THE_WAY,
    arrived: domainEvents.EVENT_TYPES.BOOKING_ARRIVED,
    in_progress: domainEvents.EVENT_TYPES.BOOKING_STARTED,
    cancelled: domainEvents.EVENT_TYPES.BOOKING_CANCELLED
  };

  if (eventMap[newStatus]) {
    domainEvents.emit(eventMap[newStatus], {
      bookingId: updatedBooking._id,
      providerId: updatedBooking.providerId,
      patientId: updatedBooking.patientId,
      status: newStatus,
      fromStatus: currentStatus,
      timestamp: new Date()
    });
  }

  return updatedBooking;
};

/**
 * Provider: Start Booking (DEPRECATED - use advanceBookingStatus)
 * Kept for backward compatibility
 */
const startBooking = async (providerUserId, bookingId) => {
  return advanceBookingStatus(bookingId, "in_progress", providerUserId, "provider");
};

/**
 * Provider: Complete Booking (DEPRECATED - use advanceBookingStatus)
 * Kept for backward compatibility
 */
const completeBooking = async (providerUserId, bookingId) => {
  return completeVisit(providerUserId, bookingId);
};

const bookingTransaction = async (work) => {
  const session = await mongoose.startSession();
  try {
    let result;
    await session.withTransaction(() => work(session).then((value) => { result = value; }));
    return result;
  } finally {
    await session.endSession();
  }
};

const paymentIsSatisfied = (booking) => booking.paymentMethod !== "visa_simulation" || booking.paymentStatus === "paid_simulation";

const requirePayment = (booking) => {
  if (!paymentIsSatisfied(booking)) {
    throw Object.assign(new Error("Simulated payment is required."), { statusCode: 409, code: "PAYMENT_REQUIRED" });
  }
};

const visitError = (statusCode, code, message) => Object.assign(new Error(message), { statusCode, code });

const completionSummary = (booking) => ({
  id: String(booking._id),
  bookingId: String(booking._id),
  status: booking.status,
  visitStartedAt: booking.visitStartedAt || null,
  visitEndedAt: booking.visitEndedAt || null,
  actualVisitDurationSeconds: booking.actualVisitDurationSeconds ?? null,
  visitDurationReviewRequired: booking.visitDurationReviewRequired === true,
  visitDurationReviewReason: booking.visitDurationReviewReason || null,
  visitReviewFlags: Array.isArray(booking.visitReviewFlags) ? [...booking.visitReviewFlags] : [],
  completionMethod: booking.completionMethod || null,
  visitDispute: booking.visitDispute || null,
  completionRequest: booking.completionRequest || null
});

// A visit that still holds a lock: running, and not a legacy visit whose end was already recorded.
const isRunningVisit = (booking) => Boolean(booking) && booking.status === "in_progress" && !booking.visitEndedAt;

const activeVisitError = (scope, activeBookingId) => Object.assign(
  visitError(409, "ACTIVE_VISIT_EXISTS", scope === "provider"
    ? "You already have a visit in progress. End it before starting another one."
    : "The patient already has another visit in progress."),
  // only the provider's own running visit is named, never another provider's booking
  { publicDetails: scope === "provider" && activeBookingId ? { scope, activeBookingId: String(activeBookingId) } : { scope } }
);

const acquireActiveVisitLock = async (Model, id, bookingId, session, scope) => {
  const result = await Model.updateOne(
    {
      _id: id,
      $or: [
        { activeVisitBookingId: null },
        { activeVisitBookingId: bookingId }
      ]
    },
    { $set: { activeVisitBookingId: bookingId } },
    { session }
  );
  if (result.matchedCount) return;
  // Self-heal: a lock left by a visit that is no longer running (ended, cancelled, or a legacy
  // visit whose end was recorded) must never block the next visit.
  const profile = await Model.findById(id).select("+activeVisitBookingId").session(session).lean();
  const heldBy = profile?.activeVisitBookingId;
  if (!heldBy) throw activeVisitError(scope);
  const holder = await Booking.findById(heldBy).select("status visitEndedAt").session(session).lean();
  if (isRunningVisit(holder)) throw activeVisitError(scope, heldBy);
  const healed = await Model.updateOne(
    { _id: id, activeVisitBookingId: heldBy },
    { $set: { activeVisitBookingId: bookingId } },
    { session }
  );
  if (!healed.matchedCount) throw activeVisitError(scope);
};

const releaseActiveVisitLocks = async (booking, session) => {
  await Promise.all([
    ProviderProfile.updateOne(
      { _id: booking.providerId, activeVisitBookingId: booking._id },
      { $set: { activeVisitBookingId: null } },
      { session }
    ),
    PatientProfile.updateOne(
      { _id: booking.patientId, activeVisitBookingId: booking._id },
      { $set: { activeVisitBookingId: null } },
      { session }
    )
  ]);
};

const activeVisitConflict = async (booking, session) => Booking.findOne({
  _id: { $ne: booking._id },
  status: "in_progress",
  visitEndedAt: null,
  $or: [
    { providerUserId: booking.providerUserId },
    { patientUserId: booking.patientUserId }
  ]
}).select("_id providerUserId").session(session).lean();

const verifyChallenge = (booking, action, credential, now) => {
  if (!credential) return;
  const challenge = booking.visitStartChallenge;
  if (!challenge || challenge.challengeId !== credential.challengeId) {
    throw visitError(409, "VISIT_CHALLENGE_CHANGED", "The verification code was replaced. Ask the patient to generate a new one.");
  }
  if (new Date(challenge.expiresAt).getTime() <= now.getTime()) {
    throw visitError(410, "VISIT_CHALLENGE_EXPIRED", "The verification code has expired. Ask the patient to generate a new one.");
  }
  if (!["tokenHash", "codeHash"].includes(credential.field) || challenge[credential.field] !== credential.hash) {
    throw visitError(400, "VISIT_CREDENTIAL_INVALID", "The verification code is not valid.");
  }
};

const transitionVerifiedVisit = async ({
  bookingId,
  providerUserId,
  action,
  method,
  credential,
  adminId,
  reason
}) => {
  if (!isObjectId(bookingId) || !["qr", "manual", "admin_review"].includes(method)) {
    throw visitError(400, "VALIDATION_ERROR", "Invalid visit verification request.");
  }
  if (method === "admin_review" && (!adminId || typeof reason !== "string" || reason.trim().length < 10 || reason.trim().length > 1000)) {
    throw visitError(400, "VALIDATION_ERROR", "An administrator and a reason of 10 to 1000 characters are required.");
  }
  if (method !== "admin_review" && (!providerUserId || !credential)) {
    throw visitError(400, "VALIDATION_ERROR", "Provider verification credentials are required.");
  }
  const now = new Date();
  const result = await bookingTransaction(async (session) => {
    let query = Booking.findById(bookingId).select("+visitStartChallenge").session(session);
    const booking = await query;
    if (!booking) throw visitError(404, "NOT_FOUND", "Booking not found.");
    if (method === "admin_review") {
      verifyChallenge(booking, "start", null, now);
    } else if (String(booking.providerUserId) !== String(providerUserId)) {
      throw visitError(403, "FORBIDDEN", "Only the assigned provider can verify this visit.");
    }

    if (action !== "start" || !VISIT_START_STATUSES.includes(booking.status)) {
      throw visitError(409, "VISIT_START_NOT_ALLOWED", "This booking is not ready to start a visit.");
    }
    requirePayment(booking);
    if (method !== "admin_review") verifyChallenge(booking, action, credential, now);

    const conflict = await activeVisitConflict(booking, session);
    if (conflict) {
      const ownVisit = String(conflict.providerUserId) === String(booking.providerUserId);
      throw activeVisitError(ownVisit ? "provider" : "patient", ownVisit ? conflict._id : null);
    }
    await acquireActiveVisitLock(ProviderProfile, booking.providerId, booking._id, session, "provider");
    await acquireActiveVisitLock(PatientProfile, booking.patientId, booking._id, session, "patient");

    const currentStatus = booking.status;
    const historyEntry = {
      action: "start",
      method,
      verifiedAt: now,
      actorRole: method === "admin_review" ? "admin" : "provider",
      actorUserId: method === "admin_review" ? adminId : providerUserId,
      ...(method === "admin_review" ? { reason: reason.trim() } : {})
    };
    const filter = { _id: booking._id, status: currentStatus };
    const update = {
      $set: {
        status: "in_progress",
        visitStartedAt: now,
        visitEndedAt: null,
        actualVisitDurationSeconds: null,
        visitDurationReviewRequired: false,
        visitDurationReviewReason: null,
        visitOverrunNotifiedAt: null
      },
      $unset: { visitStartChallenge: 1, visitReviewFlags: 1 },
      $push: {
        statusHistory: {
          from: currentStatus,
          to: "in_progress",
          actor: method === "admin_review" ? "system" : "provider",
          actorId: method === "admin_review" ? null : providerUserId,
          timestamp: now
        },
        visitVerificationHistory: historyEntry
      }
    };
    if (method !== "admin_review") {
      filter["visitStartChallenge.challengeId"] = credential.challengeId;
      filter["visitStartChallenge.expiresAt"] = { $gt: now };
      filter[`visitStartChallenge.${credential.field}`] = credential.hash;
    }
    const changed = await Booking.findOneAndUpdate(filter, update, { returnDocument: "after", runValidators: true, session });
    if (!changed) throw visitError(409, "VISIT_CHALLENGE_CHANGED", "The booking changed. Refresh and try again.");
    return {
      summary: completionSummary(changed),
      patientUserId: changed.patientUserId,
      providerUserId: changed.providerUserId
    };
  });

  notifyLater({
    userId: result.patientUserId,
    role: "patient",
    type: "booking_status_changed",
    title: method === "admin_review" ? "بدأت الزيارة بعد مراجعة الإدارة" : "بدأت الزيارة",
    titleEn: method === "admin_review" ? "Visit started after admin review" : "Visit started",
    body: method === "admin_review" ? "تم بدء الزيارة بعد مراجعة إدارية موثقة." : "بدأت الزيارة بعد تأكيد المريض.",
    bodyEn: method === "admin_review" ? "The visit was started after documented administrative review." : "The visit started after patient verification.",
    referenceType: "booking",
    referenceId: bookingId,
    eventKey: `visit_started:${bookingId}`
  });
  return result.summary;
};

const getProviderStartChallenge = async (providerUserId, bookingId) => {
  if (!isObjectId(bookingId)) throw visitError(404, "NOT_FOUND", "Booking not found.");
  const booking = await Booking.findById(bookingId).select("+visitStartChallenge");
  if (!booking) throw visitError(404, "NOT_FOUND", "Booking not found.");
  if (String(booking.providerUserId) !== String(providerUserId)) throw visitError(403, "FORBIDDEN", "Only the assigned provider can verify this visit.");
  // a second scan of the same code (double tap, slow network) is not an error for the provider
  if (booking.status === "in_progress" && booking.visitStartedAt) throw visitError(409, "VISIT_ALREADY_STARTED", "This visit has already started.");
  if (!VISIT_START_STATUSES.includes(booking.status)) throw visitError(409, "VISIT_START_NOT_ALLOWED", "This booking is not ready to start a visit.");
  requirePayment(booking);
  return booking.visitStartChallenge || null;
};

/** Count a wrong code against the current challenge; drop the challenge when the limit is reached. */
const recordFailedStartAttempt = async (bookingId, challengeId, maxAttempts) => {
  const updated = await Booking.findOneAndUpdate(
    { _id: bookingId, "visitStartChallenge.challengeId": challengeId },
    { $inc: { "visitStartChallenge.failedAttempts": 1 } },
    { returnDocument: "after" }
  ).select("+visitStartChallenge").lean();
  const attempts = Number(updated?.visitStartChallenge?.failedAttempts ?? maxAttempts);
  if (attempts < maxAttempts) return { exhausted: false, remainingAttempts: maxAttempts - attempts };
  await Booking.updateOne(
    { _id: bookingId, "visitStartChallenge.challengeId": challengeId },
    { $unset: { visitStartChallenge: 1 } }
  );
  return { exhausted: true, remainingAttempts: 0 };
};

const issueStartChallenge = async (patientUserId, bookingId, challenge) => {
  if (!isObjectId(bookingId)) throw visitError(404, "NOT_FOUND", "Booking not found.");
  const booking = await Booking.findOne({ _id: bookingId, patientUserId }).select("+visitStartChallenge");
  if (!booking) throw visitError(404, "NOT_FOUND", "Booking not found.");
  if (!VISIT_START_STATUSES.includes(booking.status)) throw visitError(409, "VISIT_START_NOT_ALLOWED", "This booking is not ready to start a visit.");
  requirePayment(booking);
  const currentChallengeId = booking.visitStartChallenge?.challengeId ?? null;
  const updated = await Booking.findOneAndUpdate(
    {
      _id: booking._id,
      patientUserId,
      status: { $in: VISIT_START_STATUSES },
      "visitStartChallenge.challengeId": currentChallengeId
    },
    { $set: { visitStartChallenge: challenge } },
    { returnDocument: "after", runValidators: true }
  );
  if (!updated) throw visitError(409, "VISIT_CHALLENGE_CHANGED", "The booking changed. Please try again.");
  return { expiresAt: challenge.expiresAt };
};

// Notifications never hold up the response; sendNotification already logs its own failures.
const notifyLater = (data) => {
  const failed = (error) => console.error("Visit notification failed:", error?.code || error?.name || "Error");
  try {
    Promise.resolve(sendNotification(data)).catch(failed);
  } catch (error) {
    failed(error);
  }
};

const sendCompletionNotification = (booking, { type, title, titleEn, body, bodyEn, eventKey, userId, role }) => {
  const bookingId = booking._id || booking.bookingId;
  notifyLater({
    userId,
    role,
    type,
    title,
    titleEn,
    body,
    bodyEn,
    referenceType: "booking",
    referenceId: bookingId,
    eventKey
  });
};

const FINISH_MODES = {
  provider: { method: "provider_end_visit", action: "visit_completed", actor: "provider" },
  auto_close: { method: "system_auto_close", action: "visit_auto_closed", actor: "system" },
  legacy: { method: "system_legacy_finalize", action: "visit_completed", actor: "system" }
};
const LEGACY_REQUEST_NOTE = "Closed by the provider end-visit workflow.";

/**
 * One way to finish a running visit, for the provider's End Visit, the watchdog's auto-close and the
 * finalization of visits left by the old two-step completion. Atomic: status, times, review flags,
 * settlement and the active-visit locks change together or not at all.
 *
 * A legacy visit already has its end recorded (status in_progress + visitEndedAt); that recorded end
 * is kept, so the duration is the real visit and not the time it waited for the patient.
 */
const finishVisit = async ({ bookingId, mode, providerUserId = null }) => {
  if (!isObjectId(bookingId)) throw visitError(404, "NOT_FOUND", "Booking not found.");
  const config = FINISH_MODES[mode];
  const now = new Date();
  const outcome = await bookingTransaction(async (session) => {
    const booking = await Booking.findById(bookingId).session(session);
    if (!booking) throw visitError(404, "NOT_FOUND", "Booking not found.");
    if (mode === "provider" && String(booking.providerUserId) !== String(providerUserId)) {
      throw visitError(403, "FORBIDDEN", "Only the assigned provider can complete this visit.");
    }
    // Idempotent: a repeated End Visit (double tap, retry after a lost response) returns the result.
    if (mode === "provider" && booking.status === "completed" && booking.visitStartedAt) {
      return { booking, alreadyCompleted: true };
    }
    if (booking.status !== "in_progress") throw visitError(409, "COMPLETION_NOT_ALLOWED", "Only an active visit can be completed.");
    requirePayment(booking);
    const verifiedStart = booking.visitVerificationHistory?.some((entry) => entry.action === "start");
    if (!verifiedStart || !booking.visitStartedAt) throw visitError(409, "VISIT_START_VERIFICATION_REQUIRED", "A verified visit start is required before completing the visit.");
    if (mode === "auto_close" && booking.visitEndedAt) throw visitError(409, "COMPLETION_NOT_ALLOWED", "This visit already has an end time.");

    const recordedEnd = booking.visitEndedAt ? new Date(booking.visitEndedAt) : null;
    const visitEndedAt = recordedEnd || now;
    const durationSeconds = Math.max(0, Math.floor((visitEndedAt.getTime() - new Date(booking.visitStartedAt).getTime()) / 1000));
    const flags = visitReviewFlags({
      durationSeconds,
      expectedMinutes: booking.durationMinutes,
      startedAt: booking.visitStartedAt,
      scheduledAt: booking.scheduledAt,
      autoClosed: mode === "auto_close"
    });
    const $set = {
      status: "completed",
      completedAt: now,
      visitEndedAt,
      actualVisitDurationSeconds: durationSeconds,
      visitDurationReviewRequired: flags.length > 0,
      visitDurationReviewReason: durationReason(flags),
      visitReviewFlags: flags,
      completionMethod: config.method,
      paymentStatus: booking.paymentMethod === "visa_simulation" ? "paid_simulation" : "paid_cash"
    };
    // Visits left by the old patient-confirmation step: close that request, and keep a patient's
    // objection as an open problem report so it reaches the admin review list.
    const legacyRequest = booking.completionRequest;
    if (legacyRequest && ["pending", "disputed"].includes(legacyRequest.status)) {
      $set["completionRequest.status"] = "resolved";
      $set["completionRequest.resolvedAt"] = now;
      $set["completionRequest.resolution"] = "approved";
      $set["completionRequest.resolutionReason"] = LEGACY_REQUEST_NOTE;
      if (legacyRequest.status === "disputed" && booking.visitDispute?.status !== "open") {
        $set.visitDispute = {
          status: "open",
          reason: String(legacyRequest.disputeReason || "The patient disputed the visit completion.").trim().slice(0, 1000),
          reportedAt: legacyRequest.disputedAt || now,
          reportedBy: legacyRequest.disputedBy || booking.patientUserId
        };
      }
    }
    const actorId = config.actor === "provider" ? providerUserId : null;
    const changed = await Booking.findOneAndUpdate(
      { _id: booking._id, status: "in_progress", visitEndedAt: booking.visitEndedAt ?? null },
      {
        $set,
        $push: {
          statusHistory: {
            from: "in_progress",
            to: "completed",
            actor: config.actor,
            actorId,
            timestamp: now
          },
          visitVerificationHistory: {
            action: config.action,
            method: config.method,
            verifiedAt: now,
            actorRole: config.actor,
            actorUserId: actorId
          }
        }
      },
      { returnDocument: "after", session, runValidators: true }
    );
    if (!changed) throw visitError(409, "COMPLETION_NOT_ALLOWED", "The booking changed. Refresh and try again.");
    const commissionAmount = await settleCompletedBooking(changed, session);
    await releaseActiveVisitLocks(changed, session);
    return { booking: changed, commissionAmount, alreadyCompleted: false };
  });

  const completed = outcome.booking;
  if (!outcome.alreadyCompleted) {
    const automatic = mode === "auto_close";
    sendCompletionNotification(completed, {
      userId: completed.patientUserId,
      role: "patient",
      type: "booking_completed",
      title: "اكتملت الزيارة",
      titleEn: "Visit completed",
      body: automatic
        ? "تم إنهاء الزيارة تلقائيًا لأنها ظلت مفتوحة لفترة طويلة. يمكنك تقييم الخدمة أو الإبلاغ عن مشكلة."
        : "أنهى مقدم الخدمة الزيارة. يمكنك تقييم الخدمة أو الإبلاغ عن مشكلة.",
      bodyEn: automatic
        ? "The visit was closed automatically after staying open for a long time. You can rate the service or report a problem."
        : "Your provider completed the visit. You can rate the service or report a problem.",
      eventKey: `booking_completed:${completed._id}:${completed.completedAt.getTime()}`
    });
    if (automatic) {
      sendCompletionNotification(completed, {
        userId: completed.providerUserId,
        role: "provider",
        type: "booking_completed",
        title: "تم إنهاء الزيارة تلقائيًا",
        titleEn: "Visit closed automatically",
        body: "ظلت الزيارة مفتوحة لفترة طويلة فتم إنهاؤها وتسجيلها لمراجعة الإدارة.",
        bodyEn: "The visit stayed open for a long time, so it was closed and flagged for admin review.",
        eventKey: `visit_auto_closed:${completed._id}`
      });
    }
    domainEvents.emit(domainEvents.EVENT_TYPES.BOOKING_COMPLETED, {
      bookingId: completed._id,
      providerId: completed.providerId,
      patientId: completed.patientId,
      price: completed.priceSnapshot,
      commissionAmount: outcome.commissionAmount,
      completedAt: completed.completedAt,
      status: "completed",
      completionMethod: completed.completionMethod
    });
  }
  return { ...completionSummary(completed), alreadyCompleted: outcome.alreadyCompleted };
};

const completeVisit = (providerUserId, bookingId) => finishVisit({ bookingId, mode: "provider", providerUserId });
const autoCloseVisit = (bookingId) => finishVisit({ bookingId, mode: "auto_close" });
const finalizeLegacyVisit = (bookingId) => finishVisit({ bookingId, mode: "legacy" });

/**
 * Small, cheap read for live screens (QR waiting, visit timer): no populate, a few fields, and the
 * elapsed time measured on the server so a wrong phone clock cannot change the timer.
 */
const VISIT_STATUS_FIELDS = "patientUserId providerUserId status scheduledAt durationMinutes visitStartedAt visitEndedAt actualVisitDurationSeconds visitDurationReviewRequired visitReviewFlags completionMethod";
const getVisitStatus = async (userId, bookingId) => {
  if (!isObjectId(bookingId)) throw visitError(404, "NOT_FOUND", "Booking not found.");
  const booking = await Booking.findById(bookingId).select(VISIT_STATUS_FIELDS).lean();
  if (!booking || ![String(booking.patientUserId), String(booking.providerUserId)].includes(String(userId))) {
    throw visitError(404, "NOT_FOUND", "Booking not found.");
  }
  const now = Date.now();
  const started = booking.visitStartedAt ? new Date(booking.visitStartedAt).getTime() : null;
  const ended = booking.visitEndedAt ? new Date(booking.visitEndedAt).getTime() : null;
  return {
    id: String(booking._id),
    status: booking.status,
    visitStartedAt: booking.visitStartedAt || null,
    visitEndedAt: booking.visitEndedAt || null,
    actualVisitDurationSeconds: booking.actualVisitDurationSeconds ?? null,
    elapsedSeconds: started === null ? null : Math.max(0, Math.floor(((ended ?? now) - started) / 1000)),
    durationMinutes: booking.durationMinutes ?? null,
    visitDurationReviewRequired: booking.visitDurationReviewRequired === true,
    visitReviewFlags: Array.isArray(booking.visitReviewFlags) ? booking.visitReviewFlags : [],
    completionMethod: booking.completionMethod || null,
    serverTime: new Date(now).toISOString()
  };
};

/** Admin: mark a flagged visit as reviewed, with a note kept in the visit history. */
const acknowledgeVisitReview = async ({ bookingId, adminId, note }) => {
  if (!isObjectId(bookingId) || !adminId || typeof note !== "string" || note.trim().length < 10 || note.trim().length > 1000) {
    throw visitError(400, "VALIDATION_ERROR", "A note of 10 to 1000 characters is required.");
  }
  const now = new Date();
  const changed = await Booking.findOneAndUpdate(
    { _id: bookingId, status: "completed", visitDurationReviewRequired: true, "visitReview.reviewedAt": null },
    {
      $set: { visitReview: { reviewedAt: now, reviewedBy: adminId, note: note.trim() } },
      $push: {
        visitVerificationHistory: {
          action: "visit_review_completed",
          method: "admin_review",
          verifiedAt: now,
          actorRole: "admin",
          actorUserId: adminId
        }
      }
    },
    { returnDocument: "after", runValidators: true }
  ).select("+visitReview");
  if (!changed) throw visitError(409, "VISIT_REVIEW_NOT_OPEN", "This visit has no open review.");
  return { ...completionSummary(changed), visitReview: changed.visitReview };
};

const settleCompletedBooking = async (booking, session) => {
  if (booking.paymentMethod === "visa_simulation") {
    await require("./paymentSimulation.service").move(booking, "settlement", session);
    return booking.commissionAmountSnapshot;
  }
  const amount = booking.commissionAmountSnapshot ?? (booking.priceSnapshot * 0.15);
  if (amount > 0) await deductCommission({ providerId: booking.providerId, amount, bookingId: booking._id }, session);
  return amount;
};

const reportVisitProblem = async (patientUserId, bookingId, reason) => {
  if (!isObjectId(bookingId)) throw visitError(404, "NOT_FOUND", "Booking not found.");
  if (typeof reason !== "string" || reason.trim().length < 5 || reason.trim().length > 1000) {
    throw visitError(400, "VALIDATION_ERROR", "Please describe the problem in 5 to 1000 characters.");
  }
  const now = new Date();
  const booking = await bookingTransaction(async (session) => {
    const changed = await Booking.findOneAndUpdate(
      { _id: bookingId, patientUserId, status: { $in: ["completed", "rated"] }, "visitDispute.status": { $ne: "open" } },
      {
        $set: {
          visitDispute: {
            status: "open",
            reason: reason.trim(),
            reportedAt: now,
            reportedBy: patientUserId
          }
        },
        $push: {
          visitVerificationHistory: {
            action: "problem_reported",
            method: "patient_report",
            verifiedAt: now,
            actorRole: "patient",
            actorUserId: patientUserId,
            reason: reason.trim()
          }
        }
      },
      { returnDocument: "after", runValidators: true, session }
    );
    if (!changed) throw visitError(409, "VISIT_PROBLEM_NOT_ALLOWED", "A problem can be reported after the visit is completed.");
    return changed;
  });
  sendCompletionNotification(booking, {
    userId: booking.providerUserId,
    role: "provider",
    type: "booking_visit_problem_reported",
    title: "أبلغ المريض عن مشكلة في الزيارة",
    titleEn: "The patient reported a visit problem",
    body: "يرجى مراجعة تفاصيل الحجز والبلاغ.",
    bodyEn: "Review the booking details and the patient's report.",
    eventKey: `visit_problem_reported:${booking._id}:${now.getTime()}`
  });
  return completionSummary(booking);
};

const resolveVisitDispute = async ({ bookingId, adminId, decision, reason }) => {
  if (!isObjectId(bookingId) || !["resolve", "dismiss"].includes(decision) || !adminId || typeof reason !== "string" || reason.trim().length < 10 || reason.trim().length > 1000) {
    throw visitError(400, "VALIDATION_ERROR", "A valid decision and a reason of 10 to 1000 characters are required.");
  }
  const now = new Date();
  const booking = await bookingTransaction(async (session) => {
    const changed = await Booking.findOneAndUpdate(
      { _id: bookingId, "visitDispute.status": "open" },
      {
        $set: {
          "visitDispute.status": "resolved",
          "visitDispute.resolution": decision,
          "visitDispute.resolvedAt": now,
          "visitDispute.resolvedBy": adminId,
          "visitDispute.resolutionReason": reason.trim()
        },
        $push: {
          visitVerificationHistory: {
            action: "problem_report_resolved",
            method: "admin_review",
            verifiedAt: now,
            actorRole: "admin",
            actorUserId: adminId,
            reason: reason.trim()
          }
        }
      },
      { returnDocument: "after", runValidators: true, session }
    );
    if (!changed) throw visitError(409, "VISIT_DISPUTE_NOT_OPEN", "This booking has no open visit problem report.");
    return changed;
  });
  sendCompletionNotification(booking, {
    userId: booking.patientUserId,
    role: "patient",
    type: "booking_visit_problem_reviewed",
    title: "تمت مراجعة بلاغك",
    titleEn: "Your visit report was reviewed",
    body: "راجع فريق الدعم بلاغك. يمكنك التواصل مع الدعم لمزيد من المساعدة.",
    bodyEn: "Support reviewed your report. Contact support if you need further help.",
    eventKey: `visit_problem_reviewed:${booking._id}:${now.getTime()}`
  });
  return completionSummary(booking);
};

/**
 * Patient: Rate Booking
 */
const rateBooking = async (patientUserId, bookingId, body = {}) => {
  const { httpError, readText } = require('../utils/httpError');
  const { validStars } = require('../utils/feedbackPolicy');
  const { updateSummary } = require('./ratingSummary.service');
  if (!isObjectId(bookingId)) throw httpError(404,'Booking not found.','NOT_FOUND');
  if (!validStars(body.stars)) throw httpError(400,'Stars must be an integer between 1 and 5.','VALIDATION_ERROR');
  const comment=readText(body.comment,'comment',{max:2000}) || null;
  const session=await mongoose.startSession();
  try {
    const outcome=await session.withTransaction(async()=>{
      const booking=await Booking.findOne({_id:bookingId,patientUserId}).session(session);
      if(!booking) throw httpError(404,'Booking not found.','NOT_FOUND');
      if(booking.status!=='completed'||String(booking.providerUserId)===String(patientUserId)) throw httpError(409,'Booking cannot be reviewed.','REVIEW_NOT_ELIGIBLE');
      if(booking.ratingId||await Rating.exists({bookingId}).session(session)) throw httpError(409,'Booking already reviewed.','REVIEW_EXISTS');
      // Every rating mutation writes the same provider aggregate document in its transaction.
      const provider=await ProviderProfile.findOne({_id:booking.providerId,userId:booking.providerUserId}).session(session);
      if(!provider) throw httpError(409,'Provider is unavailable.','REVIEW_NOT_ELIGIBLE');
      const [rating]=await Rating.create([{bookingId:booking._id,patientUserId,providerProfileId:booking.providerId,stars:body.stars,comment,visibility:'published',publishedAt:new Date()}],{session});
      booking.ratingId=rating._id;await booking.save({session});
      const summary=await updateSummary(booking.providerId,session);
      await sendNotification({userId:booking.providerUserId,role:'provider',type:'review_published',title:'تقييم جديد',titleEn:'New review',body:'تم نشر تقييم لخدمة مكتملة.',bodyEn:'A review of a completed service was published.',referenceType:'review',referenceId:rating._id},{session});
      return {rating,patientId:booking.patientId,summary};
    });
    domainEvents.emit(domainEvents.EVENT_TYPES.BOOKING_RATED,{bookingId:outcome.rating.bookingId,ratingId:outcome.rating._id,providerId:outcome.rating.providerProfileId,patientId:outcome.patientId,stars:outcome.rating.stars,newAverage:outcome.summary.ratingAvg,totalRatings:outcome.summary.ratingCount,timestamp:new Date()});
    return outcome.rating;
  } catch(err){if(err.code===11000)throw httpError(409,'Booking already reviewed.','REVIEW_EXISTS');throw err;}
  finally{await session.endSession();}
};

/**
 * Provider: Propose new time
 */
const proposeTime = async (providerUserId, bookingId, proposedScheduledAt) => {
  const booking = await Booking.findOne({ _id: bookingId, providerUserId });
  if (!booking) {
    const error = new Error("Booking not found or not assigned to you.");
    error.statusCode = 404;
    throw error;
  }

  if (!["pending_provider", "confirmed"].includes(booking.status)) {
    const error = new Error(`Cannot propose time for booking in '${booking.status}' status.`);
    error.statusCode = 400;
    throw error;
  }

  const newTime = new Date(proposedScheduledAt);
  const now = new Date();
  if (isNaN(newTime.getTime()) || newTime < new Date(now.getTime() + 2 * 60 * 60 * 1000)) {
    const error = new Error("Proposed time must be at least 2 hours from now.");
    error.statusCode = 400;
    throw error;
  }

  // Check overlap
  const hasOverlap = await checkProviderOverlap(booking.providerId, newTime, booking.durationMinutes, booking._id);
  if (hasOverlap) {
    const error = new Error("Slot collision: Proposed time overlaps another active booking.");
    error.statusCode = 409;
    throw error;
  }

  // Expires in 30 minutes or when original time arrives
  const expiresAt = new Date(Math.min(now.getTime() + 30 * 60 * 1000, new Date(booking.scheduledAt).getTime()));

  const proposal = await TimeProposal.create({
    bookingId: booking._id,
    proposerUserId: providerUserId,
    proposerRole: "provider",
    originalScheduledAt: booking.scheduledAt,
    proposedScheduledAt: newTime,
    status: "pending",
    expiresAt
  });

  booking.timeProposalId = proposal._id;
  await booking.save();

  await sendNotification({
    userId: booking.patientUserId,
    role: "patient",
    type: "time_proposal",
    title: "اقتراح موعد جديد",
    titleEn: "New time proposed",
    body: "اقترح مقدم الخدمة موعدًا جديدًا. راجع تفاصيل الحجز.",
    bodyEn: "The provider proposed a new time. Open booking details to review it.",
    referenceType: "booking",
    referenceId: booking._id
  });

  return proposal;
};

/**
 * Patient: Answer time proposal
 */
const answerTimeProposal = async (patientUserId, bookingId, { action, reason }) => {
  const booking = await Booking.findOne({ _id: bookingId, patientUserId }).populate("timeProposalId");
  if (!booking || !booking.timeProposalId) {
    const error = new Error("No active time proposal found for this booking.");
    error.statusCode = 404;
    throw error;
  }

  if (!["pending_provider", "confirmed", "upcoming"].includes(booking.status)) throw Object.assign(new Error("Booking no longer accepts proposals."),{statusCode:409,code:"STATUS_CHANGED"});
  const proposal = booking.timeProposalId;
  const now = new Date();

  if (proposal.status !== "pending" || now > proposal.expiresAt) {
    proposal.status = "expired";
    await proposal.save();
    const error = new Error("The time proposal has expired.");
    error.statusCode = 400;
    error.code = "PROPOSAL_EXPIRED";
    throw error;
  }

  if (!["accept", "decline", "cancel"].includes(action)) {
    const error = new Error("Invalid action. Must be 'accept', 'decline', or 'cancel'.");
    error.statusCode = 400;
    throw error;
  }

  if (action === "accept") {
    proposal.status = "accepted";
    proposal.decidedAt = now;
    booking.scheduledAt = proposal.proposedScheduledAt;
    booking.timeProposalId = null;
    await proposal.save();
    await booking.save();
  } else if (action === "decline") {
    proposal.status = "declined";
    proposal.decidedAt = now;
    booking.timeProposalId = null;
    await proposal.save();
    await booking.save();
  } else if (action === "cancel") {
    if (!reason || !reason.trim()) {
      const error = new Error("Cancellation reason required when cancelling via proposal.");
      error.statusCode = 400;
      throw error;
    }
    proposal.status = "cancelled";
    proposal.actionReason = reason.trim();
    proposal.decidedAt = now;
    await proposal.save();
    await cancelBooking(patientUserId, bookingId, reason, "patient");
  }

  if (action === "accept" || action === "decline") {
    const accepted = action === "accept";
    await sendNotification({userId:booking.providerUserId,role:"provider",type:accepted?"time_proposal_accepted":"time_proposal_declined",title:accepted?"تم قبول الموعد المقترح":"تم رفض الموعد المقترح",titleEn:accepted?"Proposed time accepted":"Proposed time declined",body:"راجع تفاصيل الحجز لمعرفة الموعد.",bodyEn:"Open booking details to review the appointment.",referenceType:"booking",referenceId:booking._id,eventKey:`proposal:${proposal._id}:${action}`});
  }
  return { booking, proposal };
};

module.exports = {
  createPatientBooking,
  getPatientBookings,
  getProviderBookings,
  getBookingDetails,
  cancelBooking,
  acceptBooking,
  rejectBooking,
  advanceBookingStatus, // NEW: State machine-based status transitions
  startBooking, // Backward compat wrapper
  completeBooking, // Backward compat wrapper
  issueStartChallenge,
  getProviderStartChallenge,
  recordFailedStartAttempt,
  transitionVerifiedVisit,
  completeVisit,
  autoCloseVisit,
  finalizeLegacyVisit,
  getVisitStatus,
  acknowledgeVisitReview,
  reportVisitProblem,
  resolveVisitDispute,
  rateBooking,
  proposeTime,
  answerTimeProposal
};
