// The general interview of a provider application (and, read-only in practice, the v2 general practical exams).
// Both work the same way, so the same operations are built for each: schedule, update (status / result / notes),
// reschedule, and answer the provider's reschedule request. They can only be changed while the application is
// interview_required. A FAILED interview rejects the application in the same transaction ("Failed interview"); an
// ABSENT one does not (schedule a new one). The provider is notified of every schedule and result.
// v3: the general practical exam was removed from the initial verification. Old ones can still be closed here, but no
// new one can be scheduled: practical and online exams belong to service applications (/service-applications).
const ProviderApplication = require('../models/providerApplicationModel');
const Interview = require('../models/interviewModel');
const PracticalExam = require('../models/practicalExamModel');
const AppError = require('../utils/appError');
const inTransaction = require('../utils/inTransaction');
const auditService = require('./auditService');
const { notifyProvider, eventKey } = require('./notificationService');
const { findSubmitted, populateReviewer } = require('./providerApplicationService');
const { readSchedule } = require('../validators/assessmentValidator');
const { CHANGED_MEANWHILE } = require('../constants');

const FAILED_INTERVIEW = 'Failed interview';
const ACTIVE = ['scheduled', 'confirmed']; // the meeting has not happened yet

// The application must exist (not a draft) and be waiting for an interview
const findApplication = async (id) => {
  const application = await findSubmitted(id);
  if (application.status !== 'interview_required') {
    throw new AppError(
      `Interviews can only be changed while the application is interview_required (it is ${application.status})`,
      400
    );
  }
  return application;
};

// Builds the operations for one kind (interviews or practical exams). kind is 'interview' or 'exam'.
const build = ({ Model, typeField, label, action, targetModel, kind }) => {
  // The item must belong to the application in the URL (and, for exams, not be the exam of a service)
  const findItem = async (application, itemId) => {
    const filter = { _id: itemId, applicationId: application._id };
    if (kind === 'exam') filter.serviceAccessId = null; // null also matches a missing field
    const item = await Model.findOne(filter);
    if (!item) throw new AppError(`No ${label} found with that ID in this application`, 404);
    return item;
  };

  const auditItem = (ctx, event, item, meta) =>
    auditService.record(ctx, `${action}.${event}`, { target: item._id, targetModel, meta });

  // Tells the provider the date and the link or the place
  const notifyScheduled = (application, item) =>
    notifyProvider(application.providerId, 'assessment_scheduled', {
      variant: kind,
      entityType: kind === 'interview' ? 'interview' : 'assessment',
      entityId: item._id,
      eventKey: eventKey('assessment_scheduled', item._id, item.updatedAt),
      vars: {
        scheduledAt: item.scheduledAt,
        meetingUrl: item[typeField] === 'online' ? item.meetingUrl : undefined,
        location: item[typeField] === 'offline' ? item.location : undefined,
      },
    });

  // POST /provider-applications/:id/<kind>   data: the checked schedule (validators/assessmentValidator.js)
  const schedule = async (ctx, applicationId, data) => {
    if (kind === 'exam') {
      throw new AppError(
        'The general practical exam is no longer part of provider verification. Practical and online exams are assigned per service application.',
        410,
        { code: 'GENERAL_EXAM_REMOVED' }
      );
    }
    const application = await findApplication(applicationId);
    const item = await Model.create({
      ...data,
      applicationId: application._id,
      providerId: application.providerId,
      reviewedBy: ctx.staff._id,
    });
    await auditItem(ctx, 'scheduled', item, { status: item.status, scheduledAt: item.scheduledAt });
    await notifyScheduled(application, item);
    return item;
  };

  // PATCH /provider-applications/:id/<kind>/:itemId   { status?, result?, notes? } (shape already checked)
  //   status: scheduled | confirmed -> completed | cancelled | absent (once; completed/absent only after the time)
  //   result: pending -> passed | failed (only for a completed one, and only once). absent sets result absent.
  const update = async (ctx, applicationId, itemId, { status, result, notes }) => {
    const application = await findApplication(applicationId);
    const item = await findItem(application, itemId);

    if (status !== undefined && !ACTIVE.includes(item.status)) {
      throw new AppError(`This ${label} is already ${item.status}`, 400);
    }
    if ((status === 'completed' || status === 'absent') && item.scheduledAt.getTime() > Date.now()) {
      throw new AppError(`This ${label} cannot be marked ${status} before its scheduled time`, 400);
    }
    if (result !== undefined) {
      if ((status ?? item.status) !== 'completed') {
        throw new AppError(`A result can only be recorded for a completed ${label}`, 400);
      }
      if (item.result !== 'pending') throw new AppError(`The result was already recorded (${item.result})`, 400);
    }

    const changes = { reviewedBy: ctx.staff._id };
    if (status !== undefined) changes.status = status;
    if (status === 'absent') changes.result = 'absent';
    if (result !== undefined) changes.result = result;
    if (notes !== undefined) changes.notes = notes.trim();
    const finalResult = changes.result;

    // Only matches if nobody changed the status or result meanwhile (409 otherwise)
    const saveItem = async (session) => {
      const saved = await Model.findOneAndUpdate(
        { _id: item._id, status: item.status, result: item.result },
        changes,
        { returnDocument: 'after', runValidators: true, session }
      );
      if (!saved) throw new AppError(CHANGED_MEANWHILE, 409);
      return saved;
    };

    // A failed INTERVIEW also rejects the application (SCHEMA.md 5.1): two documents, so one transaction.
    // Every other change touches one document only and needs no transaction.
    const rejectsApplication = kind === 'interview' && result === 'failed';
    let rejectedApplication = null;
    const updated = rejectsApplication
      ? await inTransaction(async (session) => {
          const saved = await saveItem(session);
          rejectedApplication = await ProviderApplication.findOneAndUpdate(
            { _id: application._id, status: 'interview_required' },
            { $set: { status: 'rejected', rejectionReason: FAILED_INTERVIEW, reviewedAt: new Date(), reviewedBy: ctx.staff._id } },
            { returnDocument: 'after', runValidators: true, session }
          );
          if (!rejectedApplication) throw new AppError(CHANGED_MEANWHILE, 409);
          return saved;
        })
      : await saveItem();

    await updated.populate(populateReviewer);
    await auditItem(ctx, 'updated', updated, {
      status: updated.status,
      previousStatus: item.status,
      result: updated.result,
      previousResult: item.result,
    });
    if (finalResult !== undefined && kind === 'interview') {
      await auditService.record(ctx, 'interview.result_recorded', {
        target: updated._id,
        targetModel,
        meta: { result: finalResult },
      });
    }
    if (rejectedApplication) {
      await auditService.record(ctx, 'application.rejected', {
        target: rejectedApplication._id,
        targetModel: 'ProviderApplication',
        meta: { status: 'rejected', previousStatus: 'interview_required', reason: FAILED_INTERVIEW },
      });
    }
    // The result notification (for a failed interview it also says the application was rejected: no second one)
    if (finalResult !== undefined) {
      await notifyProvider(application.providerId, 'assessment_result', {
        variant: `${kind}_${finalResult}`,
        entityType: kind === 'interview' ? 'interview' : 'assessment',
        entityId: updated._id,
        eventKey: eventKey('assessment_result', updated._id, updated.updatedAt),
      });
    }
    return updated;
  };

  // POST /provider-applications/:id/<kind>/:itemId/reschedule   body: { scheduledAt, ... anything to change }
  // The old one becomes "rescheduled" and a new one is created with the new time (SCHEMA.md). Returns { item, previous }.
  const reschedule = async (ctx, applicationId, itemId, body) => {
    const application = await findApplication(applicationId);
    const item = await findItem(application, itemId);
    if (!ACTIVE.includes(item.status)) {
      throw new AppError(`Only a scheduled ${label} can be rescheduled (this one is ${item.status})`, 400);
    }

    // Check the new one BEFORE touching the old one, so a bad body never leaves the old one without a replacement
    const replacement = new Model({
      ...readSchedule(body, typeField, label, item),
      applicationId: application._id,
      providerId: item.providerId || application.providerId,
      reviewedBy: ctx.staff._id,
    });
    await replacement.validate();

    const previous = await Model.findOneAndUpdate(
      { _id: item._id, status: item.status },
      { status: 'rescheduled', reviewedBy: ctx.staff._id },
      { returnDocument: 'after' }
    );
    if (!previous) throw new AppError(CHANGED_MEANWHILE, 409);
    await replacement.save();

    await auditItem(ctx, 'rescheduled', replacement, {
      scheduledAt: replacement.scheduledAt,
      previousScheduledAt: item.scheduledAt,
    });
    await notifyScheduled(application, replacement);
    return { item: replacement, previous };
  };

  // PATCH /provider-applications/:id/<kind>/:itemId/reschedule-request   { decision, scheduledAt?, note? }
  // approved: a new one at the new time (exactly like /reschedule); declined: the time stays, the provider is told.
  const reviewReschedule = async (ctx, applicationId, itemId, { decision, scheduledAt, note }) => {
    const application = await findApplication(applicationId);
    const item = await findItem(application, itemId);
    if (item.rescheduleRequest?.status !== 'pending') {
      throw new AppError('There is no pending reschedule request', 400);
    }
    const decisionNote = typeof note === 'string' && note.trim() ? note.trim() : undefined;
    const closeRequest = (status) =>
      Model.findOneAndUpdate(
        { _id: item._id, 'rescheduleRequest.status': 'pending' },
        {
          $set: {
            'rescheduleRequest.status': status,
            'rescheduleRequest.decidedAt': new Date(),
            ...(decisionNote ? { 'rescheduleRequest.decisionNote': decisionNote } : {}),
          },
        },
        { returnDocument: 'after' }
      );

    if (decision === 'declined') {
      const saved = await closeRequest('declined');
      if (!saved) throw new AppError(CHANGED_MEANWHILE, 409);
      await auditService.record(ctx, `${kind === 'interview' ? 'interview' : 'service_exam'}.reschedule_reviewed`, {
        target: saved._id,
        targetModel,
        meta: { decision },
      });
      await notifyProvider(application.providerId, 'reschedule_reviewed', {
        variant: 'declined',
        entityType: kind === 'interview' ? 'interview' : 'assessment',
        entityId: saved._id,
        eventKey: eventKey('reschedule_reviewed', saved._id, saved.updatedAt),
        vars: { scheduledAt: saved.scheduledAt, note: decisionNote || '' },
      });
      return { item: saved, previous: null };
    }

    // The new time is checked (and the new item created) first; then the request on the old item is closed
    const result = await reschedule(ctx, applicationId, itemId, { scheduledAt });
    await closeRequest('approved');
    await auditService.record(ctx, `${kind === 'interview' ? 'interview' : 'service_exam'}.reschedule_reviewed`, {
      target: result.item._id,
      targetModel,
      meta: { decision },
    });
    return result;
  };

  return { schedule, update, reschedule, reviewReschedule };
};

exports.interviews = build({
  Model: Interview,
  typeField: 'interviewType',
  label: 'interview',
  action: 'interview',
  targetModel: 'Interview',
  kind: 'interview',
});

exports.exams = build({
  Model: PracticalExam,
  typeField: 'examType',
  label: 'practical exam',
  action: 'exam',
  targetModel: 'PracticalExam',
  kind: 'exam',
});
