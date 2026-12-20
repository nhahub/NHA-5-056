// Patients for the admin panel: a list, a detail, the private medical section (its own permission, every read
// audited), a medical review, and switching the account off or back on. Never the full address, the phone only
// masked, and never the bucket key of the photo.

const PatientProfile = require('../models/patientProfileModel');
const PatientVerification = require('../models/patientVerificationModel');
const User = require('../models/userModel');
const AppError = require('../utils/appError');
const paginate = require('../utils/paginate');
const maskPhone = require('../utils/maskPhone');
const { patientSearchFilter } = require('../utils/patientSearch');
const auditService = require('./auditService');
const r2Service = require('./r2.service');
const { CARE_NEEDS } = require('../constants/careNeeds');
const { medicalContent, medicalDigest } = require('../utils/medicalDigest');

const NEED_NAMES = new Map(CARE_NEEDS.map((need) => [need.code, need]));

const LIST_FIELDS = 'userId fullName displayName gender location.governorate identityStatus createdAt';
const populateUser = { path: 'userId', select: 'phone isActive' };

// The account part of a patient: masked phone and whether it can sign in
const userOf = (profile) =>
  profile.userId ? { phoneMasked: maskPhone(profile.userId.phone), isActive: profile.userId.isActive } : null;

const listItem = (profile) => ({
  id: profile._id,
  fullName: profile.fullName || null,
  // the name the patient chose for the site; fullName is the verified one (ID card)
  displayName: profile.displayName || null,
  gender: profile.gender || null,
  governorate: profile.location?.governorate || null,
  identityStatus: profile.identityStatus,
  createdAt: profile.createdAt,
  user: userOf(profile),
});

// GET /patients?identityStatus=none|pending|verified|rejected|all&page=&limit=   (newest first)
exports.list = async (query) => {
  const { page, limit, skip } = paginate(query);
  const identityStatus = query.identityStatus ?? 'all';
  const filter = identityStatus === 'all' ? {} : { identityStatus };
  const searchFilter = await patientSearchFilter(query.search);
  if (searchFilter) Object.assign(filter, searchFilter);

  const [profiles, total] = await Promise.all([
    PatientProfile.find(filter)
      .select(`${LIST_FIELDS} +photoKey`)
      .sort({ createdAt: -1, _id: -1 })
      .skip(skip)
      .limit(limit)
      .populate(populateUser)
      .lean(),
    PatientProfile.countDocuments(filter),
  ]);
  return { patients: await Promise.all(profiles.map(async profile=>({...listItem(profile),photoUrl:await photoOf(profile)}))), total, page };
};

// A short-lived link to the patient's photo (the Admin only reads R2)
async function photoOf(profile) {
  if (!profile.photoKey) return null;
  try {
    return (await r2Service.resolveDocumentUrl(profile.photoKey, 'photo.webp'))?.url || null;
  } catch {
    return null;
  }
}

// GET /patients/:id   the list fields plus birth date, area, photo, language, emergency contact (masked) and the
// last 5 identity submissions. The medical section is a separate read (GET /patients/:id/medical).
exports.detail = async (id, { canSeeMedical = false } = {}) => {
  const profile = await PatientProfile.findById(id)
    .select(`${LIST_FIELDS} dateOfBirth location.area location.city photoUrl +photoKey preferredLanguage emergencyContact healthInfo.updatedAt`)
    .populate(populateUser)
    .lean();
  if (!profile) throw new AppError('No patient found with that ID', 404);

  const verifications = await PatientVerification.find({ patientId: profile._id })
    .select('status createdAt reviewedAt reviewedBy')
    .populate({ path: 'reviewedBy', select: 'name email role', options: { includeInactive: true } })
    .sort({ createdAt: -1, _id: -1 })
    .limit(5)
    .lean();

  return {
    ...listItem(profile),
    dateOfBirth: profile.dateOfBirth || null,
    location: { governorate: profile.location?.governorate || null, area: profile.location?.area || profile.location?.city || null },
    photoUrl: await photoOf(profile),
    preferredLanguage: profile.preferredLanguage || null,
    emergencyContact: profile.emergencyContact?.name
      ? { name: profile.emergencyContact.name, relation: profile.emergencyContact.relation || null, phoneMasked: maskPhone(profile.emergencyContact.phone) }
      : null,
    medical: { provided: Boolean(profile.healthInfo?.updatedAt), updatedAt: profile.healthInfo?.updatedAt || null, canView: canSeeMedical },
    verifications: verifications.map((item) => ({
      id: item._id,
      status: item.status,
      createdAt: item.createdAt,
      reviewedAt: item.reviewedAt || null,
      reviewedBy: item.reviewedBy || null,
    })),
  };
};

// ---------- medical (staff with the 'medical' permission only) ----------

function shapeMedical(info = {}) {
  const content = medicalContent(info);
  const reviewed = Boolean(info.review?.digest) && info.review.digest === medicalDigest(info);
  return {
    ...content,
    careNeeds: content.careNeeds.map((code) => NEED_NAMES.get(code) || { code, nameAr: code, nameEn: code }),
    shareWithProviders: info.shareWithProviders !== false,
    updatedAt: info.updatedAt || null,
    source: reviewed ? 'reviewed' : 'patient',
    review: info.review?.digest
      ? { at: info.review.at || null, byName: info.review.byName || null, note: info.review.note || null, current: reviewed }
      : null,
  };
}

// GET /patients/:id/medical   every read is written to the audit log
exports.medical = async (ctx, id) => {
  const profile = await PatientProfile.findById(id).select('+healthInfo fullName').lean();
  if (!profile) throw new AppError('No patient found with that ID', 404);
  await auditService.record(ctx, 'patient.medical_viewed', { target: profile._id, targetModel: 'PatientProfile' });
  return { provided: Boolean(profile.healthInfo?.updatedAt), medical: profile.healthInfo ? shapeMedical(profile.healthInfo) : null };
};

// POST /patients/:id/medical/review { note }   vouches for the content as it is now (its digest)
exports.reviewMedical = async (ctx, id, { note } = {}) => {
  const text = typeof note === 'string' ? note.trim() : '';
  if (text.length > 500) throw new AppError('The note must be at most 500 characters', 400);
  const profile = await PatientProfile.findById(id).select('+healthInfo').lean();
  if (!profile) throw new AppError('No patient found with that ID', 404);
  if (!profile.healthInfo?.updatedAt) throw new AppError('This patient has not added medical information yet', 409);
  const digest = medicalDigest(profile.healthInfo);
  // only when the content is still what the admin read (compare the stored update time)
  const result = await PatientProfile.updateOne(
    { _id: profile._id, 'healthInfo.updatedAt': profile.healthInfo.updatedAt },
    { $set: { 'healthInfo.review': { digest, at: new Date(), byStaffId: ctx.staff._id, byName: ctx.staff.name, note: text || undefined } } }
  );
  if (!result.matchedCount) throw new AppError('The patient changed their medical information. Reload and review it again', 409);
  await auditService.record(ctx, 'patient.medical_reviewed', { target: profile._id, targetModel: 'PatientProfile' });
  return exports.medical(ctx, id);
};

// ---------- account ----------

// PATCH /patients/:id/account { active, reason }   sign-in off (suspended) or back on. The Client API checks
// isActive on every request, so a suspension ends the patient's sessions at once.
exports.setAccountActive = async (ctx, id, { active, reason } = {}) => {
  if (typeof active !== 'boolean') throw new AppError('active must be true or false', 400);
  const text = typeof reason === 'string' ? reason.trim() : '';
  if (text.length < 5 || text.length > 500) throw new AppError('Write the reason (5 to 500 characters)', 400);
  const profile = await PatientProfile.findById(id).select('userId').lean();
  if (!profile) throw new AppError('No patient found with that ID', 404);
  const user = await User.findById(profile.userId).select('isActive role').lean();
  if (!user || user.role !== 'patient') throw new AppError('This patient has no account to change', 404);
  if (user.isActive === active) throw new AppError(active ? 'This account is already active' : 'This account is already suspended', 409);
  await User.updateOne({ _id: user._id, role: 'patient' }, { $set: { isActive: active } });
  await auditService.record(ctx, active ? 'patient.account_reactivated' : 'patient.account_suspended', {
    target: profile._id,
    targetModel: 'PatientProfile',
    meta: { reason: text, status: active ? 'active' : 'suspended' },
  });
  return exports.detail(id);
};
