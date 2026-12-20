const { httpError } = require('../utils/httpError');
function identityChanged(profile, fields) {
  return (fields.fullName !== undefined && fields.fullName !== profile.fullName) ||
    (fields.dateOfBirth !== undefined && new Date(fields.dateOfBirth).getTime() !== new Date(profile.dateOfBirth).getTime());
}
async function identityWriteGuard(profile, fields) {
  if (!identityChanged(profile, fields)) return null;
  if (profile.identityStatus === 'verified' || (profile.identityStatus === 'pending' && await require('../models/PatientVerification').exists({ patientId: profile._id, status: 'pending' }))) {
    throw httpError(409, 'Identity details are locked during review or after approval.', 'PROFILE_LOCKED');
  }
  return {
    identityStatus: !profile.identityStatus || profile.identityStatus === 'none' ? { $in: ['none', null] } : profile.identityStatus,
    verificationRevision: profile.verificationRevision ? profile.verificationRevision : { $in: [0, null] }
  };
}
module.exports = { identityChanged, identityWriteGuard };
