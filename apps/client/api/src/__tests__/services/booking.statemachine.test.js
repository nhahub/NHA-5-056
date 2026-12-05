// Tests for booking state machine (M1.5)
const mongoose = require("mongoose");
const { Booking } = require("../../models/Booking");
const ProviderProfile = require("../../models/ProviderProfile");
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
      { from: "pending_provider", to: "confirmed", actor: "provider" },
      { from: "pending_provider", to: "provider_rejected", actor: "provider" },
      { from: "pending_provider", to: "cancelled", actor: "patient" },
      { from: "confirmed", to: "provider_on_the_way", actor: "provider" },
      { from: "confirmed", to: "cancelled", actor: "provider" },
      { from: "provider_on_the_way", to: "arrived", actor: "provider" },
      { from: "provider_on_the_way", to: "cancelled", actor: "provider" },
      { from: "arrived", to: "in_progress", actor: "provider" },
      { from: "arrived", to: "cancelled", actor: "provider" },
      { from: "in_progress", to: "completed", actor: "provider" },
      { from: "in_progress", to: "cancelled", actor: "provider" }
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
          })
        );
      }
    );
  });

  describe("Illegal Transitions", () => {
    const illegalTransitions = [
      { from: "pending_provider", to: "in_progress", reason: "Cannot skip confirmation" },
      { from: "confirmed", to: "arrived", reason: "Cannot skip on_the_way" },
      { from: "confirmed", to: "in_progress", reason: "Cannot skip intermediate states" },
      { from: "confirmed", to: "completed", reason: "Cannot skip all visit states" },
      { from: "provider_on_the_way", to: "in_progress", reason: "Cannot skip arrived" },
      { from: "provider_on_the_way", to: "completed", reason: "Cannot skip arrived and in_progress" },
      { from: "arrived", to: "completed", reason: "Cannot skip in_progress" },
      { from: "completed", to: "in_progress", reason: "Cannot go back from terminal state" },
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
        expect.any(Object)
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
        })
      );
    });
  });

  describe("Completion Side Effects", () => {
    it("should set completedAt and deduct commission on completion", async () => {
      const mockBooking = {
        _id: mockBookingId,
        providerUserId,
        patientUserId,
        providerId: mockProviderId,
        patientId: mockPatientId,
        status: "in_progress",
        priceSnapshot: 150,
        commissionAmountSnapshot: 22.5,
        save: jest.fn().mockResolvedValue(true)
      };

      Booking.findById = jest.fn()
        .mockResolvedValueOnce(mockBooking)
        .mockResolvedValueOnce({ ...mockBooking, status: "completed", completedAt: new Date() });
      Booking.updateOne = jest.fn().mockResolvedValue({ modifiedCount: 1 });

      const balanceService = require("../../services/balance.service");
      balanceService.deductCommission = jest.fn().mockResolvedValue({});

      const domainEvents = require("../../services/domainEvents.service");

      await bookingService.advanceBookingStatus(
        mockBookingId,
        "completed",
        providerUserId,
        "provider"
      );

      // Should deduct commission
      expect(balanceService.deductCommission).toHaveBeenCalledWith({
        providerId: mockProviderId,
        amount: 22.5,
        bookingId: mockBookingId
      });

      // Should emit domain event
      expect(domainEvents.emit).toHaveBeenCalledWith(
        domainEvents.EVENT_TYPES.BOOKING_COMPLETED,
        expect.objectContaining({
          bookingId: mockBookingId,
          commissionAmount: 22.5,
          status: "completed"
        })
      );
    });
  });
});
