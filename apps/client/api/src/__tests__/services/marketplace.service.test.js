// Tests for marketplace.service.js (M1.2 - M1.4)
const mongoose = require("mongoose");
const { PatientRequest } = require("../../models/PatientRequest");
const { Offer } = require("../../models/Offer");
const { Booking } = require("../../models/Booking");
const ProviderProfile = require("../../models/ProviderProfile");
const PatientProfile = require("../../models/PatientProfile");
const ServiceCatalog = require("../../models/ServiceCatalog");
const { ServiceAccess } = require("../../models/ServiceAccess");
const marketplaceService = require("../../services/marketplace.service");

// Mock dependencies
jest.mock("../../services/notification.service");
jest.mock("../../services/chat.service");
jest.mock("../../services/domainEvents.service");

describe("Marketplace Service - M1.2, M1.3, M1.4", () => {
  let mockProviderId;
  let mockPatientId;
  let mockCatalogId;
  let mockRequestId;
  let mockOfferId;
  let providerUserId;
  let patientUserId;

  beforeAll(() => {
    mockProviderId = new mongoose.Types.ObjectId();
    mockPatientId = new mongoose.Types.ObjectId();
    mockCatalogId = new mongoose.Types.ObjectId();
    mockRequestId = new mongoose.Types.ObjectId();
    mockOfferId = new mongoose.Types.ObjectId();
    providerUserId = new mongoose.Types.ObjectId();
    patientUserId = new mongoose.Types.ObjectId();
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe("checkProviderEligibility", () => {
    it("should pass for approved provider with authorized service", async () => {
      ProviderProfile.findOne = jest.fn().mockReturnValue({
        lean: jest.fn().mockResolvedValue({
          _id: mockProviderId,
          userId: providerUserId,
          isApproved: true
        })
      });

      ServiceAccess.findOne = jest.fn().mockReturnValue({
        lean: jest.fn().mockResolvedValue({
          providerId: mockProviderId,
          catalogId: mockCatalogId,
          status: "approved"
        })
      });

      const result = await marketplaceService.checkProviderEligibility(
        providerUserId,
        mockCatalogId
      );

      expect(result.provider).toBeDefined();
      expect(result.serviceAccess).toBeDefined();
    });

    it("should throw PROVIDER_NOT_APPROVED for unapproved provider", async () => {
      ProviderProfile.findOne = jest.fn().mockReturnValue({
        lean: jest.fn().mockResolvedValue({
          _id: mockProviderId,
          userId: providerUserId,
          isApproved: false
        })
      });

      await expect(
        marketplaceService.checkProviderEligibility(providerUserId, mockCatalogId)
      ).rejects.toMatchObject({
        statusCode: 403,
        code: "PROVIDER_NOT_APPROVED"
      });
    });

    it("should throw SERVICE_NOT_AUTHORIZED when provider not authorized", async () => {
      ProviderProfile.findOne = jest.fn().mockReturnValue({
        lean: jest.fn().mockResolvedValue({
          _id: mockProviderId,
          userId: providerUserId,
          isApproved: true
        })
      });

      ServiceAccess.findOne = jest.fn().mockReturnValue({
        lean: jest.fn().mockResolvedValue(null) // No access
      });

      await expect(
        marketplaceService.checkProviderEligibility(providerUserId, mockCatalogId)
      ).rejects.toMatchObject({
        statusCode: 403,
        code: "SERVICE_NOT_AUTHORIZED"
      });
    });
  });

  describe("applyToRequest", () => {
    it("should create offer and increment offersCount", async () => {
      const mockRequest = {
        _id: mockRequestId,
        catalogId: mockCatalogId,
        status: "open",
        expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
        preferredTime: {
          from: new Date(Date.now() + 3 * 60 * 60 * 1000),
          to: new Date(Date.now() + 24 * 60 * 60 * 1000)
        },
        offersCount: 0
      };

      const mockProvider = {
        _id: mockProviderId,
        userId: providerUserId,
        isApproved: true
      };

      PatientRequest.findById = jest.fn().mockResolvedValue(mockRequest);
      ProviderProfile.findOne = jest.fn().mockReturnValue({
        lean: jest.fn().mockResolvedValue(mockProvider)
      });
      ServiceAccess.findOne = jest.fn().mockReturnValue({
        lean: jest.fn().mockResolvedValue({
          providerId: mockProviderId,
          catalogId: mockCatalogId,
          status: "approved"
        })
      });
      Offer.findOne = jest.fn().mockResolvedValue(null); // No existing offer
      Offer.create = jest.fn().mockResolvedValue({
        _id: mockOfferId,
        requestId: mockRequestId,
        providerId: mockProviderId,
        status: "sent",
        price: 150
      });
      PatientRequest.updateOne = jest.fn().mockResolvedValue({ modifiedCount: 1 });

      const offerData = {
        price: 150,
        availableAt: new Date(Date.now() + 4 * 60 * 60 * 1000),
        durationMinutes: 60,
        message: "I can help"
      };

      const result = await marketplaceService.applyToRequest(
        mockRequestId,
        providerUserId,
        offerData
      );

      expect(result.offer).toBeDefined();
      expect(Offer.create).toHaveBeenCalled();
      expect(PatientRequest.updateOne).toHaveBeenCalledWith(
        { _id: mockRequestId },
        { $inc: { offersCount: 1 } }
      );
    });

    it("should throw APPLICATION_ALREADY_EXISTS for duplicate application", async () => {
      const mockRequest = {
        _id: mockRequestId,
        catalogId: mockCatalogId,
        status: "open",
        expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000)
      };

      PatientRequest.findById = jest.fn().mockResolvedValue(mockRequest);
      ProviderProfile.findOne = jest.fn().mockReturnValue({
        lean: jest.fn().mockResolvedValue({
          _id: mockProviderId,
          userId: providerUserId,
          isApproved: true
        })
      });
      ServiceAccess.findOne = jest.fn().mockReturnValue({
        lean: jest.fn().mockResolvedValue({ status: "approved" })
      });
      Offer.findOne = jest.fn().mockResolvedValue({
        _id: mockOfferId,
        requestId: mockRequestId,
        providerId: mockProviderId
      }); // Existing offer

      const offerData = {
        price: 150,
        availableAt: new Date(Date.now() + 4 * 60 * 60 * 1000),
        durationMinutes: 60
      };

      await expect(
        marketplaceService.applyToRequest(mockRequestId, providerUserId, offerData)
      ).rejects.toMatchObject({
        statusCode: 409,
        code: "APPLICATION_ALREADY_EXISTS"
      });
    });

    it("should throw REQUEST_NOT_OPEN for non-open request", async () => {
      const mockRequest = {
        _id: mockRequestId,
        catalogId: mockCatalogId,
        status: "assigned", // Not open
        expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000)
      };

      PatientRequest.findById = jest.fn().mockResolvedValue(mockRequest);
      ProviderProfile.findOne = jest.fn().mockReturnValue({
        lean: jest.fn().mockResolvedValue({
          _id: mockProviderId,
          userId: providerUserId,
          isApproved: true
        })
      });
      ServiceAccess.findOne = jest.fn().mockReturnValue({
        lean: jest.fn().mockResolvedValue({ status: "approved" })
      });
      Offer.findOne = jest.fn().mockResolvedValue(null);

      const offerData = {
        price: 150,
        availableAt: new Date(Date.now() + 4 * 60 * 60 * 1000),
        durationMinutes: 60
      };

      await expect(
        marketplaceService.applyToRequest(mockRequestId, providerUserId, offerData)
      ).rejects.toMatchObject({
        statusCode: 400,
        code: "REQUEST_NOT_OPEN"
      });
    });
  });

  describe("getRequestOffers - Privacy & Performance", () => {
    it("should return offers with provider profiles (no N+1)", async () => {
      const mockRequest = {
        _id: mockRequestId,
        patientUserId,
        status: "open",
        offersCount: 2
      };

      const mockOffers = [
        {
          _id: new mongoose.Types.ObjectId(),
          requestId: mockRequestId,
          providerId: mockProviderId,
          price: 150,
          status: "sent"
        },
        {
          _id: new mongoose.Types.ObjectId(),
          requestId: mockRequestId,
          providerId: new mongoose.Types.ObjectId(),
          price: 180,
          status: "sent"
        }
      ];

      const mockProviders = [
        {
          _id: mockProviderId,
          fullName: "Dr. Ahmed",
          photoUrl: "photo.jpg",
          yearsOfExperience: 5,
          ratingAvg: 4.5,
          ratingCount: 10,
          // Should NOT include phone, email, documents
          phone: "1234567890",
          email: "test@example.com"
        }
      ];

      PatientRequest.findOne = jest.fn().mockReturnValue({
        lean: jest.fn().mockResolvedValue(mockRequest)
      });
      Offer.find = jest.fn().mockReturnValue({
        sort: jest.fn().mockReturnValue({
          lean: jest.fn().mockResolvedValue(mockOffers)
        })
      });
      ProviderProfile.find = jest.fn().mockReturnValue({
        select: jest.fn().mockReturnValue({
          lean: jest.fn().mockResolvedValue(mockProviders)
        })
      });

      const result = await marketplaceService.getRequestOffers(mockRequestId, patientUserId);

      expect(result.offers).toHaveLength(2);
      expect(result.offers[0].provider).toBeDefined();
      expect(result.offers[0].provider.fullName).toBe("Dr. Ahmed");
      
      // Privacy check: NO phone, email, documents
      expect(result.offers[0].provider.phone).toBeUndefined();
      expect(result.offers[0].provider.email).toBeUndefined();
      expect(result.offers[0].provider.documents).toBeUndefined();

      // Performance check: Called once for all providers (no N+1)
      expect(ProviderProfile.find).toHaveBeenCalledTimes(1);
    });

    it("should throw 404 for non-owner", async () => {
      PatientRequest.findOne = jest.fn().mockReturnValue({
        lean: jest.fn().mockResolvedValue(null) // Not found
      });

      await expect(
        marketplaceService.getRequestOffers(mockRequestId, new mongoose.Types.ObjectId())
      ).rejects.toMatchObject({
        statusCode: 404,
        code: "NOT_FOUND"
      });
    });
  });
});
