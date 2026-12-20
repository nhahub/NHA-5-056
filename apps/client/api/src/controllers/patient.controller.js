const PatientProfile = require("../models/PatientProfile");
const PatientVerification = require("../models/PatientVerification");
const { UserDocument } = require("../models/UserDocument");
const patientProfiles = require("../services/patientProfile.service");
const { evaluatePatientEligibility, effectiveVerificationStatus, draftFromDocuments } = require("../services/patientVerificationPolicy");
const { pageOf } = require("../utils/httpError");
const verificationSubmission = require("../services/patientVerificationSubmission.service");

// The profile answer: the shaped profile, the private medical section (the patient's own), how complete it is, and
// the booking gate the request screens already read (completeness, missingFields, identityStatus, bookingEligible)
const profileAnswer = async (user) => {
  const data = await patientProfiles.readProfile(user);
  const evaluation = evaluatePatientEligibility(data.profile);
  if (evaluation.identityStatus === "pending") {
    const filter = { patientId: data.profile.id };
    const [pending, latest] = await Promise.all([
      PatientVerification.exists({ ...filter, status: "pending" }),
      PatientVerification.findOne(filter).sort({ createdAt: -1, _id: -1 }).select("status").lean(),
    ]);
    evaluation.identityStatus = effectiveVerificationStatus(evaluation.identityStatus, pending, latest);
  }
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
    const { page, limit, skip } = pageOf({ limit: 10, ...req.query });
    const profile = await PatientProfile.findOne({ userId: req.user.id });
    const filter = profile ? { patientId: profile._id } : { patientUserId: req.user.id };
    const [submissions, total, pending, latest] = await Promise.all([
      PatientVerification.find(filter).sort({ createdAt: -1, _id: -1 }).skip(skip).limit(limit),
      PatientVerification.countDocuments(filter),
      PatientVerification.exists({ ...filter, status: "pending" }),
      PatientVerification.findOne(filter).sort({ createdAt: -1, _id: -1 }).lean(),
    ]);
    const currentStatus = effectiveVerificationStatus(profile?.identityStatus, pending, latest);
    const documents = ["none", "rejected"].includes(currentStatus) ? await UserDocument.find({
      userId: req.user.id, isActiveVersion: true, storageProvider: "r2", serviceAccessId: null, serviceCatalogId: null,
      documentType: { $in: ["national_id_front", "national_id_back", "profile_photo"] },
    }).sort({ uploadedAt: -1, _id: -1 }).lean() : [];
    const draft = draftFromDocuments(documents, latest, profile);
    res.set("Cache-Control", "private, no-store");

    res.status(200).json({
      success: true,
      data: {
        currentStatus,
        // The opt-in advisory (consent checkbox) exists only when the automatic checks are optional; required checks
        // run on every upload without asking.
        aiAvailable: !require('../verification-ai/gate').required() && require('../verification-ai/contract').enabled(),
        backRequired: require('../services/patientVerificationPolicy').backRequired(),
        captureRequired: require("../services/patientCapturePolicy").cameraRequired(),
        draft,
        // the admin's decision time is reviewedAt (Admin API); decidedAt is the older Client name for it
        submissions: submissions.map((item) => {
          const plain = item.toObject();
          return { _id: plain._id, status: plain.status, rejectionReason: plain.rejectionReason, submittedAt: plain.submittedAt, createdAt: plain.createdAt, reviewedAt: plain.reviewedAt || plain.decidedAt || null };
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
    const data = await verificationSubmission.submitPatientVerification(req.user.id, req.body);
    res.set("Cache-Control", "private, no-store");
    res.status(201).json({ success: true, message: "Identity verification submitted successfully.", data });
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
