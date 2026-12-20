// Tests for booking state machine (M1.5)
const mongoose = require("mongoose");
const { Booking } = require("../../models/Booking");
const bookingService = require("../../services/booking.service");

// Mock dependencies
jest.mock("../../services/notification.service");
jest.mock("../../services/balance.service");
jest.mock("../../services/domainEvents.service", () => ({
  emit: jest.fn(),
  EVENT_TYPES: {
    BOOKING_CONFIRMED: "booking.confirmed",
    BOOKING_ON_THE_WAY: "booking.on_the_way",
    BOOKING_ARRIVED: "booking.arrived",
    BOOKING_STARTED: "booking.started",
    BOOKING_COMPLETED: "booking.completed",
    BOOKING_CANCELLED: "booking.cancelled"
  }
}));

describe("Booking State Machine - M1.5", () => {
  let mockBookingId;
  let providerUserId;
  let patientUserId;
  let mockProviderId;
  let mockPatientId;

  beforeAll(() => {
    mockBookingId = new mongoose.Types.ObjectId();
    providerUserId = new mongoose.Types.ObjectId();
    patientUserId = new mongoose.Types.ObjectId();
    mockProviderId = new mongoose.Types.ObjectId();
    mockPatientId = new mongoose.Types.ObjectId();
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe("Legal Transitions", () => {
    const legalTransitions = [
      { from: "pending_provider", to: "provider_rejected", actor: "provider" },
      { from: "confirmed", to: "provider_on_the_way", actor: "provider" },
      { from: "provider_on_the_way", to: "arrived", actor: "provider" },
    ];

    test.each(legalTransitions)(
      "should allow $from → $to transition by $actor",
      async ({ from, to, actor }) => {
        const mockBooking = {
          _id: mockBookingId,
          providerUserId,
          patientUserId,
          providerId: mockProviderId,
          patientId: mockPatientId,
          status: from,
          priceSnapshot: 150,
          statusHistory: []
        };

        const userId = actor === "provider" ? providerUserId : patientUserId;
        const role = actor;

        Booking.findById = jest.fn().mockResolvedValue(mockBooking);
        Booking.updateOne = jest.fn().mockResolvedValue({ modifiedCount: 1 });
        Booking.findById = jest.fn()
          .mockResolvedValueOnce(mockBooking) // First call in advanceBookingStatus
          .mockResolvedValueOnce({ ...mockBooking, status: to }); // After update

        // Mock balance service for completion
        if (to === "completed") {
          const balanceService = require("../../services/balance.service");
          balanceService.deductCommission = jest.fn().mockResolvedValue({});
        }

        const result = await bookingService.advanceBookingStatus(
          mockBookingId,
          to,
          userId,
          role
        );

        expect(result).toBeDefined();
        expect(Booking.updateOne).toHaveBeenCalledWith(
          { _id: mockBookingId, status: from },
          expect.objectContaining({
            $set: { status: to },
            $push: expect.objectContaining({
              statusHistory: expect.objectContaining({
                from,
                to,
                actor: role,
                actorId: userId
              })
            })
          }),
          { runValidators: true }
        );
      }
    );
  });

  describe("Illegal Transitions", () => {
    const illegalTransitions = [
      { from: "confirmed", to: "arrived", reason: "Cannot skip on_the_way" },
      { from: "cancelled", to: "confirmed", reason: "Cannot go back from terminal state" },
      { from: "provider_rejected", to: "confirmed", reason: "Cannot go back from terminal state" }
    ];

    test.each(illegalTransitions)(
      "should block $from → $to: $reason",
      async ({ from, to, reason }) => {
        const mockBooking = {
          _id: mockBookingId,
          providerUserId,
          patientUserId,
          status: from
        };

        Booking.findById = jest.fn().mockResolvedValue(mockBooking);

        await expect(
          bookingService.advanceBookingStatus(mockBookingId, to, providerUserId, "provider")
        ).rejects.toMatchObject({
          statusCode: 400,
          code: "INVALID_STATUS_TRANSITION"
        });

      }
    );
  });

  describe("Verified visit lifecycle", () => {
    test.each([
      { from: "arrived", to: "in_progress", code: "VISIT_VERIFICATION_REQUIRED" },
      { from: "in_progress", to: "completed", code: "VISIT_COMPLETION_REQUIRED" },
      { from: "completed", to: "in_progress", code: "VISIT_VERIFICATION_REQUIRED" }
    ])("generic transitions cannot bypass $to verification", async ({ to, code }) => {
      Booking.findById = jest.fn();
      await expect(
        bookingService.advanceBookingStatus(mockBookingId, to, providerUserId, "provider")
      ).rejects.toMatchObject({ statusCode: 409, code });
      expect(Booking.findById).not.toHaveBeenCalled();
    });

  });

  describe("Authorization", () => {
    it("should block patient from advancing visit status", async () => {
      const mockBooking = {
        _id: mockBookingId,
        providerUserId,
        patientUserId,
        status: "confirmed"
      };

      Booking.findById = jest.fn().mockResolvedValue(mockBooking);

      // Patient trying to advance to provider_on_the_way
      await expect(
        bookingService.advanceBookingStatus(
          mockBookingId,
          "provider_on_the_way",
          patientUserId, // Patient user ID
          "patient"
        )
      ).rejects.toMatchObject({
        statusCode: 403
      });
    });

    it("should block non-participant from modifying booking", async () => {
      const mockBooking = {
        _id: mockBookingId,
        providerUserId,
        patientUserId,
        status: "confirmed"
      };

      const randomUserId = new mongoose.Types.ObjectId(); // Not the provider or patient

      Booking.findById = jest.fn().mockResolvedValue(mockBooking);

      await expect(
        bookingService.advanceBookingStatus(
          mockBookingId,
          "provider_on_the_way",
          randomUserId,
          "provider"
        )
      ).rejects.toMatchObject({
        statusCode: 403
      });
    });

    it("should allow provider to advance visit status", async () => {
      const mockBooking = {
        _id: mockBookingId,
        providerUserId,
        patientUserId,
        providerId: mockProviderId,
        patientId: mockPatientId,
        status: "confirmed",
        priceSnapshot: 150
      };

      Booking.findById = jest.fn()
        .mockResolvedValueOnce(mockBooking)
        .mockResolvedValueOnce({ ...mockBooking, status: "provider_on_the_way" });
      Booking.updateOne = jest.fn().mockResolvedValue({ modifiedCount: 1 });

      const result = await bookingService.advanceBookingStatus(
        mockBookingId,
        "provider_on_the_way",
        providerUserId,
        "provider"
      );

      expect(result).toBeDefined();
      expect(result.status).toBe("provider_on_the_way");
    });
  });

  describe("Conditional Updates (Race Detection)", () => {
    it("should detect status change during transition", async () => {
      const mockBooking = {
        _id: mockBookingId,
        providerUserId,
        patientUserId,
        status: "confirmed"
      };

      Booking.findById = jest.fn().mockResolvedValue(mockBooking);
      
      // Simulate concurrent modification: updateOne fails (modifiedCount = 0)
      Booking.updateOne = jest.fn().mockResolvedValue({ modifiedCount: 0 });

      await expect(
        bookingService.advanceBookingStatus(
          mockBookingId,
          "provider_on_the_way",
          providerUserId,
          "provider"
        )
      ).rejects.toMatchObject({
        statusCode: 409,
        code: "STATUS_CHANGED"
      });
    });

    it("should use WHERE status = currentStatus in update", async () => {
      const mockBooking = {
        _id: mockBookingId,
        providerUserId,
        patientUserId,
        providerId: mockProviderId,
        patientId: mockPatientId,
        status: "confirmed",
        priceSnapshot: 150
      };

      Booking.findById = jest.fn()
        .mockResolvedValueOnce(mockBooking)
        .mockResolvedValueOnce({ ...mockBooking, status: "provider_on_the_way" });
      Booking.updateOne = jest.fn().mockResolvedValue({ modifiedCount: 1 });

      await bookingService.advanceBookingStatus(
        mockBookingId,
        "provider_on_the_way",
        providerUserId,
        "provider"
      );

      // Verify conditional update query
      expect(Booking.updateOne).toHaveBeenCalledWith(
        { _id: mockBookingId, status: "confirmed" }, // WHERE status = currentStatus
        expect.any(Object),
        { runValidators: true }
      );
    });
  });

  describe("History Tracking", () => {
    it("should append status history entry on transition", async () => {
      const mockBooking = {
        _id: mockBookingId,
        providerUserId,
        patientUserId,
        providerId: mockProviderId,
        patientId: mockPatientId,
        status: "confirmed",
        priceSnapshot: 150,
        statusHistory: []
      };

      Booking.findById = jest.fn()
        .mockResolvedValueOnce(mockBooking)
        .mockResolvedValueOnce({ ...mockBooking, status: "provider_on_the_way" });
      Booking.updateOne = jest.fn().mockResolvedValue({ modifiedCount: 1 });

      await bookingService.advanceBookingStatus(
        mockBookingId,
        "provider_on_the_way",
        providerUserId,
        "provider"
      );

      expect(Booking.updateOne).toHaveBeenCalledWith(
        expect.any(Object),
        expect.objectContaining({
          $push: {
            statusHistory: expect.objectContaining({
              from: "confirmed",
              to: "provider_on_the_way",
              actor: "provider",
              actorId: providerUserId,
              timestamp: expect.any(Date)
            })
          }
        }),
        { runValidators: true }
      );
    });
  });

  describe("Completion Side Effects", () => {
    it("does not settle a booking through the generic provider status transition", async () => {
      const balanceService = require("../../services/balance.service");
      await expect(
        bookingService.advanceBookingStatus(mockBookingId, "completed", providerUserId, "provider")
      ).rejects.toMatchObject({ statusCode: 409, code: "VISIT_COMPLETION_REQUIRED" });
      expect(balanceService.deductCommission).not.toHaveBeenCalled();
    });
  });
});
