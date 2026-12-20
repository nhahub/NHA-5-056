// Provider service access (Step 14, SCHEMA.md 4.12 and 5.4): an approved provider asks (in the Client app) to offer
// one catalog service; here the admin works that queue. Schedule the practical exam of THAT service, mark its
// checklist (the result is computed, never typed), approve (creates the service card), reject, or revoke later.
// Every status change is a conditional update (409 when someone changed it first); every write that touches more
// than one document runs in ONE transaction; audit lines and notifications come after the commit.

const mongoose = require('mongoose');
const ProviderServiceAccess = require('../models/providerServiceAccessModel');
const ServiceCatalog = require('../models/serviceCatalogModel');
const ProviderProfile = require('../models/providerProfileModel');
const ProviderApplication = require('../models/providerApplicationModel');
const Profession = require('../models/professionModel');
const PracticalExam = require('../models/practicalExamModel');
const Service = require('../models/serviceModel');
const AppError = require('../utils/appError');
const paginate = require('../utils/paginate');
const inTransaction = require('../utils/inTransaction');
const auditService = require('./auditService');
const { notifyProvider, eventKey } = require('./notificationService');
const { getBlockers } = require('./accessReviewService');
const { readSchedule, SERVICE_EXAM_RULES } = require('../validators/assessmentValidator');
const { CHANGED_MEANWHILE } = require('../constants');

const { trusted } = mongoose;
const FAILED_EXAM = 'Failed practical exam';
const OPEN = ['requested', 'in_assessment'];
const isOpen = () => trusted({ $in: OPEN });
const populateStaff = (path) => ({ path, select: 'name email role', options: { includeInactive: true } });
const unique = (values) => [...new Set(values.filter(Boolean).map(String))];
const byId = (docs) => new Map(docs.map((doc) => [String(doc._id), doc]));

// ---------- helpers ----------

const findAccess = async (id) => {
  const access = await ProviderServiceAccess.findById(id);
  if (!access) throw new AppError('No service request found with that ID', 404);
  return access;
};

// The exam must belong to this access
const findExam = async (access, examId) => {
  const exam = await PracticalExam.findOne({ _id: examId, serviceAccessId: access._id });
  if (!exam) throw new AppError('No exam found with that ID for this request', 404);
  return exam;
};

// 400 "This request is already <status>" when the action is not allowed from the current status
const checkStatus = (access, allowed) => {
  if (!allowed.includes(access.status)) throw new AppError(`This request is already ${access.status}`, 400);
};

const catalogOf = (access) => ServiceCatalog.findById(access.catalogId).lean();

// Tells the provider the date and the link or the place (variant exam), or that it was cancelled (exam_cancelled)
const notifyExam = (access, catalog, exam, variant) =>
  notifyProvider(access.providerId, 'assessment_scheduled', {
    variant,
    entityType: 'assessment',
    entityId: exam._id,
    eventKey: eventKey('assessment_scheduled', exam._id, exam.updatedAt),
    vars: {
      scheduledAt: exam.scheduledAt,
      meetingUrl: exam.examType === 'online' ? exam.meetingUrl : undefined,
      location: exam.examType === 'offline' ? exam.location : undefined,
      serviceName: catalog?.nameAr,
    },
  });

// Audit meta of this module: never notes, a meeting link, a location or a URL
const auditAccess = (ctx, action, access, catalog, meta = {}) =>
  auditService.record(ctx, action, {
    target: access._id,
    targetModel: 'ProviderServiceAccess',
    meta: { serviceAccessId: access._id, catalogCode: catalog?.code, ...meta },
  });
const auditExam = (ctx, action, access, catalog, exam, meta = {}) =>
  auditService.record(ctx, action, {
    target: exam._id,
    targetModel: 'PracticalExam',
    meta: { serviceAccessId: access._id, catalogCode: catalog?.code, examType: exam.examType, ...meta },
  });

// ---------- reading ----------

// GET /service-accesses?status=open|<status>|all&catalogId=&providerId=&page=&limit=
// Open requests are a queue (oldest request first); decided ones are history (last change first).
exports.list = async (query) => {
  const { page, limit, skip } = paginate(query);
  const status = query.status ?? 'open';
  const filter = {};
  if (status === 'open') filter.status = isOpen();
  else if (status !== 'all') filter.status = status;
  if (query.catalogId !== undefined) filter.catalogId = query.catalogId;
  if (query.providerId !== undefined) filter.providerId = query.providerId;
  const queue = ['open', ...OPEN].includes(status);
  const sort = queue ? { requestedAt: 1, _id: 1 } : { updatedAt: -1, _id: -1 };

  const [accesses, total] = await Promise.all([
    ProviderServiceAccess.find(filter).sort(sort).skip(skip).limit(limit).lean(),
    ProviderServiceAccess.countDocuments(filter),
  ]);

  // batched: one query for the providers, one for the catalog items, one for the exams, one for the professions
  const [providers, catalogs, exams] = await Promise.all([
    ProviderProfile.find({ _id: trusted({ $in: unique(accesses.map((a) => a.providerId)) }) })
      .select('fullName ratingAvg ratingCount professionId')
      .lean(),
    ServiceCatalog.find({ _id: trusted({ $in: unique(accesses.map((a) => a.catalogId)) }) })
      .select('code nameAr nameEn requiresPracticalExam')
      .lean(),
    PracticalExam.find({ serviceAccessId: trusted({ $in: accesses.map((a) => a._id) }) })
      .select('serviceAccessId status result scheduledAt createdAt')
      .sort({ createdAt: -1, _id: -1 })
      .lean(),
  ]);
  const professions = byId(
    await Profession.find({ _id: trusted({ $in: unique(providers.map((p) => p.professionId)) }) }).select('code nameAr').lean()
  );
  const providerOf = byId(providers);
  const catalogById = byId(catalogs);
  const latestExam = new Map();
  exams.forEach((exam) => {
    if (!latestExam.has(String(exam.serviceAccessId))) latestExam.set(String(exam.serviceAccessId), exam); // newest first
  });

  const items = accesses.map((access) => {
    const provider = providerOf.get(String(access.providerId));
    const catalog = catalogById.get(String(access.catalogId));
    const exam = latestExam.get(String(access._id));
    const profession = provider && professions.get(String(provider.professionId));
    return {
      id: access._id,
      status: access.status,
      requestedAt: access.requestedAt,
      reviewedAt: access.reviewedAt || null,
      revokedAt: access.revokedAt || null,
      provider: provider
        ? {
            id: provider._id,
            fullName: provider.fullName,
            ratingAvg: provider.ratingAvg ?? null,
            ratingCount: provider.ratingCount ?? 0,
            profession: profession ? { code: profession.code, nameAr: profession.nameAr } : null,
          }
        : null,
      catalog: catalog
        ? { id: catalog._id, code: catalog.code, nameAr: catalog.nameAr, nameEn: catalog.nameEn, requiresPracticalExam: catalog.requiresPracticalExam }
        : null,
      latestExam: exam ? { id: exam._id, status: exam.status, result: exam.result, scheduledAt: exam.scheduledAt } : null,
    };
  });
  return { accesses: items, total, page };
};

// GET /service-accesses/:id   everything for the decision
exports.detail = async (id) => {
  const access = await ProviderServiceAccess.findById(id).populate(populateStaff('reviewedBy')).populate(populateStaff('revokedBy'));
  if (!access) throw new AppError('No service request found with that ID', 404);

  const [provider, catalog, exams, card] = await Promise.all([
    ProviderProfile.findById(access.providerId)
      .select('fullName photoUrl yearsOfExperience ratingAvg ratingCount isApproved professionId')
      .lean(),
    catalogOf(access),
    PracticalExam.find({ serviceAccessId: access._id }).sort({ createdAt: -1, _id: -1 }).populate(populateStaff('reviewedBy')).lean(),
    Service.findOne({ serviceAccessId: access._id }).select('status price durationMinutes publishedAt').lean(),
  ]);
  const [profession, application] = await Promise.all([
    provider?.professionId ? Profession.findById(provider.professionId).select('code nameAr nameEn').lean() : null,
    provider ? ProviderApplication.findOne({ providerId: provider._id }).select('_id').lean() : null,
  ]);
  const blockers = getBlockers({ access, catalog, provider, exams });

  return {
    access,
    provider: provider
      ? {
          id: provider._id,
          fullName: provider.fullName,
          photoUrl: provider.photoUrl || null,
          yearsOfExperience: provider.yearsOfExperience ?? null,
          ratingAvg: provider.ratingAvg ?? null,
          ratingCount: provider.ratingCount ?? 0,
          isApproved: provider.isApproved,
          profession: profession ? { id: profession._id, code: profession.code, nameAr: profession.nameAr, nameEn: profession.nameEn } : null,
          applicationId: application ? application._id : null,
        }
      : null,
    catalog: catalog
      ? {
          id: catalog._id,
          code: catalog.code,
          nameAr: catalog.nameAr,
          nameEn: catalog.nameEn,
          requirements: catalog.requirements || [],
          practicalChecklist: catalog.practicalChecklist,
          requiresPracticalExam: catalog.requiresPracticalExam,
          durationOptions: catalog.durationOptions,
          priceReference: catalog.priceReference || null,
          eligibility: catalog.eligibility || null,
          isActive: catalog.isActive,
        }
      : null,
    exams: exams.map((exam) => ({
      id: exam._id,
      examType: exam.examType,
      scheduledAt: exam.scheduledAt,
      meetingUrl: exam.meetingUrl || null,
      location: exam.location || null,
      description: exam.description || null,
      status: exam.status,
      result: exam.result,
      notes: exam.notes || null, // staff only
      checklist: exam.checklist || [],
      reviewedBy: exam.reviewedBy || null,
    })),
    card: card
      ? { id: card._id, status: card.status, price: card.price ?? null, durationMinutes: card.durationMinutes ?? null, publishedAt: card.publishedAt || null }
      : null,
    blockers,
    readyToApprove: blockers.length === 0 && OPEN.includes(access.status),
  };
};

// ---------- the practical exam of the service ----------

// POST /service-accesses/:id/exams   data: the checked schedule (validators/serviceAccessValidator.js)
exports.scheduleExam = async (ctx, id, data) => {
  const access = await findAccess(id);
  checkStatus(access, OPEN);
  const catalog = await catalogOf(access);
  if (!catalog?.requiresPracticalExam) throw new AppError('This service does not need a practical exam', 400);
  const application = await ProviderApplication.findOne({ providerId: access.providerId }).select('_id').lean();
  if (!application) throw new AppError('This provider has no application, so no exam can be scheduled', 400);

  const exam = await inTransaction(async (session) => {
    // inside the transaction: two staff scheduling at the same moment conflict on the access, one retries and stops here
    if (await PracticalExam.exists({ serviceAccessId: access._id, status: 'scheduled' }).session(session)) {
      throw new AppError('An exam is already scheduled for this request', 400);
    }
    const [created] = await PracticalExam.create(
      [
        {
          ...data,
          applicationId: application._id,
          serviceAccessId: access._id,
          status: 'scheduled',
          result: 'pending',
          reviewedBy: ctx.staff._id,
          checklist: catalog.practicalChecklist.map((item) => ({ item, passed: null })),
        },
      ],
      { session }
    );
    const moved = await ProviderServiceAccess.findOneAndUpdate(
      { _id: access._id, status: isOpen() },
      { $set: { status: 'in_assessment' } },
      { returnDocument: 'after', session }
    );
    if (!moved) throw new AppError(CHANGED_MEANWHILE, 409);
    return created;
  });

  await auditExam(ctx, 'service_exam.scheduled', access, catalog, exam);
  await notifyExam(access, catalog, exam, 'exam');
  return exam;
};

// PATCH /service-accesses/:id/exams/:examId   any of examType, scheduledAt, meetingUrl, location, description.
// The same row is updated and stays scheduled. The provider is told again when the time, type, link or place changed.
exports.updateExam = async (ctx, id, examId, body) => {
  const access = await findAccess(id);
  const exam = await findExam(access, examId);
  if (exam.status !== 'scheduled') throw new AppError(`This exam is already ${exam.status}`, 400);

  const data = readSchedule(body, 'examType', 'practical exam', exam, { ...SERVICE_EXAM_RULES, keepTimeIfMissing: true });
  Object.keys(data).forEach((key) => data[key] === undefined && delete data[key]);
  const visible = ['examType', 'scheduledAt', 'meetingUrl', 'location'];
  const changed = visible.some((key) => String(data[key] ?? '') !== String(exam[key] ?? ''));
  const unset = data.examType === 'online' ? { location: 1 } : { meetingUrl: 1 };

  const updated = await PracticalExam.findOneAndUpdate(
    { _id: exam._id, serviceAccessId: access._id, status: 'scheduled' },
    { $set: { ...data, reviewedBy: ctx.staff._id }, $unset: unset },
    { returnDocument: 'after', runValidators: true }
  );
  if (!updated) throw new AppError(CHANGED_MEANWHILE, 409);

  const catalog = await catalogOf(access);
  await auditExam(ctx, 'service_exam.updated', access, catalog, updated);
  if (changed) await notifyExam(access, catalog, updated, 'exam');
  return updated;
};

// PATCH /service-accesses/:id/exams/:examId/complete   { checklist: [true, false, ...], notes? }
// No time rule (Khaled tests in Postman). passed = every item true, otherwise failed. A failed exam also rejects the
// access in the SAME transaction ("Failed practical exam"). A passed exam does NOT approve: an admin approves.
exports.completeExam = async (ctx, id, examId, { checklist, notes }) => {
  const access = await findAccess(id);
  const exam = await findExam(access, examId);
  if (exam.status !== 'scheduled') throw new AppError(`This exam is already ${exam.status}`, 400);
  const items = exam.checklist || [];
  if (checklist.length !== items.length) {
    throw new AppError(`checklist must have exactly ${items.length} true / false values, one for each item of the exam, in order`, 400);
  }
  const result = checklist.every(Boolean) ? 'passed' : 'failed';
  const marked = items.map((line, i) => ({ item: line.item, passed: checklist[i] }));

  let rejected = null;
  const completed = await inTransaction(async (session) => {
    const set = { status: 'completed', result, checklist: marked, reviewedBy: ctx.staff._id };
    if (notes !== undefined) set.notes = notes.trim();
    const saved = await PracticalExam.findOneAndUpdate(
      { _id: exam._id, serviceAccessId: access._id, status: 'scheduled' },
      { $set: set },
      { returnDocument: 'after', runValidators: true, session }
    );
    if (!saved) throw new AppError(CHANGED_MEANWHILE, 409);
    if (result === 'failed') {
      rejected = await ProviderServiceAccess.findOneAndUpdate(
        { _id: access._id, status: isOpen() },
        { $set: { status: 'rejected', rejectionReason: FAILED_EXAM, reviewedAt: new Date(), reviewedBy: ctx.staff._id } },
        { returnDocument: 'after', runValidators: true, session }
      );
      if (!rejected) throw new AppError(CHANGED_MEANWHILE, 409); // undoes the exam too
    }
    return saved;
  });

  const catalog = await catalogOf(access);
  await auditExam(ctx, 'service_exam.updated', access, catalog, completed, { result });
  if (rejected) {
    await auditAccess(ctx, 'service_access.rejected', access, catalog, {
      status: 'rejected',
      previousStatus: access.status,
      reason: FAILED_EXAM,
    });
  }
  // For a failed exam this is the ONLY notification (its text already says the provider can ask again after 30 days)
  await notifyProvider(access.providerId, 'assessment_result', {
    variant: `exam_${result}`,
    entityType: 'assessment',
    entityId: completed._id,
    eventKey: eventKey('assessment_result', completed._id, completed.updatedAt),
    vars: { serviceName: catalog?.nameAr },
  });
  return { exam: completed, access: { id: access._id, status: rejected ? rejected.status : access.status } };
};

// PATCH /service-accesses/:id/exams/:examId/cancel   (the access stays in_assessment: schedule again or reject)
exports.cancelExam = async (ctx, id, examId) => {
  const access = await findAccess(id);
  const exam = await findExam(access, examId);
  if (exam.status !== 'scheduled') throw new AppError(`This exam is already ${exam.status}`, 400);

  const cancelled = await PracticalExam.findOneAndUpdate(
    { _id: exam._id, serviceAccessId: access._id, status: 'scheduled' },
    { $set: { status: 'cancelled', reviewedBy: ctx.staff._id } },
    { returnDocument: 'after' }
  );
  if (!cancelled) throw new AppError(CHANGED_MEANWHILE, 409);

  const catalog = await catalogOf(access);
  await auditExam(ctx, 'service_exam.cancelled', access, catalog, cancelled);
  await notifyExam(access, catalog, cancelled, 'exam_cancelled');
  return cancelled;
};

// ---------- decisions ----------

// PATCH /service-accesses/:id/approve   (requested | in_assessment -> approved) + the service card, in one transaction.
// A card that already exists (an approval that was revoked) is left exactly as it is; the provider publishes it again.
exports.approve = async (ctx, id) => {
  const access = await findAccess(id);
  checkStatus(access, OPEN);
  const [catalog, provider, exams] = await Promise.all([
    catalogOf(access),
    ProviderProfile.findById(access.providerId).select('isApproved professionId').lean(),
    PracticalExam.find({ serviceAccessId: access._id }).select('status result').lean(),
  ]);
  const blockers = getBlockers({ access, catalog, provider, exams });
  if (blockers.length) {
    throw new AppError('This request cannot be approved yet', 400, { code: 'NOT_READY_TO_APPROVE', details: blockers });
  }

  const { approved, card } = await inTransaction(async (session) => {
    const saved = await ProviderServiceAccess.findOneAndUpdate(
      { _id: access._id, status: isOpen() },
      { $set: { status: 'approved', reviewedAt: new Date(), reviewedBy: ctx.staff._id }, $unset: { rejectionReason: 1 } },
      { returnDocument: 'after', session }
    );
    if (!saved) throw new AppError(CHANGED_MEANWHILE, 409);
    let existing = await Service.findOne({ serviceAccessId: access._id }).session(session);
    if (!existing) {
      [existing] = await Service.create(
        [
          {
            providerId: access.providerId,
            catalogId: access.catalogId,
            serviceAccessId: access._id,
            titleAr: catalog.nameAr,
            titleEn: catalog.nameEn,
            deliveryMode: 'home_visit',
            status: 'draft',
          },
        ],
        { session }
      );
    }
    return { approved: saved, card: existing };
  });

  await auditAccess(ctx, 'service_access.approved', approved, catalog, { status: 'approved', previousStatus: access.status });
  await notifyProvider(access.providerId, 'service_approved', {
    entityType: 'service_access',
    entityId: approved._id,
    eventKey: eventKey('service_approved', approved._id, approved.reviewedAt),
    vars: { serviceName: catalog.nameAr },
  });
  return { access: { id: approved._id, status: approved.status }, card: { id: card._id, status: card.status } };
};

// PATCH /service-accesses/:id/reject   (requested | in_assessment -> rejected); its scheduled exams are cancelled
exports.reject = async (ctx, id, rejectionReason) => {
  const access = await findAccess(id);
  checkStatus(access, OPEN);
  const catalog = await catalogOf(access);

  const rejected = await inTransaction(async (session) => {
    const saved = await ProviderServiceAccess.findOneAndUpdate(
      { _id: access._id, status: isOpen() },
      { $set: { status: 'rejected', rejectionReason, reviewedAt: new Date(), reviewedBy: ctx.staff._id } },
      { returnDocument: 'after', runValidators: true, session }
    );
    if (!saved) throw new AppError(CHANGED_MEANWHILE, 409);
    await PracticalExam.updateMany(
      { serviceAccessId: access._id, status: 'scheduled' },
      { $set: { status: 'cancelled', reviewedBy: ctx.staff._id } },
      { session }
    );
    return saved;
  });

  await auditAccess(ctx, 'service_access.rejected', rejected, catalog, {
    status: 'rejected',
    previousStatus: access.status,
    reason: rejectionReason,
  });
  await notifyProvider(access.providerId, 'service_rejected', {
    entityType: 'service_access',
    entityId: rejected._id,
    eventKey: eventKey('service_rejected', rejected._id, rejected.reviewedAt),
    vars: { serviceName: catalog?.nameAr, reason: rejectionReason },
  });
  return rejected;
};

// PATCH /service-accesses/:id/revoke   (approved -> revoked); its card becomes unpublished in the same transaction.
// Bookings that already exist are not touched. The route asks for the password again.
exports.revoke = async (ctx, id, revocationReason) => {
  const access = await findAccess(id);
  checkStatus(access, ['approved']);
  const catalog = await catalogOf(access);

  const revoked = await inTransaction(async (session) => {
    const saved = await ProviderServiceAccess.findOneAndUpdate(
      { _id: access._id, status: 'approved' },
      { $set: { status: 'revoked', revokedAt: new Date(), revokedBy: ctx.staff._id, revocationReason } },
      { returnDocument: 'after', runValidators: true, session }
    );
    if (!saved) throw new AppError(CHANGED_MEANWHILE, 409);
    await Service.updateOne(
      { serviceAccessId: access._id, status: trusted({ $in: ['draft', 'published'] }) },
      { $set: { status: 'unpublished' } },
      { session }
    );
    return saved;
  });

  await auditAccess(ctx, 'service_access.revoked', revoked, catalog, {
    status: 'revoked',
    previousStatus: 'approved',
    reason: revocationReason,
  });
  await notifyProvider(access.providerId, 'service_revoked', {
    entityType: 'service_access',
    entityId: revoked._id,
    eventKey: eventKey('service_revoked', revoked._id, revoked.revokedAt),
    vars: { serviceName: catalog?.nameAr, reason: revocationReason },
  });
  return revoked;
};
