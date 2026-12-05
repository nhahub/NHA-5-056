// Patients for the admin panel (Step 12C): a read-only list and a detail. Never the health information
// (healthInfo is select:false and never asked for), never the full address, and the phone only masked.

const PatientProfile = require('../models/patientProfileModel');
const PatientVerification = require('../models/patientVerificationModel');
const AppError = require('../utils/appError');
const paginate = require('../utils/paginate');
const maskPhone = require('../utils/maskPhone');
const { patientSearchFilter } = require('../utils/patientSearch');

const LIST_FIELDS = 'userId fullName gender location.governorate identityStatus createdAt';
const populateUser = { path: 'userId', select: 'phone isActive' };

// The account part of a patient: masked phone and whether it can sign in
const userOf = (profile) =>
  profile.userId ? { phoneMasked: maskPhone(profile.userId.phone), isActive: profile.userId.isActive } : null;

const listItem = (profile) => ({
  id: profile._id,
  fullName: profile.fullName || null,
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
      .select(LIST_FIELDS)
      .sort({ createdAt: -1, _id: -1 })
      .skip(skip)
      .limit(limit)
      .populate(populateUser)
      .lean(),
    PatientProfile.countDocuments(filter),
  ]);
  return { patients: profiles.map(listItem), total, page };
};

// GET /patients/:id   the list fields plus dateOfBirth, governorate and area, and the last 5 submissions
exports.detail = async (id) => {
  const profile = await PatientProfile.findById(id)
    .select(`${LIST_FIELDS} dateOfBirth location.area`)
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
    location: { governorate: profile.location?.governorate || null, area: profile.location?.area || null },
    verifications: verifications.map((item) => ({
      id: item._id,
      status: item.status,
      createdAt: item.createdAt,
      reviewedAt: item.reviewedAt || null,
      reviewedBy: item.reviewedBy || null,
    })),
  };
};
