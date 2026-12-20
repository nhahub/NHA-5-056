// Provider applications: the review queue, the full details, and the review actions (start review, decide each
// document, ask for an interview, approve or reject). Step 10 rules: each profession has its own required documents;
// an interview is only possible when the documents are complete; an application is approved only from
// interview_required, with no blocker (verificationService.js). Drafts are never shown: not submitted yet.

const mongoose = require('mongoose');
const ProviderApplication = require('../models/providerApplicationModel');
const ProviderDocument = require('../models/providerDocumentModel');
const ProviderProfile = require('../models/providerProfileModel');
const Interview = require('../models/interviewModel');
const PracticalExam = require('../models/practicalExamModel');
const ProviderServiceAccess = require('../models/providerServiceAccessModel');
const ServiceCatalog = require('../models/serviceCatalogModel');
const Profession = require('../models/professionModel');
const AppError = require('../utils/appError');
const paginate = require('../utils/paginate');
const inTransaction = require('../utils/inTransaction');
const auditService = require('./auditService');
const { notifyProvider, eventKey } = require('./notificationService');
const { reviewsFor } = require('./verificationService');
const { CHANGED_MEANWHILE, ACCESS_STATUSES, documentLabel, effectiveDocumentRequirements } = require('../constants');

// While an application is in one of these, its documents can be decided and it can be rejected
const OPEN_STATUSES = ['under_review', 'interview_required'];

// mongoose.trusted: this $ne is ours, not user input, so sanitizeFilter lets it through
const notDraft = () => mongoose.trusted({ $ne: 'draft' });

// The provider's profile and the account behind it (email, phone)
const populateProvider = (select) => ({
  path: 'providerId',
  select,
  populate: { path: 'userId', select: 'phone email phoneVerified isActive' },
});
// Staff who reviewed it, even if that staff was deactivated later (also used by assessmentService.js)
const populateReviewer = {
  path: 'reviewedBy',
  select: 'name email role',
  options: { includeInactive: true },
};
exports.populateReviewer = populateReviewer;

// ---------- helpers ----------

// A submitted (not draft) application, or 404 (also used by assessmentService.js)
const findSubmitted = async (id) => {
  const application = await ProviderApplication.findOne({ _id: id, status: notDraft() });
  if (!application) throw new AppError('No application found with that ID', 404);
  return application;
};
exports.findSubmitted = findSubmitted;

// The action is only allowed when the application is in one of the `allowed` statuses
const checkStatus = (application, allowed, verb) => {
  if (!allowed.includes(application.status)) {
    throw new AppError(
      `Cannot ${verb} an application that is ${application.status}. It must be ${allowed.join(' or ')}.`,
      400
    );
  }
};

// The update of a review decision. A reason is kept only for a rejection; otherwise it is removed
// (SCHEMA.md: rejectionReason is forbidden unless the status is rejected).
const decisionUpdate = (staffId, status, rejectionReason) => {
  const set = { status, reviewedBy: staffId, reviewedAt: new Date() };
  return rejectionReason ? { $set: { ...set, rejectionReason } } : { $set: set, $unset: { rejectionReason: 1 } };
};

// The computed review of one application (required documents, verification stages, blockers)
const reviewOne = async (application, session = null) => (await reviewsFor([application], session)).reviews.get(String(application._id));

// Historical applications have no counter; zero and missing are equivalent only for the first mutation.
const revisionFilter = application => application.reviewRevision > 0
  ? { reviewRevision: application.reviewRevision }
  : { $or: [{ reviewRevision: 0 }, { reviewRevision: mongoose.trusted({ $exists: false }) }] };
const parentFilter = application => ({ _id: application._id, status: application.status, ...revisionFilter(application) });

// Saves the new status (only if it is still the one we read: the second of two staff gets 409) and audits it
const moveStatus = async (ctx, application, status, action, rejectionReason) => {
  const updated = await ProviderApplication.findOneAndUpdate(
    parentFilter(application),
    { ...decisionUpdate(ctx.staff._id, status, rejectionReason), $inc: { reviewRevision: 1 } },
    { returnDocument: 'after', runValidators: true }
  ).populate(populateReviewer);
  if (!updated) throw new AppError(CHANGED_MEANWHILE, 409);

  await auditService.record(ctx, action, {
    target: updated._id,
    targetModel: 'ProviderApplication',
    meta: { status, previousStatus: application.status, reason: rejectionReason || undefined },
  });
  return updated;
};

// ---------- serialization ----------
// Every other admin service (booking, patient, finance...) exposes `id` and never the raw `_id`.
// Provider applications are the only place that leaked Mongo internals, which broke the web
// client (its contracts all read `id`). These helpers normalise the payloads here.

const toPlain = (value) => (value && typeof value.toJSON === 'function' ? value.toJSON() : value);

// A reviewer / conductor: { id, name, email, role }
const serializeActor = (staff) => {
  const plain = toPlain(staff);
  if (!plain) return plain ?? null;
  if (typeof plain !== 'object' || plain._id === undefined) return plain;
  return { id: plain._id, name: plain.name, email: plain.email, role: plain.role };
};

// The provider profile plus the account behind it: { id, fullName, photoUrl, professionId, userId }
const serializeProvider = (provider) => {
  const plain = toPlain(provider);
  if (!plain) return plain ?? null;
  if (typeof plain !== 'object' || plain._id === undefined) return plain;
  const user = plain.userId;
  return {
    id: plain._id,
    fullName: plain.fullName ?? null,
    photoUrl: plain.photoUrl ?? null,
    professionId: plain.professionId ?? null,
    userId:
      user && typeof user === 'object'
        ? {
            id: user._id,
            phone: user.phone ?? null,
            email: user.email ?? null,
            phoneVerified: user.phoneVerified,
            isActive: user.isActive,
          }
        : user ?? null,
  };
};

// The editable professional profile. Protected account, approval, rating, balance, and coordinate fields are omitted.
const serializeProviderProfile = (provider) => {
  const plain = toPlain(provider);
  if (!plain || typeof plain !== 'object' || plain._id === undefined) return null;
  return {
    id: plain._id,
    professionId: plain.professionId ?? null,
    fullName: plain.fullName ?? null,
    photoUrl: plain.photoUrl ?? null,
    bio: plain.bio ?? '',
    yearsOfExperience: plain.yearsOfExperience ?? 0,
    education: (plain.education ?? []).map((entry) => ({ ...entry, year: entry.year ?? entry.graduationYear ?? null })),
    certifications: plain.certifications ?? [],
    serviceArea: {
      governorates: Array.isArray(plain.serviceArea) ? [...new Set(plain.serviceArea.map((entry) => entry?.governorate).filter(Boolean))] : plain.serviceArea?.governorates ?? [],
      radiusKm: plain.serviceArea?.radiusKm ?? 0,
    },
    availability: { weeklySlots: Array.isArray(plain.availability)
      ? plain.availability.map((slot) => ({ day: ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'].indexOf(slot.day), from: slot.startTime, to: slot.endTime })).filter((slot) => slot.day >= 0)
      : plain.availability?.weeklySlots ?? [] },
    createdAt: plain.createdAt,
    updatedAt: plain.updatedAt,
  };
};

// Rename `_id` -> `id` and (optionally) normalise nested actor fields.
const withId = (item, actorKeys = []) => {
  const plain = toPlain(item);
  if (!plain) return plain;
  const out = { ...plain, id: plain._id };
  delete out._id;
  for (const key of actorKeys) {
    if (key in out) out[key] = serializeActor(out[key]);
  }
  return out;
};

const serializeApplication = (application) => {
  if (!application) return application;
  const plain = withId(application, ['reviewedBy']);
  plain.providerId = serializeProvider(application.providerId);
  return plain;
};

const serializeDocument = (document) => withId(document, ['reviewedBy']);
const serializeAssessment = (item) => withId(item, ['conductedBy', 'reviewedBy']);

// ---------- reading ----------

// GET /provider-applications?status=submitted&professionId=&page=1&limit=20   (newest submitted first)
// Every item also has verification and readyToApprove (computed in batches: one query per collection for the page).
exports.list = async (query) => {
  const { page, limit, skip } = paginate(query);
  const status = query.status ?? 'all';
  const filter = { status: status === 'all' ? notDraft() : status };
  if (query.professionId !== undefined) filter.professionId = query.professionId;

  const [applications, total] = await Promise.all([
    ProviderApplication.find(filter)
      .select('providerId professionId status submittedAt reviewedAt reviewedBy createdAt')
      .sort({ submittedAt: -1, _id: -1 })
      .skip(skip)
      .limit(limit)
      .populate(populateProvider('fullName photoUrl professionId userId'))
      .populate(populateReviewer),
    ProviderApplication.countDocuments(filter),
  ]);

  const { reviews } = await reviewsFor(applications);
  const items = applications.map((app) => {
    const { verification, blockers, interviewRequired, interviewPassed } = reviews.get(String(app._id));
    // v3: a provider type without the general interview (or one that already passed) may be approved from under_review
    const approvable = app.status === 'interview_required' || ((!interviewRequired || interviewPassed) && app.status === 'under_review');
    return { ...serializeApplication(app), verification, interviewRequired, interviewPassed, readyToApprove: blockers.length === 0 && approvable };
  });
  return { applications: items, total, page };
};

// GET /provider-applications/:id   (the application + profile + documents + interviews + practical exams,
// plus the profession, the required-documents checklist, the four verification stages and the blockers,
// and the provider's service requests with a count per status)
exports.detail = async (id) => {
  const application = await ProviderApplication.findOne({ _id: id, status: notDraft() })
    .populate(populateProvider())
    .populate(populateReviewer);
  if (!application) throw new AppError('No application found with that ID', 404);

  const byApplication = { applicationId: application._id };
  const providerId = application.providerId?._id || application.providerId;
  const [documents, interviews, practicalExams, computed, accesses] = await Promise.all([
    ProviderDocument.find({ ...byApplication, serviceAccessId: null }).sort({ createdAt: 1, _id: 1 }).populate(populateReviewer),
    Interview.find(byApplication).sort({ scheduledAt: -1 }).populate(populateReviewer),
    // only the application's own exams (the exam of a service belongs to the service access, Step 14)
    PracticalExam.find({ ...byApplication, serviceAccessId: null }).sort({ scheduledAt: -1 }).populate(populateReviewer),
    reviewsFor([application]),
    ProviderServiceAccess.find({ providerId }).sort({ requestedAt: -1, _id: -1 }).lean(),
  ]);

  // The provider's service requests (Step 14), with their catalog item (one query), and a count per status
  const catalogs = await ServiceCatalog.find({ _id: mongoose.trusted({ $in: accesses.map((a) => a.catalogId) }) })
    .select('code nameAr')
    .lean();
  const catalogOf = new Map(catalogs.map((c) => [String(c._id), c]));
  const serviceAccesses = accesses.map((access) => {
    const catalog = catalogOf.get(String(access.catalogId));
    return {
      id: access._id,
      status: access.status,
      requestedAt: access.requestedAt,
      reviewedAt: access.reviewedAt || null,
      revokedAt: access.revokedAt || null,
      catalog: catalog ? { id: catalog._id, code: catalog.code, nameAr: catalog.nameAr } : null,
    };
  });
  const serviceAccessCounts = Object.fromEntries(ACCESS_STATUSES.map((status) => [status, 0]));
  accesses.forEach((access) => {
    serviceAccessCounts[access.status] += 1;
  });
  const professionDoc = computed.professions.get(String(application.professionId));
  // every document key gets its name from the provider type's requirements (saved or default), in both languages
  const requirements = professionDoc ? effectiveDocumentRequirements(professionDoc).requirements : [];
  const profession = professionDoc
    ? {
        id: professionDoc._id,
        code: professionDoc.code,
        nameAr: professionDoc.nameAr,
        nameEn: professionDoc.nameEn,
        requiredDocumentTypes: professionDoc.requiredDocumentTypes,
        documentRequirements: requirements,
        verification: professionDoc.verification || null,
      }
    : null;
  const labelOf = new Map(requirements.map((item) => [item.key, item.nameAr]));
  const labelEnOf = new Map(requirements.map((item) => [item.key, item.nameEn]));

  // Advisory AI failure must not block the existing manual reviewer.
  let identityAi = null;
  try { identityAi = await require('./providerIdentityReview').providerIdentityReview(application, application.providerId); } catch { identityAi = { state: 'unavailable' }; }
  let advisories = new Map();
  let documentAiUnavailable = false;
  try { advisories = await require('./documentAdvisoryReview').loadDocumentAdvisories(application, application.providerId, professionDoc, documents); }
  catch { documentAiUnavailable = true; } // Manual review remains available.
  // Documents checked automatically before they were accepted show that result where no background advisory exists.
  try {
    const checks = await require('./documentCheckReview').loadDocumentChecks(application.providerId, documents);
    for (const [id, check] of checks) if (!advisories.has(id)) advisories.set(id, check);
  } catch { /* the reviewer still sees the documents */ }
  return {
    application: serializeApplication(application),
    identityAi,
    documentAiUnavailable,
    provider: serializeProviderProfile(application.providerId),
    profession,
    ...computed.reviews.get(String(application._id)),
    documents: documents.map((doc) => {
      const shaped = serializeDocument(doc);
      const key = doc.requirementKey || doc.documentType;
      return {
        ...shaped,
        advisory: advisories.get(String(doc._id)) || null,
        requirementKey: doc.requirementKey || null,
        label: labelOf.get(key) || documentLabel(doc.documentType),
        labelEn: labelEnOf.get(key) || doc.documentType,
      };
    }),
    interviews: interviews.map(serializeAssessment),
    practicalExams: practicalExams.map(serializeAssessment),
    serviceAccesses,
    serviceAccessCounts,
  };
};

// ---------- review actions ----------

// PATCH /provider-applications/:id/start-review   (submitted -> under_review)
exports.startReview = async (ctx, id) => {
  const application = await findSubmitted(id);
  checkStatus(application, ['submitted'], 'start reviewing');
  return serializeApplication(await moveStatus(ctx, application, 'under_review', 'application.review_started'));
};

// PATCH /provider-applications/:id/require-interview   (under_review -> interview_required)
// Only when the documents are complete: nothing missing and nothing pending.
exports.requireInterview = async (ctx, id) => {
  const application = await findSubmitted(id);
  checkStatus(application, ['under_review'], 'require an interview for');
  const { blockers } = await reviewOne(application);
  const documentBlockers = blockers.filter((b) => /^(document_missing|document_pending):|^profession_missing$/.test(b));
  if (documentBlockers.length) {
    throw new AppError('Documents must be complete before an interview', 400, {
      code: 'DOCUMENTS_NOT_APPROVED',
      details: documentBlockers,
    });
  }
  return serializeApplication(await moveStatus(ctx, application, 'interview_required', 'application.interview_required'));
};

// PATCH /provider-applications/:id/approve   (interview_required -> approved)
// Needs no blocker: every required document approved, nothing pending, and required interview passed.
// In ONE transaction: the application becomes approved and the provider profile gets isApproved = true.
exports.approve = async (ctx, id) => {
  const application = await findSubmitted(id);
  const { blockers, interviewRequired, interviewPassed } = await reviewOne(application);
  if (application.status === 'under_review' && interviewRequired && !interviewPassed) {
    throw new AppError('Schedule and pass the interview first', 400);
  }
  checkStatus(
    application,
    interviewRequired && !interviewPassed ? ['interview_required'] : ['under_review', 'interview_required'],
    'approve'
  );
  if (blockers.length) {
    throw new AppError('This application cannot be approved yet', 400, { code: 'NOT_READY_TO_APPROVE', details: blockers });
  }

  const approved = await inTransaction(async (session) => {
    // Lock the parent first. A concurrent document decision or evidence bridge changes this revision.
    const updated = await ProviderApplication.findOneAndUpdate(
      parentFilter(application),
      { ...decisionUpdate(ctx.staff._id, 'approved'), $inc: { reviewRevision: 1 } },
      { returnDocument: 'after', runValidators: true, session }
    );
    if (!updated) throw new AppError(CHANGED_MEANWHILE, 409);
    const fresh = await reviewOne(updated, session);
    if (fresh.blockers.length) throw new AppError('This application cannot be approved yet', 409, { code: 'NOT_READY_TO_APPROVE', details: fresh.blockers });
    const profile = await ProviderProfile.updateOne({ _id: updated.providerId }, { $set: { isApproved: true } }, { session });
    if (profile.matchedCount !== 1) throw new AppError(CHANGED_MEANWHILE, 409);
    return updated;
  });
  await approved.populate(populateReviewer);

  await auditService.record(ctx, 'application.approved', {
    target: approved._id,
    targetModel: 'ProviderApplication',
    meta: { status: 'approved', previousStatus: application.status },
  });
  await notifyProvider(approved.providerId, 'application_decision', {
    variant: 'approved',
    entityType: 'provider_application',
    entityId: approved._id,
    eventKey: eventKey('application_decision', approved._id, approved.reviewedAt),
  });
  return serializeApplication(approved);
};

// PATCH /provider-applications/:id/reject   (under_review | interview_required -> rejected)
exports.reject = async (ctx, id, rejectionReason) => {
  const application = await findSubmitted(id);
  checkStatus(application, OPEN_STATUSES, 'reject');
  const rejected = await moveStatus(ctx, application, 'rejected', 'application.rejected', rejectionReason);

  await notifyProvider(rejected.providerId, 'application_decision', {
    variant: 'rejected',
    entityType: 'provider_application',
    entityId: rejected._id,
    eventKey: eventKey('application_decision', rejected._id, rejected.reviewedAt),
    vars: { reason: rejectionReason },
  });
  return serializeApplication(rejected);
};

// PATCH /provider-applications/:id/documents/:docId/(approve|reject)
// The application must be under review, and the document must belong to it.
exports.decideDocument = async (ctx, applicationId, documentId, status, rejectionReason) => {
  const application = await findSubmitted(applicationId);
  if (!OPEN_STATUSES.includes(application.status)) {
    throw new AppError(
      `Documents can only be reviewed while the application is ${OPEN_STATUSES.join(' or ')} (it is ${application.status})`,
      400
    );
  }

  const document = await ProviderDocument.findOne({ _id: documentId, applicationId: application._id, serviceAccessId: null });
  if (!document) throw new AppError('No document found with that ID in this application', 404);
  if (document.isActiveVersion === false) throw new AppError("This document has been superseded", 409);
  if (document.status === status) throw new AppError(`This document is already ${status}`, 400);

  // Same idea as moveStatus: only matches if nobody changed the document meanwhile
  const updated = await inTransaction(async session => {
    const parent = await ProviderApplication.updateOne(parentFilter(application), { $inc: { reviewRevision: 1 } }, { session, timestamps: false });
    if (parent.matchedCount !== 1) throw new AppError(CHANGED_MEANWHILE, 409);
    const decided = await ProviderDocument.findOneAndUpdate(
      { _id: document._id, applicationId: application._id, providerId: application.providerId, status: document.status, fileUrl: document.fileUrl, isActiveVersion: mongoose.trusted({ $ne: false }), serviceAccessId: null },
      decisionUpdate(ctx.staff._id, status, rejectionReason),
      { returnDocument: 'after', runValidators: true, session }
    );
    if (!decided) throw new AppError(CHANGED_MEANWHILE, 409);
    return decided;
  });
  await updated.populate(populateReviewer);

  await auditService.record(ctx, `document.${status}`, {
    target: updated._id,
    targetModel: 'ProviderDocument',
    meta: { status, previousStatus: document.status, documentType: updated.documentType, reason: rejectionReason || undefined },
  });
  if (status === 'rejected') {
    // the provider reads the same name as on their upload screen (the requirement of their provider type)
    const profession = application.professionId ? await Profession.findById(application.professionId).lean() : null;
    const key = updated.requirementKey || updated.documentType;
    const requirement = effectiveDocumentRequirements(profession).requirements.find((item) => item.key === key);
    await notifyProvider(application.providerId, 'document_rejected', {
      entityType: 'provider_document',
      entityId: updated._id,
      eventKey: eventKey('document_rejected', updated._id, updated.reviewedAt),
      vars: {
        documentLabel: requirement?.nameAr || documentLabel(updated.documentType),
        documentLabelEn: requirement?.nameEn || updated.documentType,
        reason: rejectionReason,
      },
    });
  }
  return serializeDocument(updated);
};

// GET /provider-applications/:id/documents/:docId/download-url
// Resolves the document exactly like the review screen does (so a document of ANOTHER application can never
// be opened), then the Admin API turns its opaque fileUrl into a short-lived presigned GET URL using the
// Admin backend's Object Read Only credentials. The URL is temporary and is never stored.
exports.documentForDownload = async (applicationId, documentId) => {
  const application = await ProviderApplication.findOne({ _id: applicationId, status: notDraft() });
  if (!application) throw new AppError('No application found with that ID', 404);

  const document = await ProviderDocument.findOne({ _id: documentId, applicationId: application._id, serviceAccessId: null });
  if (!document) throw new AppError('No document found with that ID in this application', 404);

  return serializeDocument(document);
};

// PATCH /provider-applications/:id/account { active, reason }   switch the provider's sign-in off (suspended) or back
// on. The Client API checks isActive on every request and leaves suspended providers out of every list and match.
exports.setAccountActive = async (ctx, id, { active, reason } = {}) => {
  if (typeof active !== 'boolean') throw new AppError('active must be true or false', 400);
  const text = typeof reason === 'string' ? reason.trim() : '';
  if (text.length < 5 || text.length > 500) throw new AppError('Write the reason (5 to 500 characters)', 400);
  const application = await ProviderApplication.findById(id).select('providerId').lean();
  if (!application) throw new AppError('No application found with that ID', 404);
  const provider = await ProviderProfile.findById(application.providerId).select('userId').lean();
  if (!provider) throw new AppError('This provider has no profile', 404);
  const User = require('../models/userModel');
  const user = await User.findById(provider.userId).select('isActive role').lean();
  if (!user || user.role !== 'provider') throw new AppError('This provider has no account to change', 404);
  if (user.isActive === active) throw new AppError(active ? 'This account is already active' : 'This account is already suspended', 409);
  await User.updateOne({ _id: user._id, role: 'provider' }, { $set: { isActive: active } });
  await auditService.record(ctx, active ? 'provider.account_reactivated' : 'provider.account_suspended', {
    target: provider._id,
    targetModel: 'ProviderProfile',
    meta: { reason: text, status: active ? 'active' : 'suspended' },
  });
  return exports.detail(id);
};

// Generate a short-lived selfie link only on an explicit authorized review action.
exports.identitySelfie = async (ctx,id) => {
  const application = await ProviderApplication.findById(id).populate(populateProvider());
  if (!application) throw new AppError('Application not found.',404);
  const url = await require('./providerIdentityReview').selfieForReview(application,application.providerId);
  if (!url) throw new AppError('Current identity evidence is unavailable.',404);
  await auditService.record(ctx,'provider.identity_selfie_accessed',{target:application._id,targetModel:'ProviderApplication'});
  return {url,expiresIn:60};
};
