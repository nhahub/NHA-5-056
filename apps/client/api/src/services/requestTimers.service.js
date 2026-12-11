// Time rules for requests and unpaid bookings (one check per minute, started by app.js).
//
// A direct request waits for its provider until the visit time (expiresAt = the patient's time, or the time
// of the provider's counter-proposal):
//   * 60 minutes before, still waiting → the patient is told: wait, choose another provider, or post it publicly;
//     the provider (when the answer is still theirs to give) is reminded that the request waits for them
//   * 30 minutes before, still waiting → a second reminder to both
//   * at the time, still waiting      → the request expires; patient and provider are told
// A booking still waiting for its (simulated) payment when the visit time comes is cancelled by the system.
//
// Every notification carries an eventKey, so a reminder is sent once even with several servers running, and a
// new time (counter-proposal) starts a fresh set of reminders.
const { PatientRequest } = require("../models/PatientRequest");
const { Offer } = require("../models/Offer");
const { Booking } = require("../models/Booking");
const ProviderProfile = require("../models/ProviderProfile");
const { sendNotification } = require("./notification.service");

const TICK_MS = 60 * 1000;
const HOUR_MS = 60 * 60 * 1000;
const BATCH = 200;

const remind = async (request, minutes) => {
  const stamp = new Date(request.expiresAt).getTime();
  const countered = request.providerResponse?.action === "countered";
  await sendNotification({
    userId: request.patientUserId,
    role: "patient",
    type: "direct_request_reminder",
    title: countered ? "اقتراح البروفايدر مستني ردك" : "البروفايدر لسه مردش على طلبك",
    titleEn: countered ? "The provider's proposal is waiting for you" : "The provider has not answered yet",
    body: countered
      ? `باقي ${minutes} دقيقة على الميعاد المقترح. وافق على الاقتراح أو ارفضه.`
      : `باقي ${minutes} دقيقة على الميعاد. تقدر تستنى، أو تختار بروفايدر تاني، أو تنزل الطلب عام.`,
    bodyEn: countered
      ? `${minutes} minutes left before the proposed time. Accept or decline the proposal.`
      : `${minutes} minutes left before your time. You can wait, choose another provider, or post the request publicly.`,
    referenceType: "request",
    referenceId: request._id,
    eventKey: `direct_request_reminder_${minutes}:${request._id}:${stamp}`
  });
  // a sent counter-proposal waits for the patient, so only a request still waiting for the provider reminds them
  if (countered || !request.targetProviderId) return;
  const provider = await ProviderProfile.findById(request.targetProviderId).select("userId").lean();
  if (!provider) return;
  await sendNotification({
    userId: provider.userId,
    role: "provider",
    type: "direct_request_reminder",
    title: "طلب مباشر مستني ردك",
    titleEn: "A direct request is waiting for you",
    body: `باقي ${minutes} دقيقة على ميعاد الزيارة. وافق، أو اقترح ميعاد أو سعر تاني، أو اعتذر.`,
    bodyEn: `${minutes} minutes left before the visit time. Accept, suggest another time or price, or decline.`,
    referenceType: "request",
    referenceId: request._id,
    eventKey: `direct_request_reminder_${minutes}:${request._id}:${stamp}`
  });
};

const expire = async (request, now) => {
  const changed = await PatientRequest.updateOne(
    { _id: request._id, status: "open", assignedOfferId: null, assignedBookingId: null, expiresAt: { $lte: now } },
    { $set: { status: "expired" } }
  );
  if (!changed.modifiedCount) return false;
  await Offer.updateMany({ requestId: request._id, status: "sent" }, { $set: { status: "closed", closedAt: now } });
  const stamp = new Date(request.expiresAt).getTime();
  await sendNotification({
    userId: request.patientUserId,
    role: "patient",
    type: "direct_request_expired",
    title: "الطلب انتهى من غير رد",
    titleEn: "Your request expired",
    body: "عدى ميعاد الطلب من غير اتفاق. اختار بروفايدر تاني أو نزّل الطلب عام.",
    bodyEn: "The time passed without an agreement. Choose another provider or post the request publicly.",
    referenceType: "request",
    referenceId: request._id,
    eventKey: `direct_request_expired:${request._id}:${stamp}`
  });
  const provider = request.targetProviderId ? await ProviderProfile.findById(request.targetProviderId).select("userId").lean() : null;
  if (provider) {
    await sendNotification({
      userId: provider.userId,
      role: "provider",
      type: "direct_request_expired",
      title: "طلب مباشر انتهى",
      titleEn: "A direct request expired",
      body: "عدى ميعاد الطلب من غير اتفاق، واتقفل.",
      bodyEn: "The request time passed without an agreement, so it closed.",
      referenceType: "request",
      referenceId: request._id,
      eventKey: `direct_request_expired:${request._id}:${stamp}`
    });
  }
  return true;
};

const cancelUnpaid = async (booking, now) => {
  const changed = await Booking.updateOne(
    { _id: booking._id, status: "pending_payment", scheduledAt: { $lte: now } },
    {
      $set: { status: "cancelled", cancelledBy: "system", cancellationReason: "The visit time came before the payment was completed.", cancelledAt: now },
      $push: { statusHistory: { from: "pending_payment", to: "cancelled", actor: "system", actorId: null, timestamp: now } }
    }
  );
  if (!changed.modifiedCount) return false;
  for (const [userId, role] of [[booking.patientUserId, "patient"], [booking.providerUserId, "provider"]]) {
    await sendNotification({
      userId,
      role,
      type: "booking_cancelled",
      title: "الحجز اتلغى",
      titleEn: "Booking cancelled",
      body: "جه ميعاد الزيارة قبل ما الدفع يكمل، فالحجز اتلغى.",
      bodyEn: "The visit time came before the payment was completed, so the booking was cancelled.",
      referenceType: "booking",
      referenceId: booking._id,
      eventKey: `booking_unpaid_cancelled:${booking._id}`
    });
  }
  return true;
};

/** One pass. Exported so it can be run by hand (and tested); returns what it did. */
const tick = async (now = new Date()) => {
  const done = { reminded: 0, expired: 0, cancelledBookings: 0 };
  const waiting = await PatientRequest.find({
    type: "direct",
    status: "open",
    assignedOfferId: null,
    assignedBookingId: null,
    expiresAt: { $lte: new Date(now.getTime() + HOUR_MS) }
  })
    .select("patientUserId targetProviderId expiresAt providerResponse")
    .sort({ expiresAt: 1 })
    .limit(BATCH)
    .lean();
  for (const request of waiting) {
    const left = new Date(request.expiresAt).getTime() - now.getTime();
    try {
      if (left <= 0) {
        if (await expire(request, now)) done.expired += 1;
      } else if (left <= 30 * 60 * 1000) {
        await remind(request, 30);
        done.reminded += 1;
      } else {
        await remind(request, 60);
        done.reminded += 1;
      }
    } catch (error) {
      console.error("Request timer failed", error.code || error.name);
    }
  }

  const unpaid = await Booking.find({ status: "pending_payment", scheduledAt: { $lte: now } })
    .select("patientUserId providerUserId scheduledAt")
    .limit(BATCH)
    .lean();
  for (const booking of unpaid) {
    try {
      if (await cancelUnpaid(booking, now)) done.cancelledBookings += 1;
    } catch (error) {
      console.error("Unpaid booking timer failed", error.code || error.name);
    }
  }
  return done;
};

let timer = null;

/** Starts the per-minute check once per process. REQUEST_TIMERS=off turns it off (e.g. for a one-off script). */
const start = () => {
  if (timer || process.env.REQUEST_TIMERS === "off") return;
  const run = () => tick().catch((error) => console.error("Request timers failed", error.code || error.name));
  timer = setInterval(run, TICK_MS);
  timer.unref?.();
  setTimeout(run, 5000).unref?.();
};

const stop = () => {
  if (timer) clearInterval(timer);
  timer = null;
};

module.exports = { tick, start, stop };
