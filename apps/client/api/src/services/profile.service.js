const PatientProfile = require("../models/PatientProfile");
const ProviderProfile = require("../models/ProviderProfile");
const Profession = require("../models/Profession");
const User = require("../models/User");
const { ProviderVerification } = require("../models/ProviderVerification");
const { DocumentAuditLog } = require("../models/DocumentAuditLog");

/**
 * Seed initial active professions if not existing (e.g. Nurse, Physical Therapist)
 */
const seedInitialProfessions = async () => {
  // code/nameAr/nameEn/requiredDocumentTypes are the shared contract fields (SCHEMA.md 4.10) the Admin API shows
  // for the same "professions" documents.
  const initialProfessions = [
    {
      name: "Nurse",
      description: "Registered or licensed nurse providing care",
      isActive: true,
      code: "nurse",
      nameAr: "ممرض",
      nameEn: "Nurse",
      requiredDocumentTypes: ["national_id", "license", "syndicate_card"]
    },
    {
      name: "Physical Therapist",
      description: "Licensed physical therapy specialist",
      isActive: true,
      code: "physiotherapist",
      nameAr: "أخصائي علاج طبيعي",
      nameEn: "Physical Therapist",
      requiredDocumentTypes: ["national_id", "degree", "license", "syndicate_card"]
    }
  ];

  // v3: provider types belong to the Admin API (npm run seed:professions there). The Client only fills an EMPTY
  // database for local development, so it can never create a duplicate of a type the admin already made.
  if (await Profession.estimatedDocumentCount()) return;
  for (const prof of initialProfessions) {
    await Profession.updateOne({ code: prof.code }, { $setOnInsert: { ...prof, status: "active", visibleInRegistration: true } }, { upsert: true });
  }
};

/**
 * Get all active professions
 */
// v3: the provider types the admin made active and visible during registration, in the admin's order.
// name/description stay for the v2 screens; the v3 fields drive the dynamic registration form.
const getActiveProfessions = async () => {
  const rows = await Profession.find(Profession.registrationFilter()).sort({ displayOrder: 1, nameEn: 1 }).lean();
  return rows.map((p) => ({
    _id: p._id,
    id: p._id,
    code: p.code || null,
    name: p.nameEn || p.name,
    nameAr: p.nameAr || p.name,
    nameEn: p.nameEn || p.name,
    description: p.shortDescriptionEn || p.description || null,
    descriptionAr: p.shortDescriptionAr || p.descriptionAr || null,
    mainCategoryAr: p.mainCategoryAr || null,
    mainCategoryEn: p.mainCategoryEn || null,
    icon: p.icon || null,
    qualifications: p.qualifications || null,
    documentRequirements: (p.documentRequirements || []).map((d) => ({ key: d.key, nameAr: d.nameAr, nameEn: d.nameEn, required: d.required !== false })),
    interviewRequired: p.verification?.interviewRequired !== false
  }));
};

/**
 * Create or complete Patient Profile
 */
const upsertPatientProfile = async (userId, profileData) => {
  const user = await User.findById(userId);
  if (!user) {
    const error = new Error("User not found.");
    error.statusCode = 404;
    throw error;
  }

  if (user.role !== "patient") {
    const error = new Error("User role is not patient.");
    error.statusCode = 403;
    throw error;
  }

  const { fullName, dateOfBirth, gender, location, healthInfo } = profileData;
  const existingProfile = await PatientProfile.findOne({ userId });

  if (!existingProfile && (!fullName || typeof fullName !== "string" || !fullName.trim())) {
    const error = new Error("Full name is required.");
    error.statusCode = 400;
    throw error;
  }

  const updateFields = {};
  if (fullName) updateFields.fullName = fullName.trim();
  if (dateOfBirth) updateFields.dateOfBirth = new Date(dateOfBirth);
  if (gender) updateFields.gender = gender;
  if (location) updateFields.location = location;
  if (healthInfo) updateFields.healthInfo = healthInfo;

  if (!existingProfile) {
    try { return await PatientProfile.create({ ...updateFields, userId, identityStatus: "none" }); }
    catch (error) {
      if (error.code === 11000) throw require("../utils/httpError").httpError(409, "Profile already created. Refresh and try again.", "VERIFICATION_CHANGED");
      throw error;
    }
  }
  const guard = await require("./patientIdentityFields").identityWriteGuard(existingProfile, updateFields);
  if (existingProfile && !guard) { delete updateFields.fullName; delete updateFields.dateOfBirth; }
  const profile = await PatientProfile.findOneAndUpdate(
    { userId, ...(guard || {}) },
    {
      $set: updateFields,
      $setOnInsert: { userId, identityStatus: "none" }
    },
    { upsert: false, returnDocument: "after", runValidators: true }
  );
  if (!profile) throw require("../utils/httpError").httpError(409, "Identity state changed. Refresh and try again.", "VERIFICATION_CHANGED");

  return profile;
};

/**
 * Create or complete Provider Profile
 */
const upsertProviderProfile = async (userId, profileData) => {
  const user = await User.findById(userId);
  if (!user) {
    const error = new Error("User not found.");
    error.statusCode = 404;
    throw error;
  }

  if (user.role !== "provider") {
    const error = new Error("User role is not provider.");
    error.statusCode = 403;
    throw error;
  }

  const {
    fullName,
    professionId,
    bio,
    yearsOfExperience,
    education,
    certifications,
    serviceArea,
    availability,
    baseLocation
  } = profileData;

  // Check if profile already exists
  const existingProfile = await ProviderProfile.findOne({ userId });

  // The name is checked against the ID card: it locks once the application goes to review, and after approval
  if (existingProfile && fullName !== undefined && String(fullName ?? "").trim() !== String(existingProfile.fullName ?? "").trim()) {
    const reviewing = existingProfile.isApproved || await require("../models/ProviderApplication").exists({
      providerId: existingProfile._id,
      status: { $in: ["submitted", "under_review", "interview_required", "approved"] }
    });
    if (reviewing) throw require("../utils/httpError").httpError(400, "Your name is locked to match your verified ID.", "PROFILE_LOCKED", { field: "fullName" });
  }

  // Security Check: If the provider is already approved, prevent silent unvetted modification of core credentials
  // Changing professionId or education requires administrative re-verification
  if (existingProfile && existingProfile.isApproved) {
    const isChangingProfession = professionId && existingProfile.professionId && professionId.toString() !== existingProfile.professionId.toString();
    const normalizedEducation = (items) => (Array.isArray(items) ? items : []).map(item => ({
      degree: String(item?.degree || "").trim(), institution: String(item?.institution || "").trim(),
      graduationYear: item?.graduationYear == null || item.graduationYear === "" ? null : Number(item.graduationYear)
    }));
    const isChangingEducation = Array.isArray(education) && JSON.stringify(normalizedEducation(education)) !== JSON.stringify(normalizedEducation(existingProfile.education));

    if (isChangingProfession || isChangingEducation) {
      // Automatically reset isApproved and flag verification stages for re-verification
      existingProfile.isApproved = false;
      await existingProfile.save();

      // Reset verification stages
      await ProviderVerification.findOneAndUpdate(
        { providerId: existingProfile._id },
        {
          $set: {
            overallStatus: "in_progress",
            "licenseVerification.status": "requires_action",
            "licenseVerification.reviewNotes": "Re-verification required: Provider updated core professional credentials/education."
          }
        }
      );

      // Audit log the status transition
      await DocumentAuditLog.create({
        targetType: "application",
        targetId: existingProfile._id,
        userId: user._id,
        action: "verification_stage_updated",
        previousStatus: "approved",
        newStatus: "requires_action",
        actorType: "system",
        actorId: "system_credential_monitor",
        reason: "Core professional credentials modified by provider; approval status revoked pending administrative re-verification."
      });
    }
  }

  // If new profile or updating professionId, validate profession
  let targetProfessionId = professionId || (existingProfile ? existingProfile.professionId : null);

  let professionDoc = null;
  const changingProfession =
    targetProfessionId && (!existingProfile || String(targetProfessionId) !== String(existingProfile.professionId));
  if (changingProfession) {
    // v3: a NEW choice must be a provider type the admin made active and visible during registration.
    // Keeping the type you registered with always works, even if the admin deactivated it later.
    professionDoc = await Profession.findOne({
      _id: targetProfessionId,
      ...Profession.registrationFilter()
    });

    if (!professionDoc) {
      const error = new Error("This provider type is not available for registration.");
      error.statusCode = 400;
      throw error;
    }
  } else if (!existingProfile) {
    const error = new Error("Profession ID is required.");
    error.statusCode = 400;
    throw error;
  }

  if (!existingProfile && (!fullName || typeof fullName !== "string" || !fullName.trim())) {
    const error = new Error("Full name is required.");
    error.statusCode = 400;
    throw error;
  }

  const updateFields = {};
  if (fullName) updateFields.fullName = fullName.trim();
  if (professionDoc) updateFields.professionId = professionDoc._id;
  if (bio !== undefined) updateFields.bio = bio;
  if (yearsOfExperience !== undefined) updateFields.yearsOfExperience = yearsOfExperience;
  if (education !== undefined) updateFields.education = education;
  if (certifications !== undefined) updateFields.certifications = certifications;
  if (serviceArea !== undefined) updateFields.serviceArea = serviceArea;
  if (availability !== undefined) updateFields.availability = availability;
  if (baseLocation && baseLocation.type === "Point" && Array.isArray(baseLocation.coordinates) && baseLocation.coordinates.length === 2) {
    updateFields.baseLocation = baseLocation;
  }

  const profile = await ProviderProfile.findOneAndUpdate(
    { userId },
    {
      $set: updateFields,
      $setOnInsert: { userId, isApproved: false }
    },
    { upsert: true, returnDocument: "after", runValidators: true }
  ).populate("professionId", "name nameAr nameEn description descriptionAr");

  return profile;
};

/**
 * Get profile for authenticated user
 */
const getProfileByUserId = async (user) => {
  if (user.role === "patient") {
    const profile = await PatientProfile.findOne({ userId: user._id });
    return {
      role: "patient",
      user: {
        id: user._id,
        email: user.email,
        emailVerified: user.emailVerified
      },
      profile
    };
  } else if (user.role === "provider") {
    const profile = await ProviderProfile.findOne({ userId: user._id }).populate("professionId", "name nameAr nameEn description descriptionAr");
    return {
      role: "provider",
      user: {
        id: user._id,
        email: user.email,
        emailVerified: user.emailVerified,
        phone: user.phone || null,
        phoneVerified: user.phoneVerified === true
      },
      profile
    };
  } else {
    const error = new Error("Unknown user role.");
    error.statusCode = 400;
    throw error;
  }
};

/**
 * Update current profile (handles both roles safely based on req.user)
 */
const updateProfile = async (user, profileData) => {
  if (user.role === "patient") {
    return upsertPatientProfile(user._id, profileData);
  } else if (user.role === "provider") {
    return upsertProviderProfile(user._id, profileData);
  } else {
    const error = new Error("Invalid user role.");
    error.statusCode = 400;
    throw error;
  }
};

module.exports = {
  seedInitialProfessions,
  getActiveProfessions,
  upsertPatientProfile,
  upsertProviderProfile,
  getProfileByUserId,
  updateProfile
};
