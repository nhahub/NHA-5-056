// Provider service applications (v3, SCHEMA.md 4.12 and 5.4): a generally verified provider applies (Client API) to
// offer ONE catalog service. Each application has its own independent lifecycle here:
//   submitted -> under_review -> (requirements_incomplete <-> under_review) -> requirements met
//   -> assessment_pending -> assessment_scheduled -> (completed Approved => approved | Rejected => rejected)
// Each service requires its own service-specific documents and (unless disabled) a practical assessment appointment
// (online meeting or offline physical location). Approving the practical assessment activates the service immediately.
const mongoose = require('mongoose');
const ProviderServiceAccess = require('../models/providerServiceAccessModel');
const ServiceCatalog = require('../models/serviceCatalogModel');
const ServiceCategory = require('../models/serviceCategoryModel');
const ProviderProfile = require('../models/providerProfileModel');
const ProviderApplication = require('../models/providerApplicationModel');
const ProviderDocument = require('../models/providerDocumentModel');
const Profession = require('../models/professionModel');
const PracticalExam = require('../models/practicalExamModel');
const Service = require('../models/serviceModel');
const AppError = require('../utils/appError');
const paginate = require('../utils/paginate');
const escapeRegex = require('../utils/escapeRegex');
const { isId } = require('../utils/objectId');
const inTransaction = require('../utils/inTransaction');
const auditService = require('./auditService');
const { notifyProvider, eventKey } = require('./notificationService');
const { readSchedule, SERVICE_EXAM_RULES } = require('../validators/assessmentValidator');
const { CHANGED_MEANWHILE, OPEN_ACCESS_STATUSES, documentLabel } = require('../constants');

const { trusted } = mongoose;
const { assessmentOf, statusOf: catalogStatusOf } = ServiceCatalog;
const normalize = ProviderServiceAccess.normalizeStatus;
const populateStaff = (path) => ({ path, select: 'name email role', options: { includeInactive: true } });
const unique = (values) => [...new Set(values.filter(Boolean).map(String))];
const byId = (docs) => new Map(docs.map((doc) => [String(doc._id), doc]));

// A v3 status list plus the legacy/canonical aliases that mean the same
const withLegacy = (statuses) => {
  const out = new Set(statuses);
  if (out.has('submitted')) {
    out.add('requested');
    out.add('new');
  }
  if (out.has('action_required')) out.add('requirements_incomplete');
  if (out.has('requirements_incomplete')) out.add('action_required');
  if (out.has('assessment_scheduled')) out.add('in_assessment');
  return [...out];
};

const BEFORE_ASSESSMENT = [
  'new',
  'submitted',
  'under_review',
  'action_required',
  'requirements_incomplete',
  'resubmitted_pending_review',
  'assessment_pending',
];
const NEXT_STEP_TEXT = {
  practical: 'تقييم عملي هيتحدد ميعاده',
  none: 'الموافقة النهائية',
};
const NEXT_STEP_TEXT_EN = {
  practical: 'A practical assessment appointment will be scheduled',
  none: 'Final approval',
};

// ---------- helpers ----------

const findAccess = async (id) => {
  const access = await ProviderServiceAccess.findById(id);
  if (!access || access.status === 'draft') throw new AppError('No service application found with that ID', 404);
  return access;
};

const findCatalog = async (access) => {
  const catalog = await ServiceCatalog.findById(access.catalogId).lean();
  if (!catalog) throw new AppError('The service of this application no longer exists', 400);
  return catalog;
};

const requireStatus = (access, allowed, action) => {
  if (!withLegacy(allowed).includes(access.status)) {
    throw new AppError(`You cannot ${action} an application that is ${normalize(access.status)}`, 400, {
      code: 'INVALID_STATUS',
    });
  }
};

// The conditional write every action uses: only if the status is still one of `from`
const move = async (ctx, access, from, set, { note, unset, session } = {}) => {
  const status = set.status ?? access.status;
  const update = {
    $set: set,
    $push: { history: { status, at: new Date(), actor: 'admin', by: ctx.staff._id, ...(note ? { note } : {}) } },
  };
  if (unset) update.$unset = unset;
  const saved = await ProviderServiceAccess.findOneAndUpdate(
    { _id: access._id, status: trusted({ $in: withLegacy(from) }) },
    update,
    { returnDocument: 'after', runValidators: true, session }
  );
  if (!saved) throw new AppError(CHANGED_MEANWHILE, 409);
  return saved;
};

const audit = (ctx, action, access, catalog, meta = {}) =>
  auditService.record(ctx, action, {
    target: access._id,
    targetModel: 'ProviderServiceAccess',
    meta: { serviceAccessId: access._id, catalogCode: catalog?.code, ...meta },
  });

const notify = (access, type, variant, vars = {}, entityId = access._id, at = new Date()) =>
  notifyProvider(access.providerId, type, {
    variant,
    entityType: 'service_access',
    entityId,
    eventKey: eventKey(`${type}:${variant}`, entityId, at),
    vars,
  });

// Follow the live catalog before requirements approval; preserve recorded assessment and explicit Admin overrides.
const effectiveAssessment = (access, catalog) => {
  const fromCatalog = catalog ? assessmentOf(catalog) : { required: true };
  const catalogType = fromCatalog.required ? 'practical' : 'none';
  const rawType = access.assessment?.overridden === true || access.documentsApprovedAt ? (access.assessment?.type || catalogType) : catalogType;
  const type = rawType === 'online' ? 'practical' : rawType;
  return { type, catalogType };
};

const serviceDocKeys = (catalog) => new Set((catalog?.requirementsDetail?.documents || []).map((d) => d.key));

const filterServiceScopedDocuments = (catalog, documents, serviceAccessId = null) => {
  const keys = serviceDocKeys(catalog);
  if (!keys.size) return [];
  return documents.filter((doc) => {
    if (!keys.has(doc.requirementKey || doc.documentType)) return false;
    if (serviceAccessId) {
      return Boolean(doc.serviceAccessId) && String(doc.serviceAccessId) === String(serviceAccessId);
    }
    return true;
  });
};

const formatStaffUser = (staff) =>
  staff && typeof staff === 'object'
    ? { id: staff._id, name: staff.name, email: staff.email, role: staff.role }
    : null;

const docStateFromStatus = (status) => {
  if (status === 'approved' || status === 'accepted') return 'approved';
  if (status === 'resubmitted_pending_review') return 'resubmitted_pending_review';
  if (status === 'pending' || status === 'pending_review') return 'pending';
  return 'rejected';
};

// The documents the service asks for, with the latest version state & full review history per key
const serviceDocumentsOf = (catalog, documents, serviceAccessId = null) => {
  const scoped = filterServiceScopedDocuments(catalog, documents, serviceAccessId);
  return (catalog.requirementsDetail?.documents || []).map((requirement) => {
    const docs = scoped
      .filter((doc) => (doc.requirementKey || doc.documentType) === requirement.key)
      .sort((a, b) => (b.version || 1) - (a.version || 1) || new Date(b.createdAt) - new Date(a.createdAt));
    const latest = docs.find((doc) => doc.isActiveVersion !== false) || null;
    const state = latest && (!requirement.expiryRequired || latest.expiresAt) && (!latest.expiresAt || new Date(latest.expiresAt).getTime() > Date.now()) ? docStateFromStatus(latest.status) : 'missing';
    return {
      key: requirement.key,
      nameAr: requirement.nameAr,
      nameEn: requirement.nameEn,
      description: requirement.description || null,
      acceptedFormats: requirement.acceptedFormats?.length ? requirement.acceptedFormats : ['pdf', 'jpg', 'jpeg', 'png'],
      maxSizeMb: requirement.maxSizeMb || 5,
      expiryRequired: requirement.expiryRequired === true,
      required: requirement.required !== false,
      state,
      rawStatus: latest?.status || null,
      version: latest?.version || (docs.length || 1),
      replacementRequired: state === 'rejected',
      latestDocumentId: latest?._id || null,
      fileName: latest?.fileName || null,
      uploadedAt: latest?.createdAt || null,
      expiresAt: latest?.expiresAt || null,
      reviewedAt: latest?.reviewedAt || null,
      reviewedBy: formatStaffUser(latest?.reviewedBy),
      rejectionReason: latest?.rejectionReason || null,
      documentIds: docs.map((doc) => doc._id),
      history: docs.map((doc) => ({
        id: doc._id,
        version: doc.version || 1,
        isActiveVersion: doc.isActiveVersion !== false,
        fileName: doc.fileName,
        status: doc.status,
        uploadedAt: doc.createdAt,
        expiresAt: doc.expiresAt || null,
        reviewedAt: doc.reviewedAt || null,
        reviewedBy: formatStaffUser(doc.reviewedBy),
        rejectionReason: doc.rejectionReason || null,
      })),
    };
  });
};

const documentsSummaryOf = (serviceDocuments) => {
  const required = serviceDocuments.filter((doc) => doc.required);
  const pool = required;
  const approved = pool.filter((d) => d.state === 'approved').length;
  const pendingReview = pool.filter((d) => d.state === 'pending').length;
  const resubmitted = pool.filter((d) => d.state === 'resubmitted_pending_review').length;
  const rejected = pool.filter((d) => d.state === 'rejected').length;
  const missing = pool.filter((d) => d.state === 'missing').length;
  return {
    total: pool.length,
    totalAll: serviceDocuments.length,
    approved,
    pending: pendingReview + resubmitted,
    pendingReview,
    resubmitted,
    rejected,
    missing,
    allApproved: pool.length === 0 ? true : approved === pool.length,
    optionalRejected: serviceDocuments.filter((d) => !d.required && d.state === 'rejected').length,
  };
};

const assertMandatoryDocumentsApproved = async (access, catalog) => {
  const documents = await ProviderDocument.find({ providerId: access.providerId, serviceAccessId: access._id })
    .sort({ version: -1, createdAt: -1, _id: -1 })
    .lean();
  const missing = serviceDocumentsOf(catalog, documents, access._id).filter((doc) => doc.required && doc.state !== 'approved');
  if (missing.length) {
    throw new AppError('Approve all mandatory service documents first before scheduling or completing the practical assessment', 400, {
      code: 'DOCUMENTS_NOT_APPROVED',
      details: missing.map((doc) => `document_not_approved:${doc.key}`),
    });
  }
  return documents;
};

// Everything that stops direct manual approval (when practical assessment is not required)
const approvalBlockers = ({ access, catalog, provider, serviceDocuments, latestExam }) => {
  const blockers = [];
  if (!provider?.isApproved) blockers.push('provider_not_verified');
  if (catalogStatusOf(catalog) === 'archived') blockers.push('service_archived');
  if (!(catalog.professionIds || []).some((id) => String(id) === String(provider?.professionId))) blockers.push('provider_type_not_eligible');
  serviceDocuments.filter((doc) => doc.required && doc.state !== 'approved').forEach((doc) => blockers.push(`document_not_approved:${doc.key}`));
  const legacy = ['requested', 'in_assessment'].includes(access.status);
  if (!legacy && access.requirementsStatus !== 'met') blockers.push('requirements_not_met');
  const { type } = effectiveAssessment(access, catalog);
  if (type !== 'none') {
    const passed = legacy ? latestExam?.result === 'passed' : access.status === 'passed' && access.assessment?.result === 'passed';
    if (!passed) blockers.push('assessment_not_passed');
  }
  return blockers;
};

// The actions the admin can take now (the web shows only these buttons)
const actionsFor = (access, assessmentType, docSummary = null) => {
  const status = normalize(access.status);
  const docsMandatoryApproved = docSummary
    ? docSummary.allApproved === true || (docSummary.missing === 0 && docSummary.pending === 0 && docSummary.rejected === 0)
    : access.requirementsStatus === 'met';
  const actions = [];
  if (status === 'submitted') actions.push('start_review');
  if (['submitted', 'under_review', 'action_required', 'resubmitted_pending_review'].includes(status) && access.requirementsStatus !== 'met') {
    actions.push('approve_requirements');
  }
  if (BEFORE_ASSESSMENT.includes(status)) actions.push('request_info', 'set_assessment');
  if (assessmentType === 'practical' && (status === 'assessment_pending' || (BEFORE_ASSESSMENT.includes(status) && docsMandatoryApproved))) {
    actions.push('schedule_practical');
  }
  if (['assessment_scheduled', 'assessment_in_progress'].includes(status) && assessmentType === 'practical') {
    if (status === 'assessment_scheduled') actions.push('start_practical');
    actions.push('reschedule_practical', 'record_result', 'cancel_practical');
  }
  if (status === 'passed' || ['requested', 'in_assessment'].includes(access.status)) actions.push('approve');
  if (OPEN_ACCESS_STATUSES.includes(access.status)) actions.push('reject');
  if (status === 'approved') actions.push('revoke');
  return actions;
};

const serializeExam = (exam) => ({
  id: exam._id,
  title: exam.title || null,
  examType: exam.examType,
  scheduledAt: exam.scheduledAt,
  durationMinutes: exam.durationMinutes || null,
  timezone: exam.timezone || 'Africa/Cairo',
  meetingPlatform: exam.examType === 'online' ? exam.meetingPlatform || null : null,
  meetingUrl: exam.examType === 'online' ? exam.meetingUrl || null : null,
  locationName: exam.examType === 'offline' ? exam.locationName || null : null,
  location: exam.examType === 'offline' ? exam.location || null : null,
  governorate: exam.examType === 'offline' ? exam.governorate || null : null,
  locationDetails: exam.examType === 'offline' ? exam.locationDetails || null : null,
  description: exam.description || null,
  instructions: exam.description || null,
  examinerName: exam.examinerName || null,
  evaluatorName: exam.examinerName || null,
  requiredSkills: exam.requiredSkills || [],
  criteria: exam.criteria || [],
  checklist: exam.checklist || [],
  status: exam.status,
  result: exam.result,
  overallScore: exam.overallScore ?? null,
  feedback: exam.feedback || null,
  notes: exam.notes || null,
  completedAt: exam.completedAt || null,
  confirmedAt: exam.confirmedAt || null,
  resultRecordedAt: exam.resultRecordedAt || null,
  resultRecordedBy: formatStaffUser(exam.resultRecordedBy),
  reschedulingHistory: (exam.reschedulingHistory || []).map((entry) => ({
    examType: entry.examType,
    scheduledAt: entry.scheduledAt,
    durationMinutes: entry.durationMinutes || null,
    timezone: entry.timezone || 'Africa/Cairo',
    meetingPlatform: entry.meetingPlatform || null,
    meetingUrl: entry.meetingUrl || null,
    locationName: entry.locationName || null,
    location: entry.location || null,
    governorate: entry.governorate || null,
    locationDetails: entry.locationDetails || null,
    description: entry.description || null,
    rescheduledAt: entry.rescheduledAt,
    rescheduledBy: formatStaffUser(entry.rescheduledBy),
    reason: entry.reason || null,
  })),
  rescheduleRequest: exam.rescheduleRequest || null,
  createdBy: formatStaffUser(exam.createdBy),
  reviewedBy: formatStaffUser(exam.reviewedBy),
  createdAt: exam.createdAt,
  updatedAt: exam.updatedAt,
});

// ---------- reading ----------

// GET /service-applications?status=open|all|<status>&docStatus=&catalogId=&categoryId=&providerId=&professionId=&assessmentType=&assessmentStatus=&from=&to=&sortBy=&sortOrder=&q=&page=&limit=
// The open queue is oldest first; anything else is the latest change first.
exports.list = async (query) => {
  const { page, limit, skip } = paginate(query);
  const status = query.status ?? 'open';
  const docStatusFilter = query.docStatus && query.docStatus !== 'all' ? query.docStatus : null;
  const filter = {};
  if (status === 'open') filter.status = trusted({ $in: OPEN_ACCESS_STATUSES });
  else if (status === 'all') filter.status = trusted({ $ne: 'draft' });
  else if (status === 'needs_scheduling') {
    filter.status = 'assessment_pending';
    filter['assessment.type'] = trusted({ $ne: 'none' });
  } else if (status === 'scheduled') {
    filter.status = trusted({ $in: withLegacy(['assessment_scheduled', 'assessment_in_progress']) });
  } else if (status === 'completed') {
    filter.status = trusted({ $in: ['approved', 'failed', 'passed', 'rejected'] });
    filter['assessment.result'] = trusted({ $in: ['passed', 'failed'] });
  } else {
    filter.status = trusted({ $in: withLegacy([normalize(status)]) });
  }
  if (query.catalogId) filter.catalogId = query.catalogId;
  else if (query.categoryId) {
    const categoryCatalogs = await ServiceCatalog.find({ categoryId: query.categoryId }).select('_id').limit(500).lean();
    filter.catalogId = trusted({ $in: categoryCatalogs.map((c) => c._id) });
  }
  if (query.assessmentType) filter['assessment.type'] = query.assessmentType;
  if (query.assessmentStatus) filter['assessment.status'] = query.assessmentStatus;
  if (query.from || query.to) {
    const range = {};
    if (query.from) range.$gte = new Date(query.from);
    if (query.to) {
      const end = new Date(query.to);
      if (/^\d{4}-\d{2}-\d{2}$/.test(String(query.to))) end.setUTCHours(23, 59, 59, 999);
      range.$lte = end;
    }
    filter.requestedAt = trusted(range);
  }

  // provider & search filters (name search, provider type, service code/name, or Application ID)
  if (query.providerId) filter.providerId = query.providerId;
  else if (query.professionId) {
    const providers = await ProviderProfile.find({ professionId: query.professionId }).select('_id').limit(500).lean();
    filter.providerId = trusted({ $in: providers.map((p) => p._id) });
  }
  if (query.q) {
    const pattern = new RegExp(escapeRegex(query.q), 'i');
    const [matchedProviders, matchedCatalogs] = await Promise.all([
      ProviderProfile.find({ fullName: pattern }).select('_id').limit(300).lean(),
      ServiceCatalog.find({ $or: [{ code: pattern }, { nameAr: pattern }, { nameEn: pattern }] }).select('_id').limit(300).lean(),
    ]);
    const orClauses = [
      { providerId: trusted({ $in: matchedProviders.map((p) => p._id) }) },
      { catalogId: trusted({ $in: matchedCatalogs.map((c) => c._id) }) },
    ];
    if (isId(query.q)) orClauses.push({ _id: query.q });
    filter.$or = orClauses;
  }

  const queue = status === 'open' || OPEN_ACCESS_STATUSES.includes(status);
  const sortField = ['requestedAt', 'updatedAt', 'status'].includes(query.sortBy) ? query.sortBy : queue ? 'requestedAt' : 'updatedAt';
  const sortDir = query.sortOrder === 'asc' ? 1 : query.sortOrder === 'desc' ? -1 : queue ? 1 : -1;
  const sort = { [sortField]: sortDir, _id: sortDir };

  const [allMatchingAccesses, rawSummary] = await Promise.all([
    docStatusFilter
      ? ProviderServiceAccess.find(filter).sort(sort).limit(1000).lean()
      : ProviderServiceAccess.find(filter).sort(sort).skip(skip).limit(limit).lean(),
    ProviderServiceAccess.aggregate([
      { $match: query.assessmentOnly ? { status: { $in: ['assessment_pending','assessment_scheduled','assessment_in_progress','approved','failed','passed','rejected'] }, 'assessment.type':'practical' } : { status: trusted({ $ne: 'draft' }) } },
      { $group: { _id: '$status', count: { $sum: 1 } } },
    ]),
  ]);

  let accesses = allMatchingAccesses;
  let total = docStatusFilter ? allMatchingAccesses.length : await ProviderServiceAccess.countDocuments(filter);

  const summary = {
    total: 0,
    submitted: 0,
    under_review: 0,
    action_required: 0,
    resubmitted_pending_review: 0,
    requirements_incomplete: 0,
    assessment_pending: 0,
    assessment_scheduled: 0,
    assessment_in_progress: 0,
    passed: 0,
    failed: 0,
    approved: 0,
    rejected: 0,
    revoked: 0,
    needs_scheduling: 0,
    scheduled: 0,
    completed: 0,
  };
  rawSummary.forEach((row) => {
    const key = normalize(row._id);
    if (Object.prototype.hasOwnProperty.call(summary, key)) summary[key] += row.count;
    if (key === 'action_required') summary.requirements_incomplete += row.count;
    summary.total += row.count;
  });
  summary.needs_scheduling = summary.assessment_pending;
  summary.scheduled = summary.assessment_scheduled + summary.assessment_in_progress;
  summary.completed = summary.approved + summary.failed;

  if (docStatusFilter && allMatchingAccesses.length) {
    const [candidateCatalogs, candidateDocs] = await Promise.all([
      ServiceCatalog.find({ _id: trusted({ $in: unique(allMatchingAccesses.map((a) => a.catalogId)) }) })
        .select('requirementsDetail.documents')
        .lean(),
      ProviderDocument.find({ serviceAccessId: trusted({ $in: allMatchingAccesses.map((a) => a._id) }) })
        .select('serviceAccessId documentType requirementKey status version isActiveVersion createdAt')
        .sort({ version: -1, createdAt: -1, _id: -1 })
        .lean(),
    ]);
    const candCatOf = byId(candidateCatalogs);
    const docsByAccess = new Map();
    candidateDocs.forEach((d) => {
      const k = String(d.serviceAccessId);
      if (!docsByAccess.has(k)) docsByAccess.set(k, []);
      docsByAccess.get(k).push(d);
    });
    const matchesDocFilter = (access) => {
      const cat = candCatOf.get(String(access.catalogId));
      if (!cat) return false;
      const docStates = serviceDocumentsOf(cat, docsByAccess.get(String(access._id)) || [], access._id);
      const sum = documentsSummaryOf(docStates);
      if (docStatusFilter === 'missing') return sum.missing > 0;
      if (docStatusFilter === 'pending' || docStatusFilter === 'pending_review') return sum.pendingReview > 0 || sum.pending > 0;
      if (docStatusFilter === 'resubmitted' || docStatusFilter === 'resubmitted_pending_review') return sum.resubmitted > 0;
      if (docStatusFilter === 'rejected' || docStatusFilter === 'replacement_required') return sum.rejected > 0 || sum.optionalRejected > 0;
      if (docStatusFilter === 'accepted' || docStatusFilter === 'approved') return sum.allApproved;
      return true;
    };
    const filteredAccesses = allMatchingAccesses.filter(matchesDocFilter);
    total = filteredAccesses.length;
    accesses = filteredAccesses.slice(skip, skip + limit);
  }

  const providerIds = unique(accesses.map((a) => a.providerId));
  const accessIds = accesses.map((a) => a._id);
  const [providers, catalogs, exams, docs] = await Promise.all([
    ProviderProfile.find({ _id: trusted({ $in: providerIds }) })
      .select('fullName photoUrl professionId yearsOfExperience isApproved')
      .lean(),
    ServiceCatalog.find({ _id: trusted({ $in: unique(accesses.map((a) => a.catalogId)) }) })
      .select('code nameAr nameEn categoryId assessment requiresPracticalExam requirementsDetail.documents')
      .lean(),
    PracticalExam.find({ serviceAccessId: trusted({ $in: accessIds }) })
      .select('serviceAccessId examType status result scheduledAt timezone meetingPlatform meetingUrl locationName location governorate')
      .sort({ createdAt: -1, _id: -1 })
      .lean(),
    accessIds.length
      ? ProviderDocument.find({ serviceAccessId: trusted({ $in: accessIds }) })
          .select('serviceAccessId providerId documentType requirementKey status version isActiveVersion createdAt')
          .sort({ version: -1, createdAt: -1, _id: -1 })
          .lean()
      : [],
  ]);
  const [professions, categories] = await Promise.all([
    Promise.resolve(
      byId(await Profession.find({ _id: trusted({ $in: unique(providers.map((p) => p.professionId)) }) }).select('code nameAr nameEn').lean())
    ),
    Promise.resolve(
      byId(await ServiceCategory.find({ _id: trusted({ $in: unique(catalogs.map((c) => c.categoryId)) }) }).select('code nameAr nameEn').lean())
    ),
  ]);
  const providerOf = byId(providers);
  const catalogOf = byId(catalogs);
  const docsByAccess = new Map();
  docs.forEach((doc) => {
    const k = String(doc.serviceAccessId);
    if (!docsByAccess.has(k)) docsByAccess.set(k, []);
    docsByAccess.get(k).push(doc);
  });
  const latestExam = new Map();
  exams.forEach((exam) => {
    if (!latestExam.has(String(exam.serviceAccessId))) latestExam.set(String(exam.serviceAccessId), exam); // newest first
  });

  const items = accesses.map((access) => {
    const provider = providerOf.get(String(access.providerId));
    const catalog = catalogOf.get(String(access.catalogId));
    const category = catalog?.categoryId ? categories.get(String(catalog.categoryId)) : null;
    const exam = latestExam.get(String(access._id));
    const profession = provider && professions.get(String(provider.professionId));
    const assessment = catalog ? effectiveAssessment(access, catalog) : { type: access.assessment?.type || null };
    const normalized = normalize(access.status);
    const appDocs = docsByAccess.get(String(access._id)) || [];
    const docStates = catalog ? serviceDocumentsOf(catalog, appDocs, access._id) : [];
    const docsSummary = documentsSummaryOf(docStates);
    return {
      id: access._id,
      status: normalized,
      requestedAt: access.requestedAt,
      updatedAt: access.updatedAt,
      reviewedAt: access.reviewedAt || null,
      reviewStartedAt: access.reviewStartedAt || null,
      documentsApprovedAt: access.documentsApprovedAt || null,
      approvedAt: access.approvedAt || null,
      failedAt: access.failedAt || null,
      provider: provider
        ? {
            id: provider._id,
            fullName: provider.fullName,
            photoUrl: provider.photoUrl || null,
            isApproved: provider.isApproved === true,
            yearsOfExperience: provider.yearsOfExperience ?? null,
            profession: profession ? { id: profession._id, code: profession.code, nameAr: profession.nameAr, nameEn: profession.nameEn } : null,
          }
        : null,
      service: catalog ? { id: catalog._id, code: catalog.code, nameAr: catalog.nameAr, nameEn: catalog.nameEn } : null,
      category: category ? { id: category._id, code: category.code, nameAr: category.nameAr, nameEn: category.nameEn } : null,
      documentsSummary: docsSummary,
      requirementsStatus: access.requirementsStatus || 'pending',
      assessment: {
        type: assessment.type,
        overridden: access.assessment?.overridden === true,
        status: access.assessment?.status || (normalized === 'assessment_scheduled' ? 'scheduled' : 'pending'),
        result: access.assessment?.result || exam?.result || 'pending',
        scorePercent: access.assessment?.scorePercent ?? null,
        scheduledAt: exam && ['scheduled', 'confirmed'].includes(exam.status) ? exam.scheduledAt : exam?.scheduledAt || null,
        examId: exam?._id || null,
        examType: exam?.examType || null,
        examStatus: exam?.status || null,
        meetingPlatform: exam?.examType === 'online' ? exam.meetingPlatform || null : null,
        meetingUrl: exam?.examType === 'online' ? exam.meetingUrl || null : null,
        locationName: exam?.examType === 'offline' ? exam.locationName || null : null,
        location: exam?.examType === 'offline' ? exam.location || null : null,
      },
      finalApproval: ['approved', 'failed', 'rejected', 'revoked'].includes(normalized) ? normalized : 'pending',
    };
  });
  return { applications: items, summary, total, page };
};

// GET /service-applications/:id   everything the review page shows
exports.detail = async (id) => {
  const access = await ProviderServiceAccess.findById(id)
    .populate(populateStaff('reviewedBy'))
    .populate(populateStaff('reviewStartedBy'))
    .populate(populateStaff('documentsApprovedBy'))
    .populate(populateStaff('resultRecordedBy'))
    .populate(populateStaff('revokedBy'))
    .populate(populateStaff('internalNotes.createdBy'))
    .lean();
  if (!access || access.status === 'draft') throw new AppError('No service application found with that ID', 404);
  const catalog = await ServiceCatalog.findById(access.catalogId).lean();
  const provider = await ProviderProfile.findById(access.providerId).lean();
  const [profession, category, application, allDocuments, exams, approvedRows] = await Promise.all([
    provider?.professionId ? Profession.findById(provider.professionId).lean() : null,
    catalog?.categoryId ? ServiceCategory.findById(catalog.categoryId).select('code nameAr nameEn').lean() : null,
    ProviderApplication.findOne({ providerId: access.providerId }).select('status reviewedAt').lean(),
    ProviderDocument.find({ providerId: access.providerId, serviceAccessId: access._id })
      .populate(populateStaff('reviewedBy'))
      .sort({ version: -1, createdAt: -1, _id: -1 })
      .lean(),
    PracticalExam.find({ serviceAccessId: access._id })
      .sort({ createdAt: -1, _id: -1 })
      .populate(populateStaff('createdBy'))
      .populate(populateStaff('reviewedBy'))
      .populate(populateStaff('resultRecordedBy'))
      .populate(populateStaff('reschedulingHistory.rescheduledBy'))
      .lean(),
    ProviderServiceAccess.find({ providerId: access.providerId, status: 'approved' }).select('catalogId approvedAt reviewedAt').lean(),
  ]);
  const documents = filterServiceScopedDocuments(catalog, allDocuments, access._id);
  const approvedCatalogs = approvedRows.length
    ? byId(await ServiceCatalog.find({ _id: trusted({ $in: unique(approvedRows.map((r) => r.catalogId)) }) }).select('code nameAr nameEn').lean())
    : new Map();
  const assessment = catalog ? effectiveAssessment(access, catalog) : { type: null };
  const serviceDocuments = catalog ? serviceDocumentsOf(catalog, documents, access._id) : [];
  // Advisory metadata is independent of the approval rules. Any AI/DB read failure leaves manual review intact.
  let advisoryMap = new Map();
  try { advisoryMap = await require('./serviceDocumentAdvisoryReview').load(access, provider, catalog, documents); } catch { /* manual review */ }
  for (const item of serviceDocuments) {
    const advisory = advisoryMap.get(String(item.latestDocumentId));
    if (advisory && ['pending','resubmitted_pending_review'].includes(item.state)) item.advisory = advisory;
  }
  const documentsSummary = documentsSummaryOf(serviceDocuments);
  const requiredYears = catalog?.requirementsDetail?.experienceYears ?? null;
  const blockers = catalog ? approvalBlockers({ access, catalog, provider, serviceDocuments, latestExam: exams[0] }) : ['service_missing'];

  // labels strictly for service-specific required documents
  const labels = new Map();
  (catalog?.requirementsDetail?.documents || []).forEach((item) => labels.set(item.key, item.nameAr));

  return {
    application: {
      id: access._id,
      status: normalize(access.status),
      rawStatus: access.status,
      requestedAt: access.requestedAt,
      providerNote: access.providerNote || null,
      requirementsStatus: access.requirementsStatus || 'pending',
      requirementsNote: access.requirementsNote || null,
      infoRequest: access.infoRequest || null,
      internalNotes: (access.internalNotes || []).map((entry) => ({
        id: entry._id,
        note: entry.note,
        createdAt: entry.createdAt,
        createdBy: formatStaffUser(entry.createdBy),
      })),
      assessment: {
        type: assessment.type,
        catalogType: assessment.catalogType,
        overridden: access.assessment?.overridden === true,
        status: access.assessment?.status || null,
        result: access.assessment?.result || null,
        scheduledTimezone: access.assessment?.scheduledTimezone || exams[0]?.timezone || 'Africa/Cairo',
      },
      reviewedAt: access.reviewedAt || null,
      reviewedBy: formatStaffUser(access.reviewedBy),
      reviewStartedAt: access.reviewStartedAt || null,
      reviewStartedBy: formatStaffUser(access.reviewStartedBy),
      documentsApprovedAt: access.documentsApprovedAt || null,
      documentsApprovedBy: formatStaffUser(access.documentsApprovedBy),
      approvedAt: access.approvedAt || null,
      failedAt: access.failedAt || null,
      resultRecordedAt: access.resultRecordedAt || null,
      resultRecordedBy: formatStaffUser(access.resultRecordedBy),
      rejectionReason: access.rejectionReason || null,
      revokedAt: access.revokedAt || null,
      revokedBy: formatStaffUser(access.revokedBy),
      revocationReason: access.revocationReason || null,
      history: access.history || [],
      createdAt: access.createdAt,
      updatedAt: access.updatedAt,
    },
    provider: provider
      ? {
          id: provider._id,
          fullName: provider.fullName,
          photoUrl: provider.photoUrl || null,
          bio: provider.bio || null,
          yearsOfExperience: provider.yearsOfExperience ?? null,
          education: provider.education || [],
          certifications: provider.certifications || [],
          serviceArea: provider.serviceArea || null,
          ratingAvg: provider.ratingAvg ?? null,
          ratingCount: provider.ratingCount || 0,
          isApproved: provider.isApproved === true,
          generalApplication: application ? { id: application._id, status: application.status } : null,
          profession: profession ? { id: profession._id, code: profession.code, nameAr: profession.nameAr, nameEn: profession.nameEn } : null,
          approvedServices: approvedRows
            .map((row) => {
              const cat = approvedCatalogs.get(String(row.catalogId));
              return cat ? { id: cat._id, code: cat.code, nameAr: cat.nameAr, nameEn: cat.nameEn, approvedAt: row.approvedAt || row.reviewedAt || null } : null;
            })
            .filter(Boolean),
        }
      : null,
    service: catalog
      ? {
          id: catalog._id,
          code: catalog.code,
          nameAr: catalog.nameAr,
          nameEn: catalog.nameEn,
          shortDescriptionAr: catalog.shortDescriptionAr || null,
          shortDescriptionEn: catalog.shortDescriptionEn || null,
          descriptionAr: catalog.descriptionAr || null,
          descriptionEn: catalog.descriptionEn || null,
          category: category ? { id: category._id, code: category.code, nameAr: category.nameAr, nameEn: category.nameEn } : null,
          coverage: catalog.coverage || null,
          pricing: catalog.pricing || null,
          status: catalogStatusOf(catalog),
          requirementsDetail: catalog.requirementsDetail || null,
          requirements: catalog.requirements || [],
          practicalChecklist: catalog.practicalChecklist || [],
          assessment: assessmentOf(catalog),
        }
      : null,
    requirementChecks: [
      { key: 'general_verification', met: provider?.isApproved === true },
      {
        key: 'provider_type',
        met: !!catalog && (catalog.professionIds || []).some((pid) => String(pid) === String(provider?.professionId)),
      },
      {
        key: 'experience',
        required: requiredYears,
        actual: provider?.yearsOfExperience ?? null,
        met: requiredYears === null || (provider?.yearsOfExperience ?? 0) >= requiredYears,
      },
    ],
    serviceDocuments,
    documents: documents.map((doc) => ({
      id: doc._id,
      serviceAccessId: doc.serviceAccessId || null,
      version: doc.version || 1,
      isActiveVersion: doc.isActiveVersion !== false,
      documentType: doc.documentType,
      requirementKey: doc.requirementKey || null,
      label: labels.get(doc.requirementKey || doc.documentType) || documentLabel(doc.documentType),
      fileName: doc.fileName,
      status: doc.status,
      rejectionReason: doc.rejectionReason || null,
      expiresAt: doc.expiresAt || null,
      reviewedAt: doc.reviewedAt || null,
      reviewedBy: formatStaffUser(doc.reviewedBy),
      applicationId: doc.applicationId || null,
      createdAt: doc.createdAt,
    })),
    practicalExams: exams.map(serializeExam),
    blockers,
    readyToApprove: blockers.length === 0,
    actions: actionsFor(access, assessment.type, documentsSummary),
  };
};

// ---------- review actions ----------

// PATCH /:id/start-review   submitted/new -> under_review
exports.startReview = async (ctx, id) => {
  const access = await findAccess(id);
  requireStatus(access, ['submitted'], 'start reviewing');
  const catalog = await findCatalog(access);
  const now = new Date();
  const saved = await move(
    ctx,
    access,
    ['submitted'],
    {
      status: 'under_review',
      requirementsStatus: 'pending',
      reviewStartedAt: now,
      reviewStartedBy: ctx.staff._id,
    },
    { note: 'application review started' }
  );
  await audit(ctx, 'service_access.review_started', saved, catalog);
  await notify(saved, 'service_application_update', 'under_review', { serviceName: catalog.nameAr, serviceNameEn: catalog.nameEn });
  return exports.detail(saved._id);
};

// PATCH /:id/requirements/approve   requirements met: next step is Practical Assessment Appointment
exports.approveRequirements = async (ctx, id, { note }) => {
  const access = await findAccess(id);
  const allowedFrom = ['submitted', 'under_review', 'action_required', 'resubmitted_pending_review'];
  requireStatus(access, allowedFrom, 'approve the documents of');
  const catalog = await findCatalog(access);
  await assertMandatoryDocumentsApproved(access, catalog);
  const now = new Date();
  const { type } = effectiveAssessment(access, catalog);
  const set = {
    requirementsStatus: 'met',
    documentsApprovedAt: now,
    documentsApprovedBy: ctx.staff._id,
    'assessment.type': type,
  };
  if (note) set.requirementsNote = note;
  if (type === 'none') {
    Object.assign(set, { status: 'passed', 'assessment.status': 'not_required', 'assessment.result': 'passed' });
  } else {
    Object.assign(set, { status: 'assessment_pending', 'assessment.status': 'pending', 'assessment.result': 'pending' });
  }
  const saved = await move(ctx, access, allowedFrom, set, {
    note: note || (type === 'none' ? 'All mandatory service documents approved — ready for final decision' : 'All mandatory service documents approved — ready for practical assessment scheduling'),
  });
  await audit(ctx, 'service_access.requirements_approved', saved, catalog, { assessmentType: type });
  await notify(saved, 'service_application_update', type === 'none' ? 'ready_for_approval' : 'documents_approved', {
    serviceName: catalog.nameAr,
    serviceNameEn: catalog.nameEn,
    applicationId: saved._id,
    nextStep: NEXT_STEP_TEXT[type] || NEXT_STEP_TEXT.practical,
    nextStepEn: NEXT_STEP_TEXT_EN[type] || NEXT_STEP_TEXT_EN.practical,
  });
  return exports.detail(saved._id);
};

// PATCH /:id/request-info   { message }: the provider must add or replace documents or information
exports.requestInfo = async (ctx, id, { message }) => {
  const access = await findAccess(id);
  requireStatus(access, BEFORE_ASSESSMENT, 'request information on');
  const catalog = await findCatalog(access);
  const saved = await move(
    ctx,
    access,
    BEFORE_ASSESSMENT,
    {
      status: 'action_required',
      requirementsStatus: 'incomplete',
      infoRequest: { message, requestedAt: new Date(), requestedBy: ctx.staff._id },
    },
    { note: message }
  );
  await audit(ctx, 'service_access.info_requested', saved, catalog);
  await notify(saved, 'info_requested', 'default', { serviceName: catalog.nameAr, serviceNameEn: catalog.nameEn, message });
  return exports.detail(saved._id);
};

// PATCH /:id/assessment   { type: practical | none, note? }: override whether THIS provider needs a practical assessment
exports.setAssessment = async (ctx, id, { type, note }) => {
  const access = await findAccess(id);
  requireStatus(access, BEFORE_ASSESSMENT, 'change the assessment of');
  const catalog = await findCatalog(access);
  const { catalogType } = effectiveAssessment(access, catalog);
  const set = { 'assessment.type': type, 'assessment.overridden': type !== catalogType };
  if (access.requirementsStatus === 'met') {
    if (type === 'none') Object.assign(set, { status: 'passed', 'assessment.status': 'not_required', 'assessment.result': 'passed' });
    else Object.assign(set, { status: 'assessment_pending', 'assessment.status': 'pending', 'assessment.result': 'pending' });
  }
  const saved = await move(ctx, access, BEFORE_ASSESSMENT, set, { note: note || `assessment: ${type}` });
  await audit(ctx, 'service_access.assessment_assigned', saved, catalog, { type, overridden: type !== catalogType });
  return exports.detail(saved._id);
};

// ---------- practical assessment appointment ----------

const findExam = async (access, examId) => {
  const exam = await PracticalExam.findOne({ _id: examId, serviceAccessId: access._id });
  if (!exam) throw new AppError('No practical assessment found with that ID for this application', 404);
  return exam;
};

const notifyExamScheduled = (access, catalog, exam, variant = 'exam') =>
  notifyProvider(access.providerId, 'assessment_scheduled', {
    variant,
    entityType: 'assessment',
    entityId: exam._id,
    eventKey: eventKey(`assessment_scheduled:${variant}`, exam._id, exam.updatedAt || new Date()),
    vars: {
      scheduledAt: exam.scheduledAt,
      timezone: exam.timezone || 'Africa/Cairo',
      meetingPlatform: exam.examType === 'online' ? exam.meetingPlatform : undefined,
      meetingUrl: exam.examType === 'online' ? exam.meetingUrl : undefined,
      locationName: exam.examType === 'offline' ? exam.locationName : undefined,
      location: exam.examType === 'offline' ? exam.location : undefined,
      governorate: exam.examType === 'offline' ? exam.governorate : undefined,
      serviceName: catalog.nameAr,
      serviceNameEn: catalog.nameEn,
    },
  });

// POST /:id/practical-exams   schedule appointment (enforces mandatory approved service documents + single active slot)
exports.schedulePractical = async (ctx, id, body, extras = {}) => {
  const access = await findAccess(id);
  requireStatus(access, BEFORE_ASSESSMENT, 'schedule a practical assessment for');
  const catalog = await findCatalog(access);
  if (effectiveAssessment(access, catalog).type !== 'practical') {
    throw new AppError('This application does not require a practical assessment (enable assessment first)', 400);
  }
  await assertMandatoryDocumentsApproved(access, catalog);
  const activeExisting = await PracticalExam.exists({
    serviceAccessId: access._id,
    status: trusted({ $in: ['scheduled', 'confirmed'] }),
  });
  if (activeExisting) {
    throw new AppError('An active practical assessment appointment is already scheduled for this application', 409, {
      code: 'ACTIVE_APPOINTMENT_EXISTS',
    });
  }
  const application = await ProviderApplication.findOne({ providerId: access.providerId }).select('_id').lean();
  const schedule = readSchedule(body, 'examType', 'practical assessment', {}, SERVICE_EXAM_RULES);
  const checklist = extras.checklist || [];
  const assessment = assessmentOf(catalog);

  const { exam, saved } = await inTransaction(async (session) => {
    const [created] = await PracticalExam.create(
      [
        {
          ...schedule,
          durationMinutes: schedule.durationMinutes || 30,
          ...(application?._id ? { applicationId: application._id } : {}),
          serviceAccessId: access._id,
          providerId: access.providerId,
          catalogId: access.catalogId,
          title: extras.title || `التقييم العملي - ${catalog.nameAr}`,
          ...(checklist.length ? { checklist: checklist.map((entry) => ({ item: entry.item, maxScore: entry.maxScore || 10, passed: null, score: null })) } : {}),
          requiredSkills: extras.requiredSkills || assessment.requiredSkills || catalog.requirementsDetail?.skills || [],
          criteria: extras.criteria || assessment.criteria || [],
          notes: extras.notes || undefined,
          createdBy: ctx.staff._id,
          reviewedBy: ctx.staff._id,
        },
      ],
      { session }
    );
    const moved = await move(
      ctx,
      access,
      BEFORE_ASSESSMENT,
      {
        status: 'assessment_scheduled',
        requirementsStatus: 'met',
        'assessment.type': 'practical',
        'assessment.status': 'scheduled',
        'assessment.result': 'pending',
        'assessment.practicalExamId': created._id,
        'assessment.scheduledTimezone': schedule.timezone || 'Africa/Cairo',
      },
      { session, note: `practical assessment scheduled (${schedule.examType})` }
    );
    return { exam: created, saved: moved };
  });

  await auditService.record(ctx, 'service_exam.scheduled', {
    target: exam._id,
    targetModel: 'PracticalExam',
    meta: { serviceAccessId: saved._id, catalogCode: catalog.code, examType: exam.examType, scheduledAt: exam.scheduledAt },
  });
  await notifyExamScheduled(saved, catalog, exam, 'exam');
  return exports.detail(saved._id);
};

// PATCH /:id/practical-exams/:examId   reschedule or update meeting link / offline location / instructions / evaluator
exports.updatePractical = async (ctx, id, examId, body, extras = {}) => {
  const access = await findAccess(id);
  if (['approved', 'failed', 'rejected', 'revoked'].includes(normalize(access.status))) {
    throw new AppError(`Cannot reschedule assessment after application decision (${normalize(access.status)})`, 400);
  }
  const catalog = await findCatalog(access);
  const exam = await findExam(access, examId);
  if (!['scheduled', 'confirmed'].includes(exam.status)) throw new AppError(`This appointment is already ${exam.status}`, 400);
  const schedule = readSchedule(body, 'examType', 'practical assessment', exam, { ...SERVICE_EXAM_RULES, keepTimeIfMissing: true });
  const timeChanged = schedule.scheduledAt.getTime() !== exam.scheduledAt.getTime();
  const placeChanged =
    schedule.examType !== exam.examType ||
    schedule.meetingUrl !== exam.meetingUrl ||
    schedule.meetingPlatform !== exam.meetingPlatform ||
    schedule.location !== exam.location ||
    schedule.locationName !== exam.locationName ||
    schedule.governorate !== exam.governorate ||
    schedule.locationDetails !== exam.locationDetails;
  const instructionsChanged = schedule.description !== exam.description;
  const now = new Date();
  const previousSnapshot = {
    examType: exam.examType,
    scheduledAt: exam.scheduledAt,
    durationMinutes: exam.durationMinutes || 30,
    timezone: exam.timezone || 'Africa/Cairo',
    meetingPlatform: exam.meetingPlatform || undefined,
    meetingUrl: exam.meetingUrl || undefined,
    locationName: exam.locationName || undefined,
    location: exam.location || undefined,
    governorate: exam.governorate || undefined,
    locationDetails: exam.locationDetails || undefined,
    description: exam.description || undefined,
    rescheduledAt: now,
    rescheduledBy: ctx.staff._id,
    ...(extras.rescheduleReason ? { reason: extras.rescheduleReason } : {}),
  };
  const set = { ...schedule, reviewedBy: ctx.staff._id };
  const unset = {};
  if (schedule.examType === 'online') {
    unset.location = 1;
    unset.locationName = 1;
    unset.governorate = 1;
    unset.locationDetails = 1;
  } else {
    unset.meetingUrl = 1;
    unset.meetingPlatform = 1;
  }
  if (extras.title) set.title = extras.title;
  if (extras.checklist) set.checklist = extras.checklist.map((entry) => ({ item: entry.item, maxScore: entry.maxScore, passed: null, score: null }));
  if (extras.requiredSkills) set.requiredSkills = extras.requiredSkills;
  if (extras.criteria) set.criteria = extras.criteria;
  if (extras.notes !== undefined) set.notes = extras.notes;
  if (timeChanged || placeChanged) {
    set.status = 'scheduled';
    unset.confirmedAt = 1;
  }
  const update = {
    $set: set,
    $push: { reschedulingHistory: previousSnapshot },
  };
  if (Object.keys(unset).length) update.$unset = unset;
  const saved = await PracticalExam.findOneAndUpdate({ _id: exam._id, status: exam.status }, update, {
    returnDocument: 'after',
    runValidators: true,
  });
  if (!saved) throw new AppError(CHANGED_MEANWHILE, 409);
  const timelineNote = [
    `Practical assessment rescheduled (${exam.examType} ${exam.scheduledAt.toISOString()} -> ${saved.examType} ${saved.scheduledAt.toISOString()})`,
    extras.rescheduleReason ? `Reason: ${extras.rescheduleReason}` : null,
  ]
    .filter(Boolean)
    .join(' — ');
  await ProviderServiceAccess.updateOne(
    { _id: access._id },
    {
      $set: { 'assessment.scheduledTimezone': schedule.timezone || 'Africa/Cairo' },
      $push: {
        history: {
          status: normalize(access.status),
          at: now,
          actor: 'admin',
          by: ctx.staff._id,
          note: timelineNote,
          meta: {
            action: 'assessment_rescheduled',
            examId: exam._id,
            previous: { examType: exam.examType, scheduledAt: exam.scheduledAt, meetingUrl: exam.meetingUrl, location: exam.location },
            next: { examType: saved.examType, scheduledAt: saved.scheduledAt, meetingUrl: saved.meetingUrl, location: saved.location },
          },
        },
      },
    }
  );
  await auditService.record(ctx, timeChanged || placeChanged ? 'service_exam.rescheduled' : 'service_exam.updated', {
    target: saved._id,
    targetModel: 'PracticalExam',
    meta: { serviceAccessId: access._id, catalogCode: catalog.code, timeChanged, placeChanged, instructionsChanged },
  });
  if (timeChanged || placeChanged) await notifyExamScheduled(access, catalog, saved, 'exam_rescheduled');
  else if (instructionsChanged) await notifyExamScheduled(access, catalog, saved, 'exam_updated');
  return exports.detail(access._id);
};

// PATCH /:id/practical-exams/:examId/start   marks in progress (optional step before recording outcome)
exports.startPractical = async (ctx, id, examId) => {
  const access = await findAccess(id);
  const exam = await findExam(access, examId);
  if (!['scheduled', 'confirmed'].includes(exam.status)) throw new AppError(`This appointment is already ${exam.status}`, 400);
  const catalog = await findCatalog(access);
  const saved = await move(ctx, access, ['assessment_scheduled'], { status: 'assessment_in_progress', 'assessment.status': 'in_progress' });
  await audit(ctx, 'service_exam.updated', saved, catalog, { status: 'in_progress' });
  return exports.detail(saved._id);
};

// PATCH /:id/practical-exams/:examId/result   record final result & atomically activate or reject in ONE step
exports.recordPracticalResult = async (ctx, id, examId, input) => {
  const access = await findAccess(id);
  requireStatus(access, ['assessment_scheduled', 'assessment_in_progress'], 'record an assessment outcome for');
  const catalog = await findCatalog(access);
  const exam = await findExam(access, examId);
  if (!['scheduled', 'confirmed'].includes(exam.status)) throw new AppError(`This appointment is already ${exam.status}`, 400);

  const checklist = (exam.checklist || []).map((entry) => (entry.toObject ? entry.toObject() : { ...entry }));
  if (input.checklist && checklist.length) {
    if (input.checklist.length !== checklist.length) throw new AppError('checklist must have one entry per exam item, in order', 400);
    input.checklist.forEach((marks, index) => {
      if (marks.score !== undefined && marks.score > (checklist[index].maxScore || 10)) {
        throw new AppError(`checklist[${index}].score is above the item maximum (${checklist[index].maxScore || 10})`, 400);
      }
      Object.assign(checklist[index], marks);
    });
  }
  const { result } = input;
  const now = new Date();
  const completedAt = input.completedAt || now;

  if (result === 'passed') {
    const provider = await ProviderProfile.findById(access.providerId).select('isApproved professionId').lean();
    if (!provider?.isApproved) throw new AppError('Provider is not generally verified', 400, { code: 'NOT_READY_TO_APPROVE' });
    if (catalogStatusOf(catalog) === 'archived') throw new AppError('Archived service cannot be activated', 400, { code: 'NOT_READY_TO_APPROVE' });
    if (!(catalog.professionIds || []).some((pid) => String(pid) === String(provider.professionId))) {
      throw new AppError('Provider profession is not eligible for this service', 400, { code: 'NOT_READY_TO_APPROVE' });
    }
    await assertMandatoryDocumentsApproved(access, catalog);
  }

  const saved = await inTransaction(async (session) => {
    const examSet = {
      status: result === 'absent' ? 'absent' : 'completed',
      result,
      reviewedBy: ctx.staff._id,
      ...(result !== 'absent' ? { completedAt, resultRecordedAt: now, resultRecordedBy: ctx.staff._id } : {}),
      ...(checklist.length ? { checklist } : {}),
      ...(input.evaluatorName ? { examinerName: input.evaluatorName } : {}),
      ...(input.overallScore !== undefined ? { overallScore: input.overallScore } : {}),
      ...(input.feedback !== undefined ? { feedback: input.feedback } : result === 'failed' && input.rejectionReason ? { feedback: input.rejectionReason } : {}),
      ...(input.notes !== undefined ? { notes: input.notes } : {}),
    };
    const examSaved = await PracticalExam.findOneAndUpdate({ _id: exam._id, status: exam.status }, { $set: examSet }, {
      returnDocument: 'after',
      runValidators: true,
      session,
    });
    if (!examSaved) throw new AppError(CHANGED_MEANWHILE, 409);

    if (result === 'passed') {
      return move(
        ctx,
        access,
        ['assessment_scheduled', 'assessment_in_progress'],
        {
          status: 'approved',
          approvedAt: now,
          reviewedAt: now,
          reviewedBy: ctx.staff._id,
          resultRecordedAt: now,
          resultRecordedBy: ctx.staff._id,
          'assessment.type': 'practical',
          'assessment.status': 'completed',
          'assessment.result': 'passed',
        },
        { session, unset: { rejectionReason: 1 }, note: 'practical assessment passed — service approved' }
      );
    }

    if (result === 'failed') {
      return move(
        ctx,
        access,
        ['assessment_scheduled', 'assessment_in_progress'],
        {
          status: 'failed',
          failedAt: now,
          reviewedAt: now,
          reviewedBy: ctx.staff._id,
          resultRecordedAt: now,
          resultRecordedBy: ctx.staff._id,
          'assessment.type': 'practical',
          'assessment.status': 'completed',
          'assessment.result': 'failed',
        },
        {
          session,
          unset: { rejectionReason: 1 },
          note: input.feedback || input.rejectionReason || 'practical assessment failed',
        }
      );
    }

    return move(
      ctx,
      access,
      ['assessment_scheduled', 'assessment_in_progress'],
      {
        status: 'assessment_pending',
        'assessment.type': 'practical',
        'assessment.status': 'pending',
        'assessment.result': 'absent',
      },
      { session, unset: { 'assessment.practicalExamId': 1 }, note: 'practical assessment no-show — awaiting reschedule' }
    );
  });

  await auditService.record(ctx, 'service_exam.completed', {
    target: exam._id,
    targetModel: 'PracticalExam',
    meta: { serviceAccessId: saved._id, catalogCode: catalog.code, result },
  });

  if (result === 'passed') {
    await audit(ctx, 'service_access.approved', saved, catalog, { autoActivatedFromPracticalAssessment: true });
    await notifyProvider(saved.providerId, 'assessment_result', {
      variant: 'exam_passed',
      entityType: 'assessment',
      entityId: exam._id,
      eventKey: eventKey('assessment_result:passed', exam._id, now),
      vars: { serviceName: catalog.nameAr, serviceNameEn: catalog.nameEn },
    });
    await notify(saved, 'service_approved', 'default', { serviceName: catalog.nameAr, serviceNameEn: catalog.nameEn }, saved._id, now);
  } else if (result === 'failed') {
    await audit(ctx, 'service_access.failed', saved, catalog, { reason: input.feedback || input.rejectionReason, failedAtPracticalAssessment: true });
    await notifyProvider(saved.providerId, 'assessment_result', {
      variant: 'exam_failed',
      entityType: 'assessment',
      entityId: exam._id,
      eventKey: eventKey('assessment_result:failed', exam._id, now),
      vars: {
        serviceName: catalog.nameAr,
        serviceNameEn: catalog.nameEn,
        reason: input.feedback || input.rejectionReason || '',
      },
    });
  } else {
    await notifyProvider(saved.providerId, 'assessment_result', {
      variant: 'exam_absent',
      entityType: 'assessment',
      entityId: exam._id,
      eventKey: eventKey('assessment_result:absent', exam._id, now),
      vars: { serviceName: catalog.nameAr, serviceNameEn: catalog.nameEn },
    });
  }
  return exports.detail(saved._id);
};

// PATCH /:id/practical-exams/:examId/cancel   cancel appointment -> application awaits a new practical assessment slot
exports.cancelPractical = async (ctx, id, examId, body = {}) => {
  const access = await findAccess(id);
  const catalog = await findCatalog(access);
  const exam = await findExam(access, examId);
  if (!['scheduled', 'confirmed'].includes(exam.status)) throw new AppError(`This appointment is already ${exam.status}`, 400);
  const note = typeof body.cancellationReason === 'string' && body.cancellationReason.trim()
    ? `practical assessment cancelled: ${body.cancellationReason.trim()}`
    : 'practical assessment cancelled';
  const saved = await inTransaction(async (session) => {
    const cancelled = await PracticalExam.findOneAndUpdate(
      { _id: exam._id, status: exam.status },
      { $set: { status: 'cancelled', reviewedBy: ctx.staff._id } },
      { returnDocument: 'after', session }
    );
    if (!cancelled) throw new AppError(CHANGED_MEANWHILE, 409);
    return move(
      ctx,
      access,
      ['assessment_scheduled', 'assessment_in_progress'],
      { status: 'assessment_pending', 'assessment.status': 'pending' },
      { session, note, unset: { 'assessment.practicalExamId': 1 } }
    );
  });
  await auditService.record(ctx, 'service_exam.cancelled', {
    target: exam._id,
    targetModel: 'PracticalExam',
    meta: { serviceAccessId: saved._id, catalogCode: catalog.code },
  });
  await notifyProvider(saved.providerId, 'assessment_scheduled', {
    variant: 'exam_cancelled',
    entityType: 'assessment',
    entityId: exam._id,
    eventKey: eventKey('exam_cancelled', exam._id, new Date()),
    vars: { serviceName: catalog.nameAr, serviceNameEn: catalog.nameEn },
  });
  return exports.detail(saved._id);
};

// PATCH /:id/practical-exams/:examId/reschedule-request   { decision, scheduledAt?, note? }
exports.reviewPracticalReschedule = async (ctx, id, examId, { decision, scheduledAt, note }) => {
  const access = await findAccess(id);
  const catalog = await findCatalog(access);
  const exam = await findExam(access, examId);
  if (exam.rescheduleRequest?.status !== 'pending') throw new AppError('There is no pending reschedule request', 400);
  if (decision === 'approved') {
    await exports.updatePractical(ctx, id, examId, { scheduledAt }, {});
  }
  const closed = await PracticalExam.findOneAndUpdate(
    { _id: exam._id, 'rescheduleRequest.status': 'pending' },
    {
      $set: {
        'rescheduleRequest.status': decision,
        'rescheduleRequest.decidedAt': new Date(),
        ...(note ? { 'rescheduleRequest.decisionNote': note } : {}),
      },
    },
    { returnDocument: 'after' }
  );
  if (!closed) throw new AppError(CHANGED_MEANWHILE, 409);
  await auditService.record(ctx, 'service_exam.reschedule_reviewed', {
    target: exam._id,
    targetModel: 'PracticalExam',
    meta: { serviceAccessId: access._id, catalogCode: catalog.code, decision },
  });
  await notifyProvider(access.providerId, 'reschedule_reviewed', {
    variant: decision,
    entityType: 'assessment',
    entityId: exam._id,
    eventKey: eventKey('reschedule_reviewed', exam._id, new Date()),
    vars: { scheduledAt: closed.scheduledAt, note: note || '' },
  });
  return exports.detail(access._id);
};

// ---------- retake and decisions ----------

// PATCH /:id/retake   { note? }: a failed application returns to assessment_pending for another practical assessment
exports.allowRetake = async (ctx, id, { note }) => {
  const access = await findAccess(id);
  requireStatus(access, ['failed'], 'allow a retake for');
  const catalog = await findCatalog(access);
  const retakeCount = (access.assessment?.retakeCount || 0) + 1;
  const set = {
    status: 'assessment_pending',
    'assessment.type': 'practical',
    'assessment.status': 'pending',
    'assessment.result': 'pending',
    'assessment.retakeCount': retakeCount,
  };
  const unset = { 'assessment.scorePercent': 1, 'assessment.practicalExamId': 1 };
  const saved = await move(ctx, access, ['failed'], set, { note: note || 're-assessment allowed', unset });
  await audit(ctx, 'service_access.retake_allowed', saved, catalog, { type: 'practical', retakeCount });
  await notify(saved, 'service_application_update', 'retake', { serviceName: catalog.nameAr, serviceNameEn: catalog.nameEn }, saved._id, new Date());
  return exports.detail(saved._id);
};

// PATCH /:id/approve   final approval (used when practical assessment is disabled / legacy 'passed' state)
exports.approve = async (ctx, id) => {
  const access = await findAccess(id);
  requireStatus(access, ['passed', 'requested', 'in_assessment'], 'approve');
  const catalog = await findCatalog(access);
  const [provider, documents, latestExam] = await Promise.all([
    ProviderProfile.findById(access.providerId).select('isApproved professionId').lean(),
    ProviderDocument.find({ providerId: access.providerId, serviceAccessId: access._id }).sort({ version: -1, createdAt: -1, _id: -1 }).lean(),
    PracticalExam.findOne({ serviceAccessId: access._id }).sort({ createdAt: -1, _id: -1 }).lean(),
  ]);
  const blockers = approvalBlockers({
    access,
    catalog,
    provider,
    serviceDocuments: serviceDocumentsOf(catalog, documents, access._id),
    latestExam,
  });
  if (blockers.length) {
    throw new AppError('This application cannot be approved yet', 400, { code: 'NOT_READY_TO_APPROVE', details: blockers });
  }
  const now = new Date();
  const saved = await move(
    ctx,
    access,
    ['passed', 'requested', 'in_assessment'],
    { status: 'approved', approvedAt: now, reviewedAt: now, reviewedBy: ctx.staff._id },
    { unset: { rejectionReason: 1 }, note: 'approved' }
  );
  await audit(ctx, 'service_access.approved', saved, catalog);
  await notify(saved, 'service_approved', 'default', { serviceName: catalog.nameAr, serviceNameEn: catalog.nameEn }, saved._id, now);
  return exports.detail(saved._id);
};

// PATCH /:id/reject   { rejectionReason }: from any open status
exports.reject = async (ctx, id, { rejectionReason }) => {
  const access = await findAccess(id);
  requireStatus(access, OPEN_ACCESS_STATUSES, 'reject');
  const catalog = await findCatalog(access);
  const now = new Date();
  const saved = await move(
    ctx,
    access,
    OPEN_ACCESS_STATUSES,
    { status: 'rejected', rejectionReason, reviewedAt: now, reviewedBy: ctx.staff._id },
    { note: rejectionReason }
  );
  await audit(ctx, 'service_access.rejected', saved, catalog, { reason: rejectionReason });
  await notify(saved, 'service_rejected', 'default', { serviceName: catalog.nameAr, serviceNameEn: catalog.nameEn, reason: rejectionReason }, saved._id, now);
  return exports.detail(saved._id);
};

// PATCH /:id/revoke   { revocationReason }: approved -> revoked (owner / super-admin, with the password)
exports.revoke = async (ctx, id, { revocationReason }) => {
  const access = await findAccess(id);
  requireStatus(access, ['approved'], 'revoke');
  const catalog = await findCatalog(access);
  const now = new Date();
  const saved = await move(
    ctx,
    access,
    ['approved'],
    { status: 'revoked', revocationReason, revokedAt: now, revokedBy: ctx.staff._id },
    { note: revocationReason }
  );
  // v2 service cards of this access (history) stop being published too
  await Service.updateMany({ serviceAccessId: saved._id, status: 'published' }, { $set: { status: 'unpublished' } });
  await audit(ctx, 'service_access.revoked', saved, catalog, { reason: revocationReason });
  await notify(saved, 'service_revoked', 'default', { serviceName: catalog.nameAr, serviceNameEn: catalog.nameEn, reason: revocationReason }, saved._id, now);
  return exports.detail(saved._id);
};

// ---------- service application documents & internal notes ----------

const findServiceScopedDocument = async (access, docId) => {
  const [catalog, document] = await Promise.all([
    findCatalog(access),
    ProviderDocument.findOne({ _id: docId, providerId: access.providerId, serviceAccessId: access._id }),
  ]);
  if (!document) throw new AppError('No document found with that ID in this service application', 404);
  const keys = serviceDocKeys(catalog);
  if (!keys.has(document.requirementKey || document.documentType)) {
    throw new AppError('This document does not belong to this service application requirements', 400, {
      code: 'DOCUMENT_NOT_SCOPED_TO_SERVICE',
    });
  }
  return { catalog, document };
};

exports.documentForDownload = async (id, docId) => {
  const access = await findAccess(id);
  const { document } = await findServiceScopedDocument(access, docId);
  return {
    id: document._id,
    documentType: document.documentType,
    fileName: document.fileName,
    fileUrl: document.fileUrl,
  };
};

exports.approveDocument = async (ctx, id, docId) => {
  const access = await findAccess(id);
  requireStatus(access, OPEN_ACCESS_STATUSES, 'approve documents of');
  const { catalog, document } = await findServiceScopedDocument(access, docId);
  if (document.isActiveVersion === false) throw new AppError("This document has been superseded", 409);
  if (document.status === 'approved' || document.status === 'accepted') throw new AppError('This document is already approved', 400);
  const now = new Date();
  const updated = await ProviderDocument.findOneAndUpdate(
    { _id: document._id, status: document.status, isActiveVersion: trusted({ $ne: false }) },
    { $set: { status: 'approved', reviewedBy: ctx.staff._id, reviewedAt: now }, $unset: { rejectionReason: 1 } },
    { returnDocument: 'after', runValidators: true }
  );
  if (!updated) throw new AppError(CHANGED_MEANWHILE, 409);
  const reqDef = (catalog?.requirementsDetail?.documents || []).find((d) => d.key === (updated.requirementKey || updated.documentType));
  await ProviderServiceAccess.updateOne(
    { _id: access._id },
    {
      $push: {
        history: {
          status: normalize(access.status),
          at: now,
          actor: 'admin',
          by: ctx.staff._id,
          note: `Document accepted: ${reqDef?.nameEn || updated.requirementKey || updated.documentType}`,
          meta: { action: 'document_accepted', docId: updated._id, version: updated.version || 1 },
        },
      },
    }
  );
  await auditService.record(ctx, 'document.approved', {
    target: updated._id,
    targetModel: 'ProviderDocument',
    meta: { status: 'approved', previousStatus: document.status, documentType: updated.documentType, serviceAccessId: access._id },
  });
  return exports.detail(access._id);
};

exports.rejectDocument = async (ctx, id, docId, { rejectionReason }) => {
  const access = await findAccess(id);
  requireStatus(access, OPEN_ACCESS_STATUSES, 'reject documents of');
  const { catalog, document } = await findServiceScopedDocument(access, docId);
  if (document.isActiveVersion === false) throw new AppError("This document has been superseded", 409);
  if (document.status === 'rejected' || document.status === 'replacement_required') {
    throw new AppError('This document is already rejected', 400);
  }
  const now = new Date();
  const updated = await ProviderDocument.findOneAndUpdate(
    { _id: document._id, status: document.status, isActiveVersion: trusted({ $ne: false }) },
    { $set: { status: 'rejected', rejectionReason, reviewedBy: ctx.staff._id, reviewedAt: now } },
    { returnDocument: 'after', runValidators: true }
  );
  if (!updated) throw new AppError(CHANGED_MEANWHILE, 409);
  const reqDef = (catalog?.requirementsDetail?.documents || []).find((d) => d.key === (updated.requirementKey || updated.documentType));
  const isMandatory = !reqDef || reqDef.required !== false;
  const docName = reqDef?.nameEn || reqDef?.nameAr || documentLabel(updated.documentType);
  if (BEFORE_ASSESSMENT.includes(normalize(access.status))) {
    if (isMandatory) {
      await ProviderServiceAccess.updateOne(
        { _id: access._id },
        {
          $set: { status: 'action_required', requirementsStatus: 'incomplete' },
          $push: {
            history: {
              status: 'action_required',
              at: now,
              actor: 'admin',
              by: ctx.staff._id,
              note: `Document rejected (${docName}): ${rejectionReason}`,
              meta: { action: 'document_rejected', docId: updated._id, required: true, reason: rejectionReason },
            },
          },
        }
      );
    } else {
      await ProviderServiceAccess.updateOne(
        { _id: access._id },
        {
          $push: {
            history: {
              status: normalize(access.status),
              at: now,
              actor: 'admin',
              by: ctx.staff._id,
              note: `Optional document rejected (${docName}): ${rejectionReason}`,
              meta: { action: 'document_rejected', docId: updated._id, required: false, reason: rejectionReason },
            },
          },
        }
      );
    }
  }
  await auditService.record(ctx, 'document.rejected', {
    target: updated._id,
    targetModel: 'ProviderDocument',
    meta: { status: 'rejected', previousStatus: document.status, documentType: updated.documentType, reason: rejectionReason, serviceAccessId: access._id },
  });
  await notifyProvider(access.providerId, 'document_rejected', {
    variant: 'service_document',
    entityType: 'provider_document',
    entityId: updated._id,
    eventKey: eventKey('document_rejected', updated._id, now),
    vars: {
      serviceName: catalog?.nameAr || '',
      serviceNameEn: catalog?.nameEn || catalog?.nameAr || '',
      applicationId: access._id,
      documentLabel: reqDef?.nameAr || documentLabel(updated.documentType),
      documentLabelEn: reqDef?.nameEn || documentLabel(updated.documentType),
      reason: rejectionReason,
    },
  });
  return exports.detail(access._id);
};

exports.addInternalNote = async (ctx, id, { note }) => {
  const access = await findAccess(id);
  const updated = await ProviderServiceAccess.findOneAndUpdate(
    { _id: access._id },
    { $push: { internalNotes: { note, createdAt: new Date(), createdBy: ctx.staff._id } } },
    { returnDocument: 'after', runValidators: true }
  );
  if (!updated) throw new AppError(CHANGED_MEANWHILE, 409);
  await auditService.record(ctx, 'service_access.note_added', {
    target: updated._id,
    targetModel: 'ProviderServiceAccess',
    meta: { serviceAccessId: updated._id },
  });
  return exports.detail(updated._id);
};
