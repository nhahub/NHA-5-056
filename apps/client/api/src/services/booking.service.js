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
      select: "fullName gender dateOfBirth"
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
  }); } finally { await session.endSession(); }
  booking.status = "cancelled";
  booking.cancelledBy = isPatient ? "patient" : "provider";
  booking.cancellationReason = reason.trim();
  booking.cancelledAt = cancelledAt;

  // If booking was created from offer and >= 2h away, reopen request
  if (booking.paymentMethod !== "visa_simulation" && booking.bookingType === "from_offer" && booking.requestId) {
    const now = new Date();
    const scheduled = new Date(booking.scheduledAt);
    if ((scheduled.getTime() - now.getTime()) >= 2 * 60 * 60 * 1000) {
      await PatientRequest.findByIdAndUpdate(booking.requestId, {
        $set: { status: "open", assignedOfferId: null, assignedBookingId: null }
      });
    }
  }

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
  const commissionRate = balanceDoc.commissionRate || 0.15;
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
  confirmed: ["provider_on_the_way", "cancelled"],
  provider_on_the_way: ["arrived", "cancelled"],
  arrived: ["in_progress", "cancelled"],
  in_progress: ["completed"],
  upcoming: ["provider_on_the_way", "cancelled"], // "upcoming" is a computed state but kept for backward compat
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

  // Serialize status change and existing commission write for completion. The rate and amount logic is unchanged.
  // The ledger helper already accepts a session; no financial policy or model changes are needed.
  const timestamp = new Date();
  const completed = newStatus === "completed";
  const fields = { status: newStatus, ...(completed ? { completedAt: timestamp, paymentStatus: booking.paymentMethod === "visa_simulation" ? "paid_simulation" : "paid_cash" } : {}) };
  let updatedBooking;
  let commissionToDeduct;
  const transition = async (session = null) => {
    const opts = { runValidators: true, ...(session ? { session } : {}) };
    const result = await Booking.updateOne(
      { _id: bookingId, status: currentStatus },
      { $set: fields, $push: { statusHistory: { from: currentStatus, to: newStatus, actor: role, actorId: userId, timestamp } } },
      opts
    );
    if (!result.modifiedCount) throw Object.assign(new Error(`Booking status changed from '${currentStatus}'. Please refresh and try again.`), { statusCode: 409, code: "STATUS_CHANGED" });
    const query = Booking.findById(bookingId);
    updatedBooking = await (session ? query.session(session) : query);
    if (completed) {
      if(updatedBooking.paymentMethod==='visa_simulation'){
        await require('./paymentSimulation.service').move(updatedBooking,'settlement',session);
        commissionToDeduct=updatedBooking.commissionAmountSnapshot;
      } else {
        commissionToDeduct = updatedBooking.commissionAmountSnapshot || (updatedBooking.priceSnapshot * 0.15);
        await deductCommission({ providerId: updatedBooking.providerId, amount: commissionToDeduct, bookingId: updatedBooking._id }, session);
      }
    }
  };
  if (completed) {
    const session = await mongoose.startSession();
    try { await session.withTransaction(() => transition(session)); }
    finally { await session.endSession(); }
  } else {
    await transition();
  }

  if (completed) {
    // Notify patient
    sendNotification({
      userId: updatedBooking.patientUserId,
      role: "patient",
      type: "booking_completed",
      title: "تم إكمال الخدمة",
      titleEn: "Service Completed",
      body: "تم إنهاء الخدمة. يرجى تقييم تجربتك!",
      bodyEn: "Your healthcare service has been completed. Please rate your experience!",
      referenceType: "booking",
      referenceId: updatedBooking._id
    }).catch(() => {});

    // Emit domain event (for Phase 10 finance integration)
    domainEvents.emit(domainEvents.EVENT_TYPES.BOOKING_COMPLETED, {
      bookingId: updatedBooking._id,
      providerId: updatedBooking.providerId,
      patientId: updatedBooking.patientId,
      price: updatedBooking.priceSnapshot,
      commissionAmount: commissionToDeduct,
      completedAt: updatedBooking.completedAt,
      status: "completed"
    });
  }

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
  return advanceBookingStatus(bookingId, "completed", providerUserId, "provider");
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
  rateBooking,
  proposeTime,
  answerTimeProposal
};
