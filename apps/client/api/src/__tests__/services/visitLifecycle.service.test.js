const mongoose = require("mongoose");
const { Booking } = require("../../models/Booking");
const ProviderProfile = require("../../models/ProviderProfile");
const PatientProfile = require("../../models/PatientProfile");

jest.mock("../../services/notification.service");
jest.mock("../../services/balance.service");
jest.mock("../../services/domainEvents.service", () => ({
  emit: jest.fn(),
  EVENT_TYPES: { BOOKING_COMPLETED: "booking.completed" }
}));

const notificationService = require("../../services/notification.service");
const bookingService = require("../../services/booking.service");
const watchdog = require("../../services/visitWatchdog.service");
const { visitReviewFlags, durationReason } = require("../../utils/visitReview");

// A mongoose-like query: chainable select/session/lean/sort/limit, awaitable.
const query = (result) => {
  const chain = {
    select: () => chain,
    session: () => chain,
    lean: () => chain,
    sort: () => chain,
    limit: () => chain,
    then: (resolve, reject) => Promise.resolve(typeof result === "function" ? result() : result).then(resolve, reject)
  };
  return chain;
};

const id = () => new mongoose.Types.ObjectId();

describe("visit review rules", () => {
  test("short, long, forgotten and off-schedule visits are flagged; normal visits are not", () => {
    expect(visitReviewFlags({ durationSeconds: 599, expectedMinutes: 60 })).toEqual(["under_10_minutes"]);
    expect(visitReviewFlags({ durationSeconds: 600, expectedMinutes: 60 })).toEqual([]);
    expect(visitReviewFlags({ durationSeconds: 7200, expectedMinutes: 60 })).toEqual([]);
    expect(visitReviewFlags({ durationSeconds: 7201, expectedMinutes: 60 })).toEqual(["over_twice_estimate"]);
    expect(visitReviewFlags({ durationSeconds: 99999, expectedMinutes: 60, autoClosed: true })).toEqual(["auto_closed"]);
    const scheduledAt = new Date("2026-12-17T10:00:00Z");
    expect(visitReviewFlags({ durationSeconds: 1800, expectedMinutes: 60, scheduledAt, startedAt: new Date("2026-12-17T11:59:00Z") })).toEqual([]);
    expect(visitReviewFlags({ durationSeconds: 1800, expectedMinutes: 60, scheduledAt, startedAt: new Date("2026-12-17T12:01:00Z") })).toEqual(["started_off_schedule"]);
    expect(durationReason(["started_off_schedule", "under_10_minutes"])).toBe("under_10_minutes");
    expect(durationReason(["started_off_schedule"])).toBeNull();
  });
});

describe("visit lifecycle service", () => {
  const bookingId = id();
  const patientUserId = id();
  const providerUserId = id();
  let session;
  let startSession;

  beforeEach(() => {
    jest.clearAllMocks();
    session = { withTransaction: jest.fn(async (work) => work()), endSession: jest.fn() };
    startSession = jest.spyOn(mongoose, "startSession").mockResolvedValue(session);
  });

  afterEach(() => startSession.mockRestore());

  test("visit status is a small read with a server-side elapsed time, only for the two parties", async () => {
    const startedAt = new Date(Date.now() - 125 * 1000);
    Booking.findById = jest.fn(() => query({ _id: bookingId, patientUserId, providerUserId, status: "in_progress", visitStartedAt: startedAt, durationMinutes: 45 }));

    const status = await bookingService.getVisitStatus(patientUserId, String(bookingId));
    expect(status).toMatchObject({ status: "in_progress", durationMinutes: 45, visitReviewFlags: [] });
    expect(status.elapsedSeconds).toBeGreaterThanOrEqual(125);
    expect(status.elapsedSeconds).toBeLessThan(130);
    expect(Number.isFinite(Date.parse(status.serverTime))).toBe(true);

    await expect(bookingService.getVisitStatus(id(), String(bookingId))).rejects.toMatchObject({ statusCode: 404 });
  });

  test("a stale lock from a finished visit is replaced instead of blocking the next start", async () => {
    const providerId = id();
    const patientId = id();
    const staleBookingId = id();
    const challenge = { challengeId: "c1", tokenHash: "t", codeHash: "h", expiresAt: new Date(Date.now() + 60000) };
    Booking.findById = jest.fn((value) => String(value) === String(staleBookingId)
      ? query({ _id: staleBookingId, status: "completed", visitEndedAt: new Date() })
      : query({
        _id: bookingId, providerId, patientId, providerUserId, patientUserId, status: "arrived",
        paymentMethod: "cash", visitStartChallenge: challenge, visitVerificationHistory: []
      }));
    Booking.findOne = jest.fn(() => query(null));
    Booking.findOneAndUpdate = jest.fn(async () => ({
      _id: bookingId, providerUserId, patientUserId, status: "in_progress", visitStartedAt: new Date()
    }));
    ProviderProfile.updateOne = jest.fn()
      .mockResolvedValueOnce({ matchedCount: 0 })
      .mockResolvedValueOnce({ matchedCount: 1 });
    ProviderProfile.findById = jest.fn(() => query({ _id: providerId, activeVisitBookingId: staleBookingId }));
    PatientProfile.updateOne = jest.fn().mockResolvedValue({ matchedCount: 1 });

    const result = await bookingService.transitionVerifiedVisit({
      bookingId: String(bookingId), providerUserId, action: "start", method: "manual",
      credential: { challengeId: "c1", field: "codeHash", hash: "h" }
    });

    expect(result.status).toBe("in_progress");
    expect(ProviderProfile.updateOne).toHaveBeenLastCalledWith(
      { _id: providerId, activeVisitBookingId: staleBookingId },
      { $set: { activeVisitBookingId: bookingId } },
      { session }
    );
  });

  test("a provider with a visit still running is told which visit to end first", async () => {
    const otherVisit = id();
    Booking.findById = jest.fn(() => query({
      _id: bookingId, providerId: id(), patientId: id(), providerUserId, patientUserId, status: "arrived",
      paymentMethod: "cash", visitStartChallenge: { challengeId: "c1", codeHash: "h", tokenHash: "t", expiresAt: new Date(Date.now() + 60000) }
    }));
    Booking.findOne = jest.fn(() => query({ _id: otherVisit, providerUserId }));
    Booking.findOneAndUpdate = jest.fn();

    await expect(bookingService.transitionVerifiedVisit({
      bookingId: String(bookingId), providerUserId, action: "start", method: "manual",
      credential: { challengeId: "c1", field: "codeHash", hash: "h" }
    })).rejects.toMatchObject({
      statusCode: 409,
      code: "ACTIVE_VISIT_EXISTS",
      publicDetails: { scope: "provider", activeBookingId: String(otherVisit) }
    });
    expect(Booking.findOneAndUpdate).not.toHaveBeenCalled();
  });

  test("the patient's visit with another provider is never named to this provider", async () => {
    Booking.findById = jest.fn(() => query({
      _id: bookingId, providerId: id(), patientId: id(), providerUserId, patientUserId, status: "arrived",
      paymentMethod: "cash", visitStartChallenge: { challengeId: "c1", codeHash: "h", tokenHash: "t", expiresAt: new Date(Date.now() + 60000) }
    }));
    Booking.findOne = jest.fn(() => query({ _id: id(), providerUserId: id() }));

    await expect(bookingService.transitionVerifiedVisit({
      bookingId: String(bookingId), providerUserId, action: "start", method: "manual",
      credential: { challengeId: "c1", field: "codeHash", hash: "h" }
    })).rejects.toMatchObject({ code: "ACTIVE_VISIT_EXISTS", publicDetails: { scope: "patient" } });
  });

  test("scanning again after the visit started is reported as already started", async () => {
    Booking.findById = jest.fn(() => query({ _id: bookingId, providerUserId, status: "in_progress", visitStartedAt: new Date() }));
    await expect(bookingService.getProviderStartChallenge(providerUserId, String(bookingId)))
      .rejects.toMatchObject({ statusCode: 409, code: "VISIT_ALREADY_STARTED" });
  });

  test("wrong codes are counted and the challenge is removed at the limit", async () => {
    Booking.findOneAndUpdate = jest.fn(() => query({ visitStartChallenge: { failedAttempts: 2 } }));
    Booking.updateOne = jest.fn().mockResolvedValue({ modifiedCount: 1 });
    await expect(bookingService.recordFailedStartAttempt(bookingId, "c1", 5)).resolves.toEqual({ exhausted: false, remainingAttempts: 3 });
    expect(Booking.updateOne).not.toHaveBeenCalled();

    Booking.findOneAndUpdate = jest.fn(() => query({ visitStartChallenge: { failedAttempts: 5 } }));
    await expect(bookingService.recordFailedStartAttempt(bookingId, "c1", 5)).resolves.toEqual({ exhausted: true, remainingAttempts: 0 });
    expect(Booking.updateOne).toHaveBeenCalledWith(
      { _id: bookingId, "visitStartChallenge.challengeId": "c1" },
      { $unset: { visitStartChallenge: 1 } }
    );
  });

  test("an admin closes a visit review once, with a note kept in the history", async () => {
    const adminId = id();
    await expect(bookingService.acknowledgeVisitReview({ bookingId: String(bookingId), adminId, note: "short" }))
      .rejects.toMatchObject({ statusCode: 400 });

    Booking.findOneAndUpdate = jest.fn((_filter, update) => query({
      _id: bookingId, status: "completed", visitDurationReviewRequired: true, visitReviewFlags: ["under_10_minutes"], visitReview: update.$set.visitReview
    }));
    const result = await bookingService.acknowledgeVisitReview({ bookingId: String(bookingId), adminId, note: "Checked with the patient, the visit was fine." });
    expect(result.visitReview).toMatchObject({ reviewedBy: adminId });
    const [filter, update] = Booking.findOneAndUpdate.mock.calls[0];
    expect(filter).toMatchObject({ status: "completed", visitDurationReviewRequired: true, "visitReview.reviewedAt": null });
    expect(update.$push.visitVerificationHistory).toMatchObject({ action: "visit_review_completed", actorRole: "admin" });
    // the admin's note stays admin-only: it is not copied into the history the patient and provider receive
    expect(update.$push.visitVerificationHistory.reason).toBeUndefined();

    Booking.findOneAndUpdate = jest.fn(() => query(null));
    await expect(bookingService.acknowledgeVisitReview({ bookingId: String(bookingId), adminId, note: "Checked with the patient, the visit was fine." }))
      .rejects.toMatchObject({ statusCode: 409, code: "VISIT_REVIEW_NOT_OPEN" });
  });
});

describe("visit watchdog", () => {
  const originalFinalize = bookingService.finalizeLegacyVisit;
  const originalAutoClose = bookingService.autoCloseVisit;

  beforeEach(() => {
    jest.clearAllMocks();
    delete process.env.VISIT_AUTO_CLOSE;
    delete process.env.VISIT_AUTO_CLOSE_HOURS;
  });

  afterAll(() => {
    bookingService.finalizeLegacyVisit = originalFinalize;
    bookingService.autoCloseVisit = originalAutoClose;
  });

  test("finalizes legacy visits, reminds overruns once, and closes forgotten visits", async () => {
    const legacy = id();
    const overrun = { _id: id(), providerUserId: id(), visitStartedAt: new Date(Date.now() - 3 * 60 * 60 * 1000) };
    const forgotten = id();
    const filters = [];
    Booking.find = jest.fn((filter) => {
      filters.push(filter);
      if (filter.visitEndedAt?.$ne === null) return query([{ _id: legacy }]);
      if ("visitOverrunNotifiedAt" in filter) return query([overrun]);
      return query([{ _id: forgotten }]);
    });
    Booking.updateOne = jest.fn().mockResolvedValue({ modifiedCount: 1 });
    bookingService.finalizeLegacyVisit = jest.fn().mockResolvedValue({});
    bookingService.autoCloseVisit = jest.fn().mockResolvedValue({});
    notificationService.sendNotification.mockResolvedValue({});

    const now = new Date();
    const result = await watchdog.tick(now);

    expect(result).toEqual({ legacyFinalized: 1, reminded: 1, autoClosed: 1, failed: 0 });
    expect(bookingService.finalizeLegacyVisit).toHaveBeenCalledWith(String(legacy));
    expect(bookingService.autoCloseVisit).toHaveBeenCalledWith(String(forgotten));
    expect(Booking.updateOne).toHaveBeenCalledWith(
      expect.objectContaining({ _id: overrun._id, visitOverrunNotifiedAt: null, status: "in_progress" }),
      { $set: { visitOverrunNotifiedAt: now } }
    );
    expect(notificationService.sendNotification).toHaveBeenCalledWith(expect.objectContaining({
      userId: overrun.providerUserId, role: "provider", type: "booking_visit_overrun", referenceId: overrun._id
    }));
    // the safety close waits at least the configured hours (12 by default)
    const closeFilter = filters[2];
    expect(closeFilter.visitStartedAt.$lte.getTime()).toBe(now.getTime() - 12 * 60 * 60 * 1000);
  });

  test("a reminder already claimed by another server is not sent twice; auto-close can be turned off", async () => {
    process.env.VISIT_AUTO_CLOSE = "off";
    Booking.find = jest.fn((filter) => ("visitOverrunNotifiedAt" in filter
      ? query([{ _id: id(), providerUserId: id(), visitStartedAt: new Date() }])
      : query([])));
    Booking.updateOne = jest.fn().mockResolvedValue({ modifiedCount: 0 });
    bookingService.autoCloseVisit = jest.fn();

    const result = await watchdog.tick(new Date());

    expect(result).toEqual({ legacyFinalized: 0, reminded: 0, autoClosed: 0, failed: 0 });
    expect(notificationService.sendNotification).not.toHaveBeenCalled();
    expect(bookingService.autoCloseVisit).not.toHaveBeenCalled();
    expect(Booking.find).toHaveBeenCalledTimes(2);
  });

  test("a visit finished by someone else in the meantime is not counted as a failure", async () => {
    Booking.find = jest.fn((filter) => (filter.visitEndedAt?.$ne === null ? query([{ _id: id() }]) : query([])));
    bookingService.finalizeLegacyVisit = jest.fn().mockRejectedValue(Object.assign(new Error("changed"), { statusCode: 409 }));

    const result = await watchdog.tick(new Date());
    expect(result).toEqual({ legacyFinalized: 0, reminded: 0, autoClosed: 0, failed: 0 });
  });

  test("auto-close hours accept sane values only", () => {
    process.env.VISIT_AUTO_CLOSE_HOURS = "24";
    expect(watchdog.autoCloseHours()).toBe(24);
    process.env.VISIT_AUTO_CLOSE_HOURS = "1";
    expect(watchdog.autoCloseHours()).toBe(12);
    process.env.VISIT_AUTO_CLOSE_HOURS = "abc";
    expect(watchdog.autoCloseHours()).toBe(12);
  });
});
