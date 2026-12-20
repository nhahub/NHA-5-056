// Tests for request.service.js (M1.1)
const mongoose = require("mongoose");
const { PatientRequest } = require("../../models/PatientRequest");
const PatientProfile = require("../../models/PatientProfile");
const ServiceCatalog = require("../../models/ServiceCatalog");
const { UserDocument } = require("../../models/UserDocument");
const requestService = require("../../services/request.service");

// Mock dependencies
jest.mock("../../services/notification.service");

describe("Request Service - M1.1", () => {
  let mockPatientId;
  let mockCatalogId;
  let mockUserId;

  beforeAll(() => {
    mockPatientId = new mongoose.Types.ObjectId();
    mockCatalogId = new mongoose.Types.ObjectId();
    mockUserId = new mongoose.Types.ObjectId();
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe("checkPatientEligibility", () => {
    it("should pass for verified patient with complete profile", async () => {
      // Mock PatientProfile
      PatientProfile.findOne = jest.fn().mockImplementation(() => ({ lean: async () => ({
        userId: mockUserId,
        fullName: "Test Patient",
        dateOfBirth: new Date("1990-01-01"),
        gender: "male",
        location: { governorate: "Cairo", city: "Cairo" },
        identityStatus: "verified"
      }) }));

      const result = await requestService.checkPatientEligibility(mockUserId);

      expect(result.eligible).toBe(true);
      expect(result.profile).toBeDefined();
    });

    it("should throw PROFILE_INCOMPLETE for missing required fields", async () => {
      PatientProfile.findOne = jest.fn().mockImplementation(() => ({ lean: async () => ({
        userId: mockUserId,
        fullName: "Test Patient",
        // Missing dateOfBirth, gender, location
        identityStatus: "pending"
      }) }));

      await expect(requestService.checkPatientEligibility(mockUserId))
        .rejects
        .toMatchObject({
          statusCode: 400,
          code: "PROFILE_INCOMPLETE"
        });
    });

    it("should throw PATIENT_NOT_VERIFIED when identity unverified and no approved docs", async () => {
      PatientProfile.findOne = jest.fn().mockImplementation(() => ({ lean: async () => ({
        userId: mockUserId,
        fullName: "Test Patient",
        dateOfBirth: new Date("1990-01-01"),
        gender: "male",
        location: { governorate: "Cairo", city: "Cairo" },
        identityStatus: "pending" // Not verified
      }) }));

      UserDocument.find = jest.fn().mockResolvedValue([]); // No approved docs

      await expect(requestService.checkPatientEligibility(mockUserId))
        .rejects
        .toMatchObject({
          statusCode: 400,
          code: "PATIENT_NOT_VERIFIED"
        });
    });

    it("should reject when identity unverified even if required docs approved", async () => {
      PatientProfile.findOne = jest.fn().mockImplementation(() => ({ lean: async () => ({
        userId: mockUserId,
        fullName: "Test Patient",
        dateOfBirth: new Date("1990-01-01"),
        gender: "male",
        location: { governorate: "Cairo", city: "Cairo" },
        identityStatus: "pending"
      }) }));

      // Mock approved required documents
      UserDocument.find = jest.fn().mockResolvedValue([
        { documentType: "national_id_front", status: "approved", isActiveVersion: true },
        { documentType: "profile_photo", status: "approved", isActiveVersion: true }
      ]);

      await expect(requestService.checkPatientEligibility(mockUserId)).rejects.toMatchObject({ code: "PATIENT_NOT_VERIFIED" });
    });
  });

  describe("validateRequestData", () => {
    let mockCatalog;

    beforeEach(() => {
      mockCatalog = {
        _id: mockCatalogId,
        code: "nursing",
        pricing: { minPrice: 100, currency: "EGP" },
        coverage: { governorates: ["Cairo", "Giza"] }
      };
    });

    it("should pass with valid data", () => {
      const requestData = {
        description: "Need nursing care at home",
        address: {
          governorate: "Cairo",
          city: "Cairo",
          street: "Street 1"
        },
        preferredTime: {
          from: new Date(Date.now() + 3 * 60 * 60 * 1000) // 3 hours from now
        },
        budget: 150
      };

      expect(() => requestService.validateRequestData(mockCatalog, requestData))
        .not.toThrow();
    });

    it("should throw INVALID_DESCRIPTION for short description", () => {
      const requestData = {
        description: "Short",
        address: { governorate: "Cairo", city: "Cairo", street: "Street 1" },
        preferredTime: { from: new Date(Date.now() + 3 * 60 * 60 * 1000) }
      };

      expect(() => requestService.validateRequestData(mockCatalog, requestData))
        .toThrow(/at least 10 characters/);
    });

    it("should throw GOVERNORATE_NOT_COVERED for unsupported area", () => {
      const requestData = {
        description: "Need nursing care at home",
        address: { governorate: "Aswan", city: "Aswan", street: "Street 1" },
        preferredTime: { from: new Date(Date.now() + 3 * 60 * 60 * 1000) }
      };

      expect(() => requestService.validateRequestData(mockCatalog, requestData))
        .toThrow(/not available in your governorate/);
    });

    it("should throw TIME_TOO_SOON for time less than 2h away", () => {
      const requestData = {
        description: "Need nursing care at home",
        address: { governorate: "Cairo", city: "Cairo", street: "Street 1" },
        preferredTime: {
          from: new Date(Date.now() + 1 * 60 * 60 * 1000) // 1 hour (too soon)
        }
      };

      expect(() => requestService.validateRequestData(mockCatalog, requestData))
        .toThrow(/at least 2 hours from now/);
    });

    it("should throw BUDGET_TOO_LOW when budget below min price", () => {
      const requestData = {
        description: "Need nursing care at home",
        address: { governorate: "Cairo", city: "Cairo", street: "Street 1" },
        preferredTime: { from: new Date(Date.now() + 3 * 60 * 60 * 1000) },
        budget: 50 // Below minPrice of 100
      };

      expect(() => requestService.validateRequestData(mockCatalog, requestData))
        .toThrow(/at least 100 EGP/);
    });
  });

  describe("createServiceRequest", () => {
    it("should create request with valid data", async () => {
      const mockProfile = {
        _id: mockPatientId,
        userId: mockUserId,
        fullName: "Test Patient",
        dateOfBirth: new Date("1990-01-01"),
        gender: "male",
        location: { governorate: "Cairo", city: "Cairo" },
        identityStatus: "verified"
      };

      const mockCatalog = {
        _id: mockCatalogId,
        code: "nursing",
        nameAr: "تمريض منزلي",
        nameEn: "Home Nursing",
        pricing: { minPrice: 100, currency: "EGP" },
        coverage: { governorates: ["Cairo", "Giza"] },
        publicationStatus: "published",
        moderationStatus: "approved"
      };

      PatientProfile.findOne = jest.fn().mockResolvedValue(mockProfile);
      ServiceCatalog.findById = jest.fn().mockReturnValue({
        lean: jest.fn().mockResolvedValue(mockCatalog)
      });
      ServiceCatalog.isLiveOf = jest.fn().mockReturnValue(true);
      ServiceCatalog.minPriceOf = jest.fn().mockReturnValue(100);

      const mockRequest = {
        _id: new mongoose.Types.ObjectId(),
        patientId: mockPatientId,
        patientUserId: mockUserId,
        catalogId: mockCatalogId,
        description: "Need nursing care at home",
        status: "open",
        offersCount: 0
      };

      PatientRequest.create = jest.fn().mockResolvedValue(mockRequest);

      const requestData = {
        catalogId: mockCatalogId,
        description: "Need nursing care at home",
        address: {
          governorate: "Cairo",
          city: "Cairo",
          street: "Street 1"
        },
        preferredTime: {
          from: new Date(Date.now() + 3 * 60 * 60 * 1000)
        },
        budget: 150
      };

      const result = await requestService.createServiceRequest(mockUserId, requestData);

      expect(result.request).toBeDefined();
      expect(result.service).toBeDefined();
      expect(PatientRequest.create).toHaveBeenCalled();
    });
  });
});
