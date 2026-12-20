// Request checks for /patient-verifications and /patients: the list filters and the rejection reason.

const AppError = require('../utils/appError');
const { validate, readReason, readSearch } = require('./common');
const { VERIFICATION_STATUSES, IDENTITY_STATUSES } = require('../constants');

// GET /patient-verifications?status=pending (default) | verified | rejected | all
exports.listVerifications = validate((req) => {
  const status = req.query.status ?? 'pending';
  if (status !== 'all' && !VERIFICATION_STATUSES.includes(status)) {
    throw new AppError(`status must be ${VERIFICATION_STATUSES.join(', ')} or all`, 400);
  }
  req.query.search = readSearch(req.query.search);
});

// PATCH /patient-verifications/:id/reject   { rejectionReason }: 5 to 500 characters (the patient will read it)
exports.reject = validate((req) => {
  req.body = { rejectionReason: readReason(req.body.rejectionReason), keepSlots: require('../services/patientEvidenceReuse').validateSelection(req.body.keepSlots) };
});

// GET /patients?identityStatus=all (default) | none | pending | verified | rejected
exports.listPatients = validate((req) => {
  const identityStatus = req.query.identityStatus ?? 'all';
  if (identityStatus !== 'all' && !IDENTITY_STATUSES.includes(identityStatus)) {
    throw new AppError(`identityStatus must be all or one of: ${IDENTITY_STATUSES.join(', ')}`, 400);
  }
  req.query.search = readSearch(req.query.search);
});
