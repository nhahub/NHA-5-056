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
const balanceService = require("../../services/balance.service");
const bookingService = require("../../services/booking.service");

describe("provider-led visit completion", () => {
  const bookingId = new mongoose.Types.ObjectId();
  const patientUserId = new mongoose.Types.ObjectId();
  const providerUserId = new mongoose.Types.ObjectId();
  const adminId = new mongoose.Types.ObjectId();
  let session;
  let startSession;

  const makeBooking = (overrides = {}) => ({
    _id: bookingId,
    patientUserId,
    providerUserId,
    providerId: new mongoose.Types.ObjectId(),
    patientId: new mongoose.Types.ObjectId(),
    status: "in_progress",
    paymentMethod: "cash",
    paymentStatus: "pending_cash",
    priceSnapshot: 1000,
    commissionAmountSnapshot: 150,
    durationMinutes: 60,
    visitStartedAt: new Date(Date.now() - 9 * 60 * 1000),
    visitEndedAt: null,
    visitVerificationHistory: [{ action: "start" }],
    ...overrides
  });

  const setFindById = (booking) => {
    Booking.findById = jest.fn(() => ({
      session: jest.fn().mockResolvedValue(booking)
    }));
  };

  beforeEach(() => {
    jest.clearAllMocks();
    session = {
      withTransaction: jest.fn(async (work) => work()),
      endSession: jest.fn()
    };
    startSession = jest.spyOn(mongoose, "startSession").mockResolvedValue(session);
    balanceService.deductCommission.mockResolvedValue({});
    ProviderProfile.updateOne = jest.fn().mockResolvedValue({ modifiedCount: 1 });
    PatientProfile.updateOne = jest.fn().mockResolvedValue({ modifiedCount: 1 });
  });

  afterEach(() => {
    startSession.mockRestore();
  });

  test("provider completion immediately records actual duration, flags short visits, and settles once", async () => {
    const booking = makeBooking();
    const completed = makeBooking({
      status: "completed",
      completedAt: new Date(),
      visitEndedAt: new Date(),
      actualVisitDurationSeconds: 540,
      visitDurationReviewRequired: true,
      visitDurationReviewReason: "under_10_minutes",
      completionMethod: "provider_end_visit",
      paymentStatus: "paid_cash"
    });
    setFindById(booking);
    Booking.findOneAndUpdate = jest.fn().mockResolvedValue(completed);

    const result = await bookingService.completeVisit(providerUserId, bookingId);

    expect(result).toMatchObject({
      status: "completed",
      actualVisitDurationSeconds: 540,
      visitDurationReviewRequired: true,
      completionMethod: "provider_end_visit"
    });
    expect(Booking.findOneAndUpdate).toHaveBeenCalledWith(
      { _id: bookingId, status: "in_progress", visitEndedAt: null },
      expect.objectContaining({
        $set: expect.objectContaining({
          status: "completed",
          completionMethod: "provider_end_visit",
          visitDurationReviewRequired: true,
          visitDurationReviewReason: "under_10_minutes",
          visitReviewFlags: ["under_10_minutes"],
          paymentStatus: "paid_cash"
        }),
        $push: expect.objectContaining({
          statusHistory: expect.objectContaining({ from: "in_progress", to: "completed", actor: "provider" }),
          visitVerificationHistory: expect.objectContaining({
            action: "visit_completed",
            method: "provider_end_visit",
            actorRole: "provider"
          })
        })
      }),
      expect.objectContaining({ returnDocument: "after", session, runValidators: true })
    );
    expect(balanceService.deductCommission).toHaveBeenCalledTimes(1);
    expect(ProviderProfile.updateOne).toHaveBeenCalledTimes(1);
    expect(PatientProfile.updateOne).toHaveBeenCalledTimes(1);
    expect(notificationService.sendNotification).toHaveBeenCalledWith(expect.objectContaining({
      userId: patientUserId,
      role: "patient",
      type: "booking_completed"
    }));
  });

  test("only the assigned provider can end the visit", async () => {
    setFindById(makeBooking({ providerUserId: new mongoose.Types.ObjectId() }));
    Booking.findOneAndUpdate = jest.fn();

    await expect(bookingService.completeVisit(providerUserId, bookingId))
      .rejects.toMatchObject({ statusCode: 403, code: "FORBIDDEN" });
    expect(Booking.findOneAndUpdate).not.toHaveBeenCalled();
    expect(balanceService.deductCommission).not.toHaveBeenCalled();
  });

  test("a repeated End Visit returns the finished visit without settling or notifying again", async () => {
    setFindById(makeBooking({
      status: "completed",
      completedAt: new Date(),
      visitEndedAt: new Date(),
      actualVisitDurationSeconds: 1800,
      completionMethod: "provider_end_visit"
    }));
    Booking.findOneAndUpdate = jest.fn();

    const result = await bookingService.completeVisit(providerUserId, bookingId);

    expect(result).toMatchObject({ status: "completed", alreadyCompleted: true, actualVisitDurationSeconds: 1800 });
    expect(Booking.findOneAndUpdate).not.toHaveBeenCalled();
    expect(balanceService.deductCommission).not.toHaveBeenCalled();
    expect(notificationService.sendNotification).not.toHaveBeenCalled();
  });

  test("bookings that are not running cannot be completed or settled", async () => {
    setFindById(makeBooking({ status: "cancelled" }));
    Booking.findOneAndUpdate = jest.fn();

    await expect(bookingService.completeVisit(providerUserId, bookingId))
      .rejects.toMatchObject({ statusCode: 409, code: "COMPLETION_NOT_ALLOWED" });
    expect(Booking.findOneAndUpdate).not.toHaveBeenCalled();
    expect(balanceService.deductCommission).not.toHaveBeenCalled();
  });

  test("a visit left by the old completion step keeps its recorded end and closes the old request", async () => {
    const startedAt = new Date(Date.now() - 3 * 60 * 60 * 1000);
    const recordedEnd = new Date(startedAt.getTime() + 7 * 60 * 1000);
    const booking = makeBooking({
      visitStartedAt: startedAt,
      visitEndedAt: recordedEnd,
      completionRequest: { status: "pending", requestedAt: recordedEnd, deadlineAt: new Date() }
    });
    setFindById(booking);
    Booking.findOneAndUpdate = jest.fn(async (_filter, update) => makeBooking({ ...update.$set, completedAt: new Date() }));

    const result = await bookingService.completeVisit(providerUserId, bookingId);

    expect(result).toMatchObject({ status: "completed", actualVisitDurationSeconds: 420, alreadyCompleted: false });
    const [filter, update] = Booking.findOneAndUpdate.mock.calls[0];
    expect(filter).toEqual({ _id: bookingId, status: "in_progress", visitEndedAt: recordedEnd });
    expect(update.$set).toMatchObject({
      visitEndedAt: recordedEnd,
      actualVisitDurationSeconds: 420,
      visitReviewFlags: ["under_10_minutes"],
      "completionRequest.status": "resolved",
      "completionRequest.resolution": "approved"
    });
    expect(update.$set.visitDispute).toBeUndefined();
    expect(balanceService.deductCommission).toHaveBeenCalledTimes(1);
  });

  test("a disputed legacy completion becomes an open problem report for the admin", async () => {
    const startedAt = new Date(Date.now() - 2 * 60 * 60 * 1000);
    const recordedEnd = new Date(startedAt.getTime() + 50 * 60 * 1000);
    setFindById(makeBooking({
      visitStartedAt: startedAt,
      visitEndedAt: recordedEnd,
      completionRequest: { status: "disputed", disputeReason: "The nurse left early.", disputedAt: recordedEnd, disputedBy: patientUserId }
    }));
    Booking.findOneAndUpdate = jest.fn(async (_filter, update) => makeBooking({ ...update.$set, completedAt: new Date() }));

    await bookingService.finalizeLegacyVisit(String(bookingId));

    const [, update] = Booking.findOneAndUpdate.mock.calls[0];
    expect(update.$set.visitDispute).toMatchObject({ status: "open", reason: "The nurse left early.", reportedBy: patientUserId });
    expect(update.$set.completionMethod).toBe("system_legacy_finalize");
    expect(update.$push.statusHistory).toMatchObject({ actor: "system", actorId: null });
  });

  test("the safety close completes a forgotten visit as the system, flags it, and tells both sides", async () => {
    setFindById(makeBooking({ visitStartedAt: new Date(Date.now() - 13 * 60 * 60 * 1000) }));
    Booking.findOneAndUpdate = jest.fn(async (_filter, update) => makeBooking({ ...update.$set, completedAt: new Date() }));

    const result = await bookingService.autoCloseVisit(String(bookingId));

    const [, update] = Booking.findOneAndUpdate.mock.calls[0];
    expect(update.$set).toMatchObject({
      completionMethod: "system_auto_close",
      visitReviewFlags: ["auto_closed"],
      visitDurationReviewReason: "auto_closed",
      visitDurationReviewRequired: true
    });
    expect(update.$push.visitVerificationHistory).toMatchObject({ action: "visit_auto_closed", actorRole: "system" });
    expect(result.status).toBe("completed");
    const roles = notificationService.sendNotification.mock.calls.map(([data]) => data.role).sort();
    expect(roles).toEqual(["patient", "provider"]);
  });

  test("a visit started far from its appointment is flagged without blocking completion", async () => {
    const startedAt = new Date(Date.now() - 40 * 60 * 1000);
    setFindById(makeBooking({ visitStartedAt: startedAt, scheduledAt: new Date(startedAt.getTime() - 3 * 60 * 60 * 1000) }));
    Booking.findOneAndUpdate = jest.fn(async (_filter, update) => makeBooking({ ...update.$set, completedAt: new Date() }));

    const result = await bookingService.completeVisit(providerUserId, bookingId);

    expect(result.status).toBe("completed");
    expect(Booking.findOneAndUpdate.mock.calls[0][1].$set.visitReviewFlags).toEqual(["started_off_schedule"]);
  });

  test("patient reports are accepted only after completion and saved separately from legacy completion data", async () => {
    const updated = makeBooking({
      status: "completed",
      visitDispute: {
        status: "open",
        reason: "The service was not completed.",
        reportedAt: new Date(),
        reportedBy: patientUserId
      }
    });
    Booking.findOneAndUpdate = jest.fn().mockResolvedValue(updated);

    const result = await bookingService.reportVisitProblem(patientUserId, bookingId, "The service was not completed.");

    expect(result.visitDispute).toMatchObject({ status: "open", reportedBy: patientUserId });
    expect(Booking.findOneAndUpdate).toHaveBeenCalledWith(
      { _id: bookingId, patientUserId, status: { $in: ["completed", "rated"] }, "visitDispute.status": { $ne: "open" } },
      expect.objectContaining({
        $set: { visitDispute: expect.objectContaining({ status: "open", reason: "The service was not completed." }) },
        $push: { visitVerificationHistory: expect.objectContaining({ action: "problem_reported", actorRole: "patient" }) }
      }),
      expect.objectContaining({ returnDocument: "after", session, runValidators: true })
    );
  });

  test("admin report resolution changes audit data only and does not alter completion or settlement", async () => {
    const reviewed = makeBooking({
      status: "completed",
      paymentStatus: "paid_cash",
      completionMethod: "provider_end_visit",
      visitDispute: { status: "resolved", resolution: "resolve" }
    });
    Booking.findOneAndUpdate = jest.fn().mockResolvedValue(reviewed);

    const result = await bookingService.resolveVisitDispute({
      bookingId,
      adminId,
      decision: "resolve",
      reason: "The service record and patient report were reviewed."
    });

    expect(result).toMatchObject({ status: "completed", completionMethod: "provider_end_visit" });
    expect(Booking.findOneAndUpdate).toHaveBeenCalledWith(
      { _id: bookingId, "visitDispute.status": "open" },
      expect.objectContaining({
        $set: expect.objectContaining({
          "visitDispute.status": "resolved",
          "visitDispute.resolution": "resolve",
          "visitDispute.resolvedBy": adminId
        }),
        $push: { visitVerificationHistory: expect.objectContaining({ action: "problem_report_resolved", actorRole: "admin" }) }
      }),
      expect.objectContaining({ returnDocument: "after", session, runValidators: true })
    );
    expect(balanceService.deductCommission).not.toHaveBeenCalled();
    expect(ProviderProfile.updateOne).not.toHaveBeenCalled();
    expect(PatientProfile.updateOne).not.toHaveBeenCalled();
  });
});
