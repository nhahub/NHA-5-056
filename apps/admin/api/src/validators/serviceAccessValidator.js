// Request checks for /service-accesses and /service-cards: list filters, the exam of a service, the checklist,
// and the rejection and revocation reasons. Checks that need the stored exam (how many checklist items, the old
// values of an edited exam) are in serviceAccessService.js.

const AppError = require('../utils/appError');
const pick = require('../utils/pick');
const { isId } = require('../utils/objectId');
const { validate, readReason } = require('./common');
const { readSchedule, SERVICE_EXAM_RULES } = require('./assessmentValidator');
const { ACCESS_STATUSES, SERVICE_STATUSES } = require('../constants');

const SCHEDULE_FIELDS = ['examType', 'scheduledAt', 'meetingUrl', 'location', 'description'];

const checkIds = (query, ...names) => {
  names.forEach((name) => {
    if (query[name] !== undefined && !isId(query[name])) throw new AppError(`${name} must be a valid id`, 400);
  });
};

// GET /service-accesses?status=open (requested + in_assessment, default) | <one status> | all &catalogId=&providerId=
exports.list = validate((req) => {
  const status = req.query.status ?? 'open';
  if (!['open', 'all', ...ACCESS_STATUSES].includes(status)) {
    throw new AppError(`status must be open, all or one of: ${ACCESS_STATUSES.join(', ')}`, 400);
  }
  checkIds(req.query, 'catalogId', 'providerId');
});

// POST /service-accesses/:id/exams   { examType, scheduledAt, meetingUrl | location, description }
exports.scheduleExam = validate((req) => {
  req.body = readSchedule(req.body, 'examType', 'practical exam', {}, SERVICE_EXAM_RULES);
});

// PATCH /service-accesses/:id/exams/:examId   any of the schedule fields (checked against the stored exam later)
exports.updateExam = validate((req) => {
  const body = pick(req.body, ...SCHEDULE_FIELDS);
  if (!Object.keys(body).length) throw new AppError(`Send at least one of: ${SCHEDULE_FIELDS.join(', ')}`, 400);
  req.body = body;
});

// PATCH /service-accesses/:id/exams/:examId/complete   { checklist: [true, false, ...], notes? }
exports.completeExam = validate((req) => {
  const { checklist, notes } = req.body;
  if (!Array.isArray(checklist) || !checklist.every((value) => typeof value === 'boolean')) {
    throw new AppError('checklist must be a list of true / false, one for each checklist item of the exam', 400);
  }
  if (notes !== undefined && (typeof notes !== 'string' || notes.length > 2000)) {
    throw new AppError('notes must be text, up to 2000 characters', 400);
  }
  req.body = { checklist, notes };
});

// PATCH /service-accesses/:id/reject   { rejectionReason } (the provider reads it)
exports.reject = validate((req) => {
  req.body = { rejectionReason: readReason(req.body.rejectionReason) };
});

// PATCH /service-accesses/:id/revoke   { revocationReason, currentPassword } (the password is checked before this)
exports.revoke = validate((req) => {
  req.body = { revocationReason: readReason(req.body.revocationReason, 'revocationReason') };
});

// GET /service-cards?status=draft|published|unpublished|all&catalogId=&providerId=
exports.listCards = validate((req) => {
  const status = req.query.status ?? 'all';
  if (status !== 'all' && !SERVICE_STATUSES.includes(status)) {
    throw new AppError(`status must be all or one of: ${SERVICE_STATUSES.join(', ')}`, 400);
  }
  checkIds(req.query, 'catalogId', 'providerId');
});
