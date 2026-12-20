// Request checks for /service-applications (v3 provider service applications). The rules that need the application
// itself (which status allows which action) are in services/serviceApplicationService.js.
const AppError = require('../utils/appError');
const { isId } = require('../utils/objectId');
const { validate, readReason, readSearch } = require('./common');
const f = require('./fields');
const { ACCESS_STATUSES } = require('../constants');

const LIST_STATUS_ALIASES = ['needs_scheduling', 'scheduled', 'completed'];
const DOC_STATUS_FILTERS = [
  'all',
  'missing',
  'pending',
  'pending_review',
  'accepted',
  'approved',
  'rejected',
  'replacement_required',
  'resubmitted',
  'resubmitted_pending_review',
];

// GET /service-applications?status=open|all|<status>&docStatus=&catalogId=&categoryId=&providerId=&professionId=&assessmentType=&assessmentStatus=&from=&to=&sortBy=&sortOrder=&q=
exports.list = validate((req) => {
  const { status = 'open', docStatus, catalogId, categoryId, providerId, professionId, assessmentType, assessmentStatus, from, to, sortBy, sortOrder } = req.query;
  if (!['open', 'all', ...ACCESS_STATUSES, ...LIST_STATUS_ALIASES].includes(status)) {
    throw new AppError(`status must be open, all or one of: ${[...ACCESS_STATUSES, ...LIST_STATUS_ALIASES].join(', ')}`, 400);
  }
  if (docStatus !== undefined && docStatus !== '' && !DOC_STATUS_FILTERS.includes(docStatus)) {
    throw new AppError(`docStatus must be one of: ${DOC_STATUS_FILTERS.join(', ')}`, 400);
  }
  [['catalogId', catalogId], ['categoryId', categoryId], ['providerId', providerId], ['professionId', professionId]].forEach(([name, value]) => {
    if (value !== undefined && value !== '' && !isId(value)) throw new AppError(`${name} must be a valid id`, 400);
  });
  if (assessmentType !== undefined && assessmentType !== '' && !['practical', 'online', 'none'].includes(assessmentType)) {
    throw new AppError('assessmentType must be practical, online or none', 400);
  }
  if (assessmentStatus !== undefined && assessmentStatus !== '' && !['not_required', 'pending', 'scheduled', 'in_progress', 'completed'].includes(assessmentStatus)) {
    throw new AppError('assessmentStatus must be not_required, pending, scheduled, in_progress or completed', 400);
  }
  if (from !== undefined && from !== '') f.date(from, 'from');
  if (to !== undefined && to !== '') f.date(to, 'to');
  if (sortBy !== undefined && sortBy !== '' && !['requestedAt', 'updatedAt', 'status'].includes(sortBy)) {
    throw new AppError('sortBy must be requestedAt, updatedAt or status', 400);
  }
  if (sortOrder !== undefined && sortOrder !== '' && !['asc', 'desc'].includes(sortOrder)) {
    throw new AppError('sortOrder must be asc or desc', 400);
  }
  req.query.q = readSearch(req.query.q);
});

// PATCH /:id/requirements/approve   { note? }
exports.approveRequirements = validate((req) => {
  req.body = { note: req.body.note === undefined ? undefined : f.optionalText(req.body.note, 'note', 1000) };
});

// PATCH /:id/request-info   { message }
exports.requestInfo = validate((req) => {
  req.body = { message: f.text(req.body.message, 'message', 5, 1000) };
});

// PATCH /:id/assessment   { type: practical | none, note? }
exports.setAssessment = validate((req) => {
  req.body = {
    type: f.oneOf(req.body.type, 'type', ['practical', 'none']),
    note: req.body.note === undefined ? undefined : f.optionalText(req.body.note, 'note', 500),
  };
});

// Checklist items of a practical exam (optional legacy support): strings, or { item, maxScore }
const readChecklist = (value) => {
  if (!Array.isArray(value) || value.length > 20) f.fail('checklist must have at most 20 items');
  return value.map((entry, index) => {
    const raw = typeof entry === 'string' ? { item: entry } : entry || {};
    return {
      item: f.text(raw.item, `checklist[${index}].item`, 3, 200),
      maxScore: raw.maxScore === undefined ? 10 : f.int(raw.maxScore, `checklist[${index}].maxScore`, 1, 100),
    };
  });
};

// POST /:id/practical-exams   schedule fields (checked in the service by readSchedule) + these extras
exports.schedulePractical = validate((req) => {
  const body = req.body || {};
  const extras = {};
  if (body.title !== undefined) extras.title = f.optionalText(body.title, 'title', 150);
  if (body.checklist !== undefined && body.checklist !== null && (!Array.isArray(body.checklist) || body.checklist.length > 0)) {
    extras.checklist = readChecklist(body.checklist);
  }
  if (body.requiredSkills !== undefined) extras.requiredSkills = f.list(body.requiredSkills, 'requiredSkills', { maxItems: 20, maxLength: 200 });
  if (body.criteria !== undefined) extras.criteria = f.list(body.criteria, 'criteria', { maxItems: 20, maxLength: 200 });
  if (body.notes !== undefined) extras.notes = f.optionalText(body.notes, 'notes', 2000);
  const rawReason = body.rescheduleReason !== undefined ? body.rescheduleReason : body.reason;
  if (rawReason !== undefined && rawReason !== null && rawReason !== '') {
    extras.rescheduleReason = f.optionalText(rawReason, 'rescheduleReason', 500);
  }
  req.extras = extras;
});

// PATCH /:id/practical-exams/:examId/result
//   { result: approved | rejected | passed | failed | absent | no_show, evaluatorName?, completedAt?, evaluationNotes?, rejectionReason?, feedback?, notes? }
const RESULT_ALIASES = {
  approved: 'passed',
  passed: 'passed',
  rejected: 'failed',
  failed: 'failed',
  absent: 'absent',
  no_show: 'absent',
};
exports.recordResult = validate((req) => {
  const body = req.body || {};
  const rawResult = f.oneOf(body.result, 'result', Object.keys(RESULT_ALIASES));
  const result = RESULT_ALIASES[rawResult];
  const out = { result };
  const evaluatorInput = body.evaluatorName !== undefined ? body.evaluatorName : body.examinerName;
  if (evaluatorInput !== undefined) out.evaluatorName = f.optionalText(evaluatorInput, 'evaluatorName', 100);
  if (body.completedAt !== undefined && body.completedAt !== null && body.completedAt !== '') {
    out.completedAt = f.date(body.completedAt, 'completedAt');
  }
  const notesInput = body.evaluationNotes !== undefined ? body.evaluationNotes : body.feedback;
  if (notesInput !== undefined) out.feedback = f.optionalText(notesInput, 'evaluationNotes', 1000);
  if (body.rejectionReason !== undefined) out.rejectionReason = f.optionalText(body.rejectionReason, 'rejectionReason', 500);
  if (body.notes !== undefined) out.notes = f.optionalText(body.notes, 'notes', 2000);
  if (result === 'failed') {
    const reason = (out.rejectionReason || out.feedback || '').trim();
    if (reason && reason.length < 2) f.fail('evaluationNotes must be at least 2 characters when provided');
    out.rejectionReason = reason || 'Did not pass practical assessment';
  }
  if (body.checklist !== undefined) {
    if (!Array.isArray(body.checklist) || body.checklist.length > 20) f.fail('checklist must be a list');
    out.checklist = body.checklist.map((entry, index) => {
      const item = entry || {};
      const clean = {};
      if (item.passed !== undefined && item.passed !== null) clean.passed = f.bool(item.passed, `checklist[${index}].passed`);
      if (item.score !== undefined && item.score !== null) clean.score = f.int(item.score, `checklist[${index}].score`, 0, 100);
      if (item.note !== undefined) clean.note = f.optionalText(item.note, `checklist[${index}].note`, 300);
      return clean;
    });
  }
  if (body.overallScore !== undefined && body.overallScore !== null) out.overallScore = f.int(body.overallScore, 'overallScore', 0, 100);
  req.body = out;
});

// POST /:id/online-exam   { examId, availableFrom?, availableUntil?, maxAttempts?, timezone?, assignmentNote? }
exports.assignOnline = validate((req) => {
  const body = req.body || {};
  const out = { examId: f.id(body.examId, 'examId') };
  if (body.availableFrom !== undefined && body.availableFrom !== null) out.availableFrom = f.date(body.availableFrom, 'availableFrom');
  if (body.availableUntil !== undefined && body.availableUntil !== null) out.availableUntil = f.date(body.availableUntil, 'availableUntil');
  if (out.availableFrom && out.availableUntil && out.availableFrom >= out.availableUntil) f.fail('availableUntil must be after availableFrom');
  if (out.availableUntil && out.availableUntil.getTime() <= Date.now()) f.fail('availableUntil must be in the future');
  if (body.maxAttempts !== undefined && body.maxAttempts !== null) out.maxAttempts = f.int(body.maxAttempts, 'maxAttempts', 1, 10);
  if (body.timezone !== undefined && body.timezone !== null && body.timezone !== '') {
    out.timezone = f.optionalText(body.timezone, 'timezone', 60) || 'Africa/Cairo';
  }
  if (body.assignmentNote !== undefined) out.assignmentNote = f.optionalText(body.assignmentNote, 'assignmentNote', 1000);
  req.body = out;
});

// PATCH /:id/retake   { note?, maxAttempts? }
exports.retake = validate((req) => {
  const body = req.body || {};
  req.body = {
    note: body.note === undefined ? undefined : f.optionalText(body.note, 'note', 500),
    maxAttempts: body.maxAttempts === undefined || body.maxAttempts === null ? undefined : f.int(body.maxAttempts, 'maxAttempts', 1, 10),
  };
});

// PATCH /:id/reject   { rejectionReason }   and   PATCH /:id/revoke   { revocationReason }
exports.reject = validate((req) => {
  req.body = { rejectionReason: readReason(req.body.rejectionReason) };
});
exports.revoke = validate((req) => {
  req.body = { revocationReason: readReason(req.body.revocationReason, 'revocationReason') };
});
exports.rejectDocument = validate((req) => {
  req.body = { rejectionReason: readReason(req.body.rejectionReason) };
});
exports.addNote = validate((req) => {
  req.body = { note: f.text(req.body?.note, 'note', 2, 2000) };
});

// PATCH /:id/practical-exams/:examId/reschedule-request   { decision, scheduledAt?, note? }
exports.reviewReschedule = validate((req) => {
  const { decision, note, scheduledAt } = req.body || {};
  if (!['approved', 'declined'].includes(decision)) f.fail('decision must be approved or declined');
  if (decision === 'approved' && typeof scheduledAt !== 'string') f.fail('scheduledAt (the new time) is required to approve');
  req.body = { decision, scheduledAt, note: note === undefined ? undefined : f.optionalText(note, 'note', 500) };
});
