const PatientProfile = require("../models/PatientProfile");
const PatientVerification = require("../models/PatientVerification");
const User = require("../models/User");
const { UserDocument } = require("../models/UserDocument");
const { PATIENT_DOCUMENTS_CONFIG } = require("../config/documentRequirements");
const patientProfiles = require("../services/patientProfile.service");

/**
 * Calculate patient profile completeness and eligibility
 */
const evaluatePatientCompleteness = async (profile, userId) => {
  const missingFields = [];
  if (!profile.fullName || !profile.fullName.trim()) missingFields.push("fullName");
  if (!profile.dateOfBirth) missingFields.push("dateOfBirth");
  if (!profile.gender) missingFields.push("gender");
  if (!profile.location || !profile.location.governorate) missingFields.push("governorate");
  if (!profile.location || !profile.location.city) missingFields.push("city");

  const totalRequired = 5;
  const filledCount = totalRequired - missingFields.length;
  const completeness = Math.round((filledCount / totalRequired) * 100);

  // Identity verification check
  const isIdentityVerified = profile.identityStatus === "verified";

  // Check required documents (if any)
  const requiredPatientRules = PATIENT_DOCUMENTS_CONFIG.filter((r) => r.required);
  const activeDocs = await UserDocument.find({
    userId,
    isActiveVersion: true,
    status: "approved"
  });
  const approvedTypes = new Set(activeDocs.map((d) => d.documentType));
  const hasRequiredDocs = requiredPatientRules.every((r) => approvedTypes.has(r.type));

  const bookingEligible = missingFields.length === 0 && (isIdentityVerified || hasRequiredDocs);

  return {
    completeness,
    missingFields,
    identityStatus: profile.identityStatus || "none",
    bookingEligible
  };
};

// The profile answer: the shaped profile, the private medical section (the patient's own), how complete it is, and
// the booking gate the request screens already read (completeness, missingFields, identityStatus, bookingEligible)
const profileAnswer = async (user) => {
  const data = await patientProfiles.readProfile(user);
  const evaluation = await evaluatePatientCompleteness({ ...data.profile, location: data.profile.location }, user._id);
  return { ...data, profile: { ...data.profile, _id: data.profile.id }, ...evaluation };
};

/**
 * GET /api/patient/profile
 */
const getPatientProfile = async (req, res, next) => {
  try {
    res.set("Cache-Control", "private, no-store");
    res.status(200).json({ success: true, data: await profileAnswer(req.user) });
  } catch (error) {
    next(error);
  }
};

/**
 * PATCH /api/patient/profile
 * Personal details, address, language and emergency contact (validated; name and birth date lock after verification)
 */
const updatePatientProfile = async (req, res, next) => {
  try {
    await patientProfiles.updatePersonal(req.user, req.body);
    res.set("Cache-Control", "private, no-store");
    res.status(200).json({ success: true, message: "Patient profile updated successfully.", data: await profileAnswer(req.user) });
  } catch (error) {
    next(error);
  }
};

/**
 * PUT /api/patient/profile/medical
 * The private medical section, replaced as a whole
 */
const updatePatientMedical = async (req, res, next) => {
  try {
    await patientProfiles.updateMedical(req.user, req.body);
    res.set("Cache-Control", "private, no-store");
    res.status(200).json({ success: true, message: "Medical information saved.", data: await profileAnswer(req.user) });
  } catch (error) {
    next(error);
  }
};

/**
 * POST /api/patient/profile/photo   (multipart "photo": JPEG, PNG or WebP up to 5 MB)
 * DELETE /api/patient/profile/photo
 */
const uploadPatientPhoto = async (req, res, next) => {
  try {
    await patientProfiles.uploadPhoto(req.user, req.file);
    res.status(200).json({ success: true, message: "Profile photo updated.", data: await profileAnswer(req.user) });
  } catch (error) {
    next(error);
  }
};

const removePatientPhoto = async (req, res, next) => {
  try {
    await patientProfiles.removePhoto(req.user);
    res.status(200).json({ success: true, message: "Profile photo removed.", data: await profileAnswer(req.user) });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/patient/verification
 * Return current status and past submissions
 */
const getPatientVerifications = async (req, res, next) => {
  try {
    const { page = 1, limit = 10 } = req.query;
    const skip = (Math.max(1, parseInt(page, 10)) - 1) * parseInt(limit, 10);

    const submissions = await PatientVerification.find({ patientUserId: req.user.id })
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(parseInt(limit, 10));

    const total = await PatientVerification.countDocuments({ patientUserId: req.user.id });

    const profile = await PatientProfile.findOne({ userId: req.user.id });

    res.status(200).json({
      success: true,
      data: {
        currentStatus: profile ? profile.identityStatus : "none",
        // the admin's decision time is reviewedAt (Admin API); decidedAt is the older Client name for it
        submissions: submissions.map((item) => {
          const plain = item.toObject();
          return { ...plain, reviewedAt: plain.reviewedAt || plain.decidedAt || null };
        }),
        pagination: {
          total,
          page: parseInt(page, 10),
          limit: parseInt(limit, 10),
          pages: Math.ceil(total / parseInt(limit, 10))
        }
      }
    });
  } catch (error) {
    next(error);
  }
};

/**
 * POST /api/patient/verification
 * Submit identity verification (idDocumentId, selfieDocumentId)
 */
const submitPatientVerification = async (req, res, next) => {
  try {
    const { idDocumentId, selfieDocumentId } = req.body;
    
    if (!idDocumentId || !selfieDocumentId) {
      const error = new Error("Both idDocumentId and selfieDocumentId are required.");
      error.statusCode = 400;
      throw error;
    }

    const profile = await PatientProfile.findOne({ userId: req.user.id });
    if (!profile || !profile.fullName || !profile.dateOfBirth) {
      return res.status(400).json({
        success: false,
        code: "PROFILE_INCOMPLETE",
        message: "fullName and dateOfBirth must be completed on your profile before submitting verification."
      });
    }

    if (profile.identityStatus === "verified") {
      return res.status(400).json({
        success: false,
        code: "ALREADY_VERIFIED",
        message: "Your identity is already verified."
      });
    }

    const pending = await PatientVerification.findOne({
      patientUserId: req.user.id,
      status: "pending"
    });

    if (pending) {
      return res.status(409).json({
        success: false,
        code: "PENDING_EXISTS",
        message: "You already have a verification submission pending review."
      });
    }

    // Fetch the actual document records to get R2 storage keys
    const [idDoc, selfieDoc] = await Promise.all([
      UserDocument.findOne({ _id: idDocumentId, userId: req.user.id }),
      UserDocument.findOne({ _id: selfieDocumentId, userId: req.user.id })
    ]);

    if (!idDoc) {
      return res.status(404).json({
        success: false,
        code: "ID_DOCUMENT_NOT_FOUND",
        message: "The specified ID document was not found."
      });
    }

    if (!selfieDoc) {
      return res.status(404).json({
        success: false,
        code: "SELFIE_NOT_FOUND",
        message: "The specified selfie document was not found."
      });
    }

    // The admin reviews exactly these two: a photo of the national ID and a selfie (an image, never a PDF)
    if (!["national_id_front", "national_id_back"].includes(idDoc.documentType)) {
      return res.status(400).json({
        success: false,
        code: "INVALID_ID_DOCUMENT",
        message: "The ID document must be a photo of your national ID."
      });
    }
    if (selfieDoc.documentType !== "profile_photo" || !/^image\//.test(selfieDoc.mimeType || "")) {
      return res.status(400).json({
        success: false,
        code: "INVALID_SELFIE",
        message: "The selfie must be a photo of your face."
      });
    }

    // Verify documents are stored in R2
    if (idDoc.storageProvider !== "r2" || !idDoc.storageKey) {
      return res.status(400).json({
        success: false,
        code: "INVALID_STORAGE",
        message: "ID document must be stored in cloud storage."
      });
    }

    if (selfieDoc.storageProvider !== "r2" || !selfieDoc.storageKey) {
      return res.status(400).json({
        success: false,
        code: "INVALID_STORAGE",
        message: "Selfie must be stored in cloud storage."
      });
    }

    const submission = await PatientVerification.create({
      patientId: profile._id,
      patientUserId: req.user.id,
      idDocumentId,
      selfieDocumentId,
      idDocumentKey: idDoc.storageKey,
      selfieKey: selfieDoc.storageKey,
      status: "pending",
      submittedAt: new Date()
    });

    profile.identityStatus = "pending";
    await profile.save();

    res.status(201).json({
      success: true,
      message: "Identity verification submitted successfully.",
      data: submission
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getPatientProfile,
  updatePatientProfile,
  updatePatientMedical,
  uploadPatientPhoto,
  removePatientPhoto,
  getPatientVerifications,
  submitPatientVerification
};
