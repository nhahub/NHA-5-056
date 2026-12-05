// CRITICAL CONCURRENCY TEST: Atomic Selection (M1.4)
// This test verifies that exactly ONE booking is created even when 10+ providers
// try to select the same request simultaneously
const mongoose = require("mongoose");
const { PatientRequest } = require("../../models/PatientRequest");
const { Offer } = require("../../models/Offer");
const { Booking } = require("../../models/Booking");
const ProviderProfile = require("../../models/ProviderProfile");
const PatientProfile = require("../../models/PatientProfile");
const ServiceCatalog = require("../../models/ServiceCatalog");
const marketplaceService = require("../../services/marketplace.service");

// Mock dependencies
jest.mock("../../services/notification.service");
jest.mock("../../services/chat.service", () => ({
  ensureConversation: jest.fn().mockResolvedValue({})
}));
jest.mock("../../services/domainEvents.service", () => ({
  emit: jest.fn(),
  EVENT_TYPES: { BOOKING_CREATED: "booking.created" }
}));

describe("Atomic Selection Concurrency Test - M1.4 🔴 CRITICAL", () => {
  let mockRequestId;
  let mockCatalogId;
  let patientUserId;
  let mockPatientId;
  let mockOffers;
  let mockProviders;

  beforeAll(async () => {
    // Setup IDs
    mockRequestId = new mongoose.Types.ObjectId();
    mockCatalogId = new mongoose.Types.ObjectId();
    patientUserId = new mongoose.Types.ObjectId();
    mockPatientId = new mongoose.Types.ObjectId();

    // Create 10 mock offers
    mockOffers = Array.from({ length: 10 }, (_, i) => ({
      _id: new mongoose.Types.ObjectId(),
      requestId: mockRequestId,
      providerId: new mongoose.Types.ObjectId(),
      providerUserId: new mongoose.Types.ObjectId(),
      price: 150 + i * 10,
      availableAt: new Date(Date.now() + 3 * 60 * 60 * 1000),
      durationMinutes: 60,
      status: "sent"
    }));

    mockProviders = mockOffers.map((offer, i) => ({
      _id: offer.providerId,
      userId: offer.providerUserId,
      fullName: `Provider ${i + 1}`,
      isApproved: true
    }));
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe("10+ Parallel Selections on Same Request", () => {
    it("should create exactly 1 booking with 1 accepted offer", async () => {
      // Mock initial request state (open)
      const mockRequest = {
        _id: mockRequestId,
        patientUserId,
        catalogId: mockCatalogId,
        status: "open",
        address: { governorate: "Cairo", city: "Cairo", street: "Street 1" },
        currency: "EGP",
        offersCount: 10
      };

      let requestUpdateCount = 0;
      let winningOfferId = null;

      // Mock PatientRequest.findOne (called in transaction)
      PatientRequest.findOne = jest.fn((query) => {
        return {
          session: jest.fn().mockResolvedValue(mockRequest)
        };
      });

      // Mock PatientRequest.updateOne (conditional update)
      PatientRequest.updateOne = jest.fn((query, update) => {
        return {
          session: jest.fn().mockResolvedValue(() => {
            // First call wins (modifies 1 doc), subsequent calls fail (modify 0 docs)
            if (requestUpdateCount === 0 && query.status === "open") {
              requestUpdateCount++;
              winningOfferId = update.$set.assignedOfferId;
              return { modifiedCount: 1 };
            }
            return { modifiedCount: 0 }; // Race lost
          })()
        };
      });

      // Mock Offer.findOne (find selected offer)
      Offer.findOne = jest.fn((query) => {
        const offer = mockOffers.find(o => String(o._id) === String(query._id));
        return {
          session: jest.fn().mockResolvedValue(offer)
        };
      });

      // Mock Offer.updateOne (update selected offer)
      let offerUpdateCount = 0;
      Offer.updateOne = jest.fn((query) => {
        return {
          session: jest.fn().mockResolvedValue(() => {
            if (offerUpdateCount === 0 && query.status === "sent") {
              offerUpdateCount++;
              return { modifiedCount: 1 };
            }
            return { modifiedCount: 0 };
          })()
        };
      });

      // Mock Offer.updateMany (close other offers)
      Offer.updateMany = jest.fn(() => {
        return {
          session: jest.fn().mockResolvedValue({ modifiedCount: 9 })
        };
      });

      // Mock profiles and catalog
      ProviderProfile.findById = jest.fn((id) => {
        return {
          session: jest.fn().mockResolvedValue(
            mockProviders.find(p => String(p._id) === String(id))
          )
        };
      });

      PatientProfile.findOne = jest.fn(() => {
        return {
          session: jest.fn().mockResolvedValue({
            _id: mockPatientId,
            userId: patientUserId,
            fullName: "Test Patient"
          })
        };
      });

      ServiceCatalog.findById = jest.fn(() => {
        return {
          session: jest.fn().mockResolvedValue({
            _id: mockCatalogId,
            code: "nursing",
            nameAr: "تمريض",
            nameEn: "Nursing"
          })
        };
      });

      // Mock Booking.create
      let bookingCreateCount = 0;
      Booking.create = jest.fn((bookingData, options) => {
        bookingCreateCount++;
        return Promise.resolve([{
          _id: new mongoose.Types.ObjectId(),
          ...bookingData[0],
          status: "confirmed"
        }]);
      });

      // Mock mongoose session
      const mockSession = {
        startTransaction: jest.fn().mockResolvedValue(),
        commitTransaction: jest.fn().mockResolvedValue(),
        abortTransaction: jest.fn().mockResolvedValue(),
        endSession: jest.fn().mockResolvedValue()
      };

      mongoose.startSession = jest.fn().mockResolvedValue(mockSession);

      // Execute: 10 parallel selections on the same request
      const selectionPromises = mockOffers.map((offer) =>
        marketplaceService.selectOffer(mockRequestId, offer._id, patientUserId)
          .catch(error => error) // Catch errors to track them
      );

      const results = await Promise.all(selectionPromises);

      // Verify results
      const successResults = results.filter(r => r && r.booking);
      const errorResults = results.filter(r => r instanceof Error);

      console.log("Selection Results:", {
        total: results.length,
        successful: successResults.length,
        errors: errorResults.length,
        errorCodes: errorResults.map(e => e.code)
      });

      // CRITICAL ASSERTIONS
      expect(successResults.length).toBe(1); // Exactly ONE winner
      expect(errorResults.length).toBe(9); // Nine losers

      // All errors should be CONCURRENT_MODIFICATION (409)
      errorResults.forEach(error => {
        expect(error.statusCode).toBe(409);
        expect(error.code).toBe("CONCURRENT_MODIFICATION");
      });

      // Exactly 1 booking created
      expect(bookingCreateCount).toBe(1);

      // Exactly 1 request update succeeded
      expect(requestUpdateCount).toBe(1);

      // Exactly 1 offer update succeeded
      expect(offerUpdateCount).toBe(1);
    });

    it("should handle idempotent selection (repeat same selection)", async () => {
      const mockRequest = {
        _id: mockRequestId,
        patientUserId,
        status: "assigned", // Already assigned
        assignedOfferId: mockOffers[0]._id,
        assignedBookingId: new mongoose.Types.ObjectId()
      };

      PatientRequest.findOne = jest.fn(() => {
        return {
          session: jest.fn().mockResolvedValue(mockRequest)
        };
      });

      const mockSession = {
        startTransaction: jest.fn().mockResolvedValue(),
        commitTransaction: jest.fn().mockResolvedValue(),
        abortTransaction: jest.fn().mockResolvedValue(),
        endSession: jest.fn().mockResolvedValue()
      };

      mongoose.startSession = jest.fn().mockResolvedValue(mockSession);

      // Try to select again
      await expect(
        marketplaceService.selectOffer(mockRequestId, mockOffers[0]._id, patientUserId)
      ).rejects.toMatchObject({
        statusCode: 409,
        code: "REQUEST_NOT_OPEN"
      });

      expect(mockSession.abortTransaction).toHaveBeenCalled();
    });
  });

  describe("Stale Data Detection", () => {
    it("should detect when request status changed during transaction", async () => {
      let callCount = 0;

      const mockRequest = {
        _id: mockRequestId,
        patientUserId,
        status: "open"
      };

      PatientRequest.findOne = jest.fn(() => {
        return {
          session: jest.fn().mockResolvedValue(mockRequest)
        };
      });

      // Simulate status changed between read and update
      PatientRequest.updateOne = jest.fn(() => {
        return {
          session: jest.fn().mockResolvedValue({
            modifiedCount: 0 // Status changed, update failed
          })
        };
      });

      const mockSession = {
        startTransaction: jest.fn().mockResolvedValue(),
        commitTransaction: jest.fn().mockResolvedValue(),
        abortTransaction: jest.fn().mockResolvedValue(),
        endSession: jest.fn().mockResolvedValue()
      };

      mongoose.startSession = jest.fn().mockResolvedValue(mockSession);

      await expect(
        marketplaceService.selectOffer(mockRequestId, mockOffers[0]._id, patientUserId)
      ).rejects.toMatchObject({
        statusCode: 409,
        code: "CONCURRENT_MODIFICATION"
      });

      expect(mockSession.abortTransaction).toHaveBeenCalled();
    });
  });

  describe("Transaction Rollback on Failure", () => {
    it("should rollback all changes when booking creation fails", async () => {
      const mockRequest = {
        _id: mockRequestId,
        patientUserId,
        catalogId: mockCatalogId,
        status: "open"
      };

      const mockOffer = mockOffers[0];

      PatientRequest.findOne = jest.fn(() => {
        return { session: jest.fn().mockResolvedValue(mockRequest) };
      });

      PatientRequest.updateOne = jest.fn(() => {
        return { session: jest.fn().mockResolvedValue({ modifiedCount: 1 }) };
      });

      Offer.findOne = jest.fn(() => {
        return { session: jest.fn().mockResolvedValue(mockOffer) };
      });

      Offer.updateOne = jest.fn(() => {
        return { session: jest.fn().mockResolvedValue({ modifiedCount: 1 }) };
      });

      Offer.updateMany = jest.fn(() => {
        return { session: jest.fn().mockResolvedValue({ modifiedCount: 9 }) };
      });

      // Mock profiles load failure
      ProviderProfile.findById = jest.fn(() => {
        return { session: jest.fn().mockResolvedValue(null) }; // Provider not found
      });

      PatientProfile.findOne = jest.fn(() => {
        return { session: jest.fn().mockResolvedValue(null) }; // Patient not found
      });

      ServiceCatalog.findById = jest.fn(() => {
        return { session: jest.fn().mockResolvedValue(null) }; // Catalog not found
      });

      const mockSession = {
        startTransaction: jest.fn().mockResolvedValue(),
        commitTransaction: jest.fn().mockResolvedValue(),
        abortTransaction: jest.fn().mockResolvedValue(),
        endSession: jest.fn().mockResolvedValue()
      };

      mongoose.startSession = jest.fn().mockResolvedValue(mockSession);

      await expect(
        marketplaceService.selectOffer(mockRequestId, mockOffer._id, patientUserId)
      ).rejects.toMatchObject({
        statusCode: 500,
        code: "DATA_LOAD_FAILED"
      });

      // Transaction should be aborted
      expect(mockSession.abortTransaction).toHaveBeenCalled();
      expect(mockSession.commitTransaction).not.toHaveBeenCalled();
    });
  });
});
