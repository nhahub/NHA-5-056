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
const open = { type: "direct", status: "open", assignedOfferId: null, assignedBookingId: null };
// Each transition and its notification(s) commit together. Concurrent writers
// contend on the same request/booking document, not a process-local lock.
const transaction = async work => {
  const session = await require("mongoose").startSession();
  try { return await session.withTransaction(() => work(session), { readConcern: { level: "snapshot" }, writeConcern: { w: "majority" } }); }
  finally { await session.endSession(); }
};
const notice = async (data, session) => {
  const result = await sendNotification(data, { session });
  if (!result) throw Error("Timer notification persistence failed");
  return result;
};
const requestFence = request => ({ ...open, _id: request._id, expiresAt: request.expiresAt, targetProviderId: request.targetProviderId ?? null,
  "providerResponse.action": request.providerResponse?.action ?? null,
  ...(request.updatedAt ? { updatedAt: request.updatedAt } : {}) });

const remind = async (request, minutes, session) => {
  const stamp = new Date(request.expiresAt).getTime();
  const countered = request.providerResponse?.action === "countered";
  const patientNotice = await notice({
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
  }, session);
  if (!patientNotice) throw Error("Reminder persistence failed");
  // a sent counter-proposal waits for the patient, so only a request still waiting for the provider reminds them
  if (countered || !request.targetProviderId) return;
  const provider = await ProviderProfile.findById(request.targetProviderId).select("userId").session(session).lean();
  if (!provider) return;
  const providerNotice = await notice({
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
  }, session);
  if (!providerNotice) throw Error("Reminder persistence failed");
};

const expire = async (request, now) => transaction(async session => {
  const changed = await PatientRequest.updateOne(
    { ...requestFence(request), $and: [{ expiresAt: { $lte: now } }] },
    { $set: { status: "expired" } }, { session }
  );
  if (!changed.modifiedCount) return false;
  await Offer.updateMany({ requestId: request._id, status: "sent" }, { $set: { status: "closed", closedAt: now } }, { session });
  const stamp = new Date(request.expiresAt).getTime();
  await notice({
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
  }, session);
  const provider = request.targetProviderId ? await ProviderProfile.findById(request.targetProviderId).select("userId").session(session).lean() : null;
  if (provider) {
    await notice({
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
    }, session);
  }
  return true;
});

const cancelUnpaid = async (booking, now) => transaction(async session => {
  const changed = await Booking.updateOne(
    { _id: booking._id, status: "pending_payment", scheduledAt: booking.scheduledAt, $and: [{ scheduledAt: { $lte: now } }] },
    {
      $set: { status: "cancelled", cancelledBy: "system", cancellationReason: "The visit time came before the payment was completed.", cancelledAt: now },
      $push: { statusHistory: { from: "pending_payment", to: "cancelled", actor: "system", actorId: null, timestamp: now } }
    }, { session }
  );
  if (!changed.modifiedCount) return false;
  for (const [userId, role] of [[booking.patientUserId, "patient"], [booking.providerUserId, "provider"]]) {
    await notice({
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
    }, session);
  }
  return true;
});

/** One pass. Exported so it can be run by hand (and tested); returns what it did. */
const tick = async (now = new Date()) => {
  const done = { reminded: 0, expired: 0, cancelledBookings: 0 };
  const fields = "patientUserId targetProviderId expiresAt providerResponse updatedAt";
  const ordered = filter => PatientRequest.find(filter).select(fields).sort({ expiresAt: 1, _id: 1 }).limit(BATCH).lean();
  // Expiry is independent from reminder batches, so overdue rows do not consume reminder slots.
  const expired = await ordered({ ...open, expiresAt: { $lte: now } });
  for (const request of expired) {
    try { if (await expire(request, now)) done.expired++; }
    catch (error) { console.error("Request expiry failed", error.code || error.name); }
  }
  const half = new Date(+now + HOUR_MS / 2);
  const hour = new Date(+now + HOUR_MS);
  const waiting = await ordered({ ...open, $and: [
    { $or: [
      { expiresAt: { $gt: now, $lte: half }, $expr: { $ne: [{ $ifNull: ["$timerReminder30For", null] }, "$expiresAt"] } },
      { expiresAt: { $gt: half, $lte: hour }, $expr: { $ne: [{ $ifNull: ["$timerReminder60For", null] }, "$expiresAt"] } }
    ] },
    { $or: [ { timerRetryAt: { $exists: false } }, { timerRetryAt: { $lte: now } }, { $expr: { $ne: [{ $ifNull: ["$timerRetryFor", null] }, "$expiresAt"] } } ] }
  ] });
  for (const request of waiting) {
    const minutes = +new Date(request.expiresAt) <= +half ? 30 : 60;
    const marker = `timerReminder${minutes}For`;
    const fence = requestFence(request);
    try {
      // Claim the reminder on the request before inserting notices, in one transaction.
      const sent = await transaction(async session => {
        const changed = await PatientRequest.updateOne({ ...fence, [marker]: { $ne: request.expiresAt } },
          { $set: { [marker]: request.expiresAt }, $unset: { timerRetryAt: 1, timerRetryFor: 1 } }, { session });
        if (!changed.modifiedCount) return false;
        await remind(request, minutes, session);
        return true;
      });
      if (sent) done.reminded++;
    } catch (error) {
      console.error("Request reminder failed", error.code || error.name);
      // Back off failed rows so later requests can still advance on the next tick.
      try { await PatientRequest.updateOne({ ...fence, [marker]: { $ne: request.expiresAt } }, { $set: { timerRetryFor: request.expiresAt, timerRetryAt: new Date(+now + 2 * TICK_MS) } }); }
      catch (retryError) { console.error("Reminder retry state failed", retryError.code || retryError.name); }
    }
  }

  const unpaid = await Booking.find({ status: "pending_payment", scheduledAt: { $lte: now } })
    .select("patientUserId providerUserId scheduledAt")
    .sort({ scheduledAt: 1, _id: 1 })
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
let initialTimer = null;
let running = false;

/** Starts the per-minute check once per process. REQUEST_TIMERS=off turns it off (e.g. for a one-off script). */
const start = () => {
  if (timer || process.env.REQUEST_TIMERS === "off") return;
  const run = async () => {
    if (running) return;
    running = true;
    try { await tick(); } catch (error) { console.error("Request timers failed", error.code || error.name); }
    finally { running = false; }
  };
  timer = setInterval(run, TICK_MS);
  timer.unref?.();
  initialTimer = setTimeout(run, 5000);
  initialTimer.unref?.();
};

const stop = () => {
  if (timer) clearInterval(timer);
  if (initialTimer) clearTimeout(initialTimer);
  timer = initialTimer = null;
};

module.exports = { tick, start, stop };
