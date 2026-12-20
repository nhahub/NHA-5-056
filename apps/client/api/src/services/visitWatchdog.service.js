// Keeps running visits healthy (every 5 minutes, started by app.js). Nothing here limits when a visit
// may start or how long it may last; it only makes sure an open visit never gets stuck:
//   * legacy  — visits left by the old two-step completion (status in_progress with an end already
//               recorded) are finished with their recorded end, settled, and their locks released
//   * overrun — once a visit runs past twice its expected duration (at least 30 minutes), the provider
//               is reminded once to press End Visit if they are done
//   * safety close — a visit still open after max(VISIT_AUTO_CLOSE_HOURS, 4 × expected duration) is
//               completed by the system and flagged "auto_closed" for admin review, so a forgotten visit
//               cannot block the provider's and the patient's next visits forever
// Every write is conditional (status + end time), so several servers can run this at once safely.
// VISIT_WATCHDOG=off turns it all off; VISIT_AUTO_CLOSE=off keeps the reminders but never closes.
const { Booking } = require("../models/Booking");
const bookingService = require("./booking.service");
const { sendNotification } = require("./notification.service");

const MINUTE = 60 * 1000;
const EVERY_MS = 5 * MINUTE;
const BATCH = 100;
const OVERRUN_MIN_MINUTES = 30;
const DEFAULT_AUTO_CLOSE_HOURS = 12;

const autoCloseHours = () => {
  const hours = Number(process.env.VISIT_AUTO_CLOSE_HOURS);
  return Number.isFinite(hours) && hours >= 2 ? hours : DEFAULT_AUTO_CLOSE_HOURS;
};

// minutes since start after which the rule applies: max(floor, factor × expected duration)
const thresholdExpr = (factor, floorMinutes) => ({
  $add: [
    "$visitStartedAt",
    { $multiply: [{ $max: [{ $multiply: [{ $ifNull: ["$durationMinutes", 0] }, factor] }, floorMinutes] }, MINUTE] }
  ]
});

const legacyVisits = () => Booking.find({ status: "in_progress", visitEndedAt: { $ne: null } })
  .select("_id").sort({ visitStartedAt: 1 }).limit(BATCH).lean();

const overrunVisits = (now) => Booking.find({
  status: "in_progress",
  visitEndedAt: null,
  visitOverrunNotifiedAt: null,
  visitStartedAt: { $lte: new Date(now.getTime() - OVERRUN_MIN_MINUTES * MINUTE) },
  $expr: { $lte: [thresholdExpr(2, OVERRUN_MIN_MINUTES), now] }
}).select("_id providerUserId visitStartedAt").sort({ visitStartedAt: 1 }).limit(BATCH).lean();

const forgottenVisits = (now, hours) => Booking.find({
  status: "in_progress",
  visitEndedAt: null,
  visitStartedAt: { $lte: new Date(now.getTime() - hours * 60 * MINUTE) },
  $expr: { $lte: [thresholdExpr(4, hours * 60), now] }
}).select("_id").sort({ visitStartedAt: 1 }).limit(BATCH).lean();

const expected = (error) => [404, 409].includes(error?.statusCode);

async function remindOverrun(visit, now) {
  // claim the reminder first, so two servers never both send it
  const claimed = await Booking.updateOne(
    { _id: visit._id, status: "in_progress", visitEndedAt: null, visitOverrunNotifiedAt: null },
    { $set: { visitOverrunNotifiedAt: now } }
  );
  if (!claimed.modifiedCount) return false;
  await sendNotification({
    userId: visit.providerUserId,
    role: "provider",
    type: "booking_visit_overrun",
    title: "الزيارة لسه مفتوحة",
    titleEn: "Your visit is still open",
    body: "الزيارة شغالة من أكتر من ضعف مدتها المتوقعة. لو خلصت، افتحها واضغط إنهاء الزيارة.",
    bodyEn: "This visit has run past twice its expected time. If you are done, open it and press End Visit.",
    referenceType: "booking",
    referenceId: visit._id,
    eventKey: `visit_overrun:${visit._id}:${new Date(visit.visitStartedAt).getTime()}`
  });
  return true;
}

async function tick(now = new Date()) {
  const result = { legacyFinalized: 0, reminded: 0, autoClosed: 0, failed: 0 };

  for (const visit of await legacyVisits()) {
    try {
      await bookingService.finalizeLegacyVisit(String(visit._id));
      result.legacyFinalized += 1;
    } catch (error) {
      if (!expected(error)) { result.failed += 1; console.error("Visit watchdog: legacy finalize failed", error.code || error.name); }
    }
  }

  for (const visit of await overrunVisits(now)) {
    try {
      if (await remindOverrun(visit, now)) result.reminded += 1;
    } catch (error) {
      result.failed += 1;
      console.error("Visit watchdog: overrun reminder failed", error.code || error.name);
    }
  }

  if (process.env.VISIT_AUTO_CLOSE !== "off") {
    for (const visit of await forgottenVisits(now, autoCloseHours())) {
      try {
        await bookingService.autoCloseVisit(String(visit._id));
        result.autoClosed += 1;
      } catch (error) {
        if (!expected(error)) { result.failed += 1; console.error("Visit watchdog: auto-close failed", error.code || error.name); }
      }
    }
  }
  return result;
}

let timer = null;
let initialTimer = null;
let running = false;

const start = () => {
  if (timer || process.env.VISIT_WATCHDOG === "off") return;
  const run = async () => {
    if (running) return;
    running = true;
    try { await tick(); } catch (error) { console.error("Visit watchdog failed", error.code || error.name); }
    finally { running = false; }
  };
  timer = setInterval(run, EVERY_MS);
  timer.unref?.();
  initialTimer = setTimeout(run, 30 * 1000);
  initialTimer.unref?.();
};

const stop = () => {
  if (timer) clearInterval(timer);
  if (initialTimer) clearTimeout(initialTimer);
  timer = null;
  initialTimer = null;
};

module.exports = { tick, start, stop, autoCloseHours, OVERRUN_MIN_MINUTES };
