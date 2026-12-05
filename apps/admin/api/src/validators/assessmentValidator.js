// Request checks for interviews and practical exams: the schedule fields and the update body.
// readSchedule is shared: the application's interviews (and the v2 general exams still on file), their reschedule
// (assessmentService.js, missing fields come from the old item), and the exam of a service application (stricter).

const AppError = require('../utils/appError');
const { DAY, MINUTE } = require('../utils/time');
const { validate } = require('./common');
const { ASSESSMENT_TYPES } = require('../constants');

const MAX_DAYS_AHEAD = 180;
const WITH_TIMEZONE = /(Z|[+-]\d{2}:?\d{2})$/i; // ends with Z or an offset such as +02:00

// The practical assessment of a service must be in the future with timezone (duration & instructions are optional)
exports.SERVICE_EXAM_RULES = {
  minLeadMinutes: 1,
  requireTimezone: true,
  requireDuration: false,
  requireInstructions: false,
};

const isHttpsUrl = (value) => {
  if (typeof value !== 'string' || value.length > 500) return false;
  try {
    return new URL(value).protocol === 'https:';
  } catch {
    return false;
  }
};
exports.isHttpsUrl = isHttpsUrl;

const isValidTimeZone = (value) => {
  if (typeof value !== 'string' || !value.trim() || value.length > 80) return false;
  try {
    Intl.DateTimeFormat(undefined, { timeZone: value.trim() });
    return true;
  } catch {
    return false;
  }
};

// Reads and checks the schedule fields from the body. typeField is interviewType or examType, label is used in
// the messages ("interview" / "practical assessment"). `current` is the old item when changing one: anything not sent is
// copied from it (scheduledAt too only with keepTimeIfMissing). Options (the defaults are the Step 7 behaviour):
//   minLeadMinutes      how far in the future scheduledAt must be (0: just in the future)
//   requireTimezone     scheduledAt must end with Z or an offset
//   keepTimeIfMissing   no scheduledAt in the body keeps the current one (editing a service appointment)
//   requireDuration     durationMinutes must be provided (> 0)
//   requireInstructions instructions/description must be non-empty
const readSchedule = (body, typeField, label, current = {}, options = {}) => {
  const {
    minLeadMinutes = 0,
    requireTimezone = false,
    keepTimeIfMissing = false,
    requireDuration = false,
    requireInstructions = false,
  } = options;
  const type = body[typeField] ?? current[typeField];
  if (!ASSESSMENT_TYPES.includes(type)) throw new AppError(`${typeField} must be online or offline`, 400);

  let when;
  if (body.scheduledAt === undefined && keepTimeIfMissing && current.scheduledAt) {
    when = current.scheduledAt;
  } else {
    when = typeof body.scheduledAt === 'string' ? new Date(body.scheduledAt) : null;
    if (!when || Number.isNaN(when.getTime()) || (requireTimezone && !WITH_TIMEZONE.test(body.scheduledAt))) {
      throw new AppError(
        `scheduledAt must be a date and time${requireTimezone ? ' with a timezone' : ''}, for example 2026-12-01T10:00:00Z`,
        400
      );
    }
    if (minLeadMinutes && when.getTime() < Date.now() + minLeadMinutes * MINUTE) {
      throw new AppError(`scheduledAt must be at least ${minLeadMinutes} minute(s) in the future`, 400);
    }
    if (when.getTime() <= Date.now()) throw new AppError('scheduledAt must be in the future', 400);
    if (when.getTime() > Date.now() + MAX_DAYS_AHEAD * DAY) {
      throw new AppError(`scheduledAt must be within the next ${MAX_DAYS_AHEAD} days`, 400);
    }
  }

  const rawInstructions = body.instructions !== undefined ? body.instructions : body.description;
  const descriptionRaw = rawInstructions !== undefined ? rawInstructions : current.description;
  if (descriptionRaw !== undefined && descriptionRaw !== null && typeof descriptionRaw !== 'string') {
    throw new AppError('instructions must be text, up to 1000 characters', 400);
  }
  const description = typeof descriptionRaw === 'string' ? descriptionRaw.trim() : undefined;
  if (description !== undefined && description.length > 1000) {
    throw new AppError('instructions must be text, up to 1000 characters', 400);
  }
  if (requireInstructions && (!description || description.length < 3)) {
    throw new AppError(`instructions are required (3 to 1000 characters) for a ${label}`, 400);
  }

  const rawTz = body.timezone !== undefined ? body.timezone : current.timezone || 'Africa/Cairo';
  const timezone = typeof rawTz === 'string' && rawTz.trim() ? rawTz.trim() : 'Africa/Cairo';
  if (!isValidTimeZone(timezone)) {
    throw new AppError('timezone must be a valid IANA timezone (e.g. Africa/Cairo)', 400);
  }

  const data = { [typeField]: type, scheduledAt: when, timezone, ...(description !== undefined ? { description } : {}) };
  if (type === 'online') {
    const meetingUrl = body.meetingUrl !== undefined ? body.meetingUrl : current.meetingUrl;
    if (!isHttpsUrl(meetingUrl)) {
      throw new AppError(`An online ${label} needs a meetingUrl that starts with https://`, 400);
    }
    data.meetingUrl = meetingUrl.trim();
    const rawPlatform = body.meetingPlatform !== undefined ? body.meetingPlatform : current.meetingPlatform;
    if (rawPlatform !== undefined && rawPlatform !== null && rawPlatform !== '') {
      if (typeof rawPlatform !== 'string' || rawPlatform.trim().length > 80) {
        throw new AppError('meetingPlatform must be text, up to 80 characters', 400);
      }
      data.meetingPlatform = rawPlatform.trim();
    }
  } else {
    const location = body.location !== undefined ? body.location : current.location;
    if (typeof location !== 'string' || location.trim().length < 3 || location.length > 300) {
      throw new AppError(`An offline ${label} needs a full location address (3 to 300 characters)`, 400);
    }
    data.location = location.trim();
    const rawLocationName = body.locationName !== undefined ? body.locationName : current.locationName;
    if (rawLocationName !== undefined && rawLocationName !== null && rawLocationName !== '') {
      if (typeof rawLocationName !== 'string' || rawLocationName.trim().length < 2 || rawLocationName.trim().length > 150) {
        throw new AppError('locationName must be 2 to 150 characters', 400);
      }
      data.locationName = rawLocationName.trim();
    }
    const rawGovernorate = body.governorate !== undefined ? body.governorate : current.governorate;
    if (rawGovernorate !== undefined && rawGovernorate !== null && rawGovernorate !== '') {
      if (typeof rawGovernorate !== 'string' || rawGovernorate.trim().length > 80) {
        throw new AppError('governorate must be text, up to 80 characters', 400);
      }
      data.governorate = rawGovernorate.trim();
    }
    const rawLocationDetails = body.locationDetails !== undefined ? body.locationDetails : current.locationDetails;
    if (rawLocationDetails !== undefined && rawLocationDetails !== null && rawLocationDetails !== '') {
      if (typeof rawLocationDetails !== 'string' || rawLocationDetails.trim().length > 500) {
        throw new AppError('locationDetails must be text, up to 500 characters', 400);
      }
      data.locationDetails = rawLocationDetails.trim();
    }
  }

  // How long it lasts and who conducts it
  const rawDuration = body.durationMinutes !== undefined ? body.durationMinutes : current.durationMinutes;
  const durationMinutes = typeof rawDuration === 'string' && rawDuration.trim() ? Number(rawDuration) : rawDuration;
  if (durationMinutes !== undefined && durationMinutes !== null && durationMinutes !== '') {
    if (!Number.isInteger(durationMinutes) || durationMinutes < 5 || durationMinutes > 480) {
      throw new AppError('durationMinutes must be a whole number from 5 to 480', 400);
    }
    data.durationMinutes = durationMinutes;
  } else if (requireDuration) {
    throw new AppError('durationMinutes is required and must be greater than 0 (5 to 480 minutes)', 400);
  }

  const personField = typeField === 'interviewType' ? 'interviewerName' : 'examinerName';
  const personInput = body[personField] !== undefined ? body[personField] : body.evaluatorName;
  const person = personInput !== undefined ? personInput : current[personField];
  if (person !== undefined && person !== null && person !== '') {
    if (typeof person !== 'string' || person.trim().length > 100) {
      throw new AppError(`${personField} must be text, up to 100 characters`, 400);
    }
    data[personField] = person.trim();
  }
  return data;
};
exports.readSchedule = readSchedule;

// POST /provider-applications/:id/interviews and /exams: req.body becomes the checked schedule
exports.schedule = (typeField, label) =>
  validate((req) => {
    req.body = readSchedule(req.body, typeField, label);
  });

// PATCH /provider-applications/:id/(interviews|exams)/:itemId   { status?, result?, notes? }
// status: completed, cancelled or absent (absent records the result "absent" by itself).
// The rules that need the item itself (only once, completed after its time ...) are in assessmentService.js.
exports.update = validate((req) => {
  const { status, result, notes } = req.body;
  if (status === undefined && result === undefined && notes === undefined) {
    throw new AppError('Send at least one of: status, result, notes', 400);
  }
  if (status !== undefined && !['completed', 'cancelled', 'absent'].includes(status)) {
    throw new AppError('status can only be changed to completed, cancelled or absent (use /reschedule for a new time)', 400);
  }
  if (result !== undefined && !['passed', 'failed'].includes(result)) {
    throw new AppError('result must be passed or failed', 400);
  }
  if (status === 'absent' && result !== undefined) throw new AppError('An absent one has no result to send', 400);
  if (notes !== undefined && (typeof notes !== 'string' || notes.length > 2000)) {
    throw new AppError('notes must be text, up to 2000 characters', 400);
  }
  req.body = { status, result, notes };
});

// PATCH .../:itemId/reschedule-request   { decision: approved | declined, scheduledAt? (approved), note? }
exports.reviewReschedule = validate((req) => {
  const { decision, note } = req.body;
  if (!['approved', 'declined'].includes(decision)) throw new AppError('decision must be approved or declined', 400);
  if (note !== undefined && (typeof note !== 'string' || note.length > 500)) {
    throw new AppError('note must be text, up to 500 characters', 400);
  }
  if (decision === 'approved' && typeof req.body.scheduledAt !== 'string') {
    throw new AppError('scheduledAt (the new time) is required to approve a reschedule request', 400);
  }
});
