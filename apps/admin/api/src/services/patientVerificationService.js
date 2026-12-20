// The review queue of patients' identity photos (Step 12, SCHEMA.md 4.4 and 5.3). An admin looks at the photo of
// the national ID and the selfie, then approves, or rejects with a reason; the patient is told. Nothing else:
// no edit, no deactivate, and never the patient's health information (healthInfo is never selected).
// A decision changes two documents (the submission and patientprofiles.identityStatus) in ONE transaction.

const mongoose = require('mongoose');
const PatientVerification = require('../models/patientVerificationModel');
const PatientProfile = require('../models/patientProfileModel');
const User = require('../models/userModel');
const AppError = require('../utils/appError');
const paginate = require('../utils/paginate');
const maskPhone = require('../utils/maskPhone');
const inTransaction = require('../utils/inTransaction');
const { yearsSince } = require('../utils/time');
const auditService = require('./auditService');
const { notifyPatient, eventKey } = require('./notificationService');
const { patientIdsForSearch } = require('../utils/patientSearch');
const { CHANGED_MEANWHILE } = require('../constants');
const r2Service = require('./r2.service');
const { publicAiReview } = require('./patientAiReview');
const evidenceReuse = require('./patientEvidenceReuse');
const { cardReadReview, cardReadFlags } = require('./patientCardRead');

const populateReviewer = { path: 'reviewedBy', select: 'name email role', options: { includeInactive: true } };
// the list and the decision answers never carry the photo references
const NO_PHOTOS = '-idDocumentUrl -selfieUrl -idDocumentKey -selfieKey -identitySnapshot -idDocumentSha256 -selfieSha256 -idBackDocumentKey -idBackDocumentSha256 -ai';

const KIND_BY_EXTENSION = { pdf: 'pdf', jpg: 'image', jpeg: 'image', png: 'image', webp: 'image', heic: 'image', gif: 'image' };
const extensionOf = (reference) => {
  const last = String(reference || '').split('?')[0].split('/').pop();
  return last.includes('.') ? last.split('.').pop().toLowerCase() : '';
};
const kindOf = (reference) => KIND_BY_EXTENSION[extensionOf(reference)] || 'image';

// One photo of a submission, ready to show: a short-lived link (R2 key) or the old opaque URL. A photo that cannot be
// opened right now comes back with url null and a reason, so the reviewer sees it instead of a broken picture.
const photoOf = async (key, legacyUrl, name) => {
  const reference = key || legacyUrl;
  if (!reference) return { url: null, kind: null, expiresIn: null, unavailable: 'missing' };
  const extension = extensionOf(reference);
  try {
    const resolved = await r2Service.resolveDocumentUrl(reference, extension ? `${name}.${extension}` : name);
    return { url: resolved.url, kind: kindOf(reference), expiresIn: resolved.expiresIn, unavailable: null };
  } catch (err) {
    return { url: null, kind: kindOf(reference), expiresIn: null, unavailable: err.statusCode === 503 ? 'storage_not_configured' : 'error' };
  }
};

const findVerification = async (id) => {
  const verification = await PatientVerification.findById(id).select(NO_PHOTOS);
  if (!verification) throw new AppError('No verification found with that ID', 404);
  return verification;
};

// GET /patient-verifications?status=pending|verified|rejected|all&page=&limit=   (oldest first: it is a queue)
exports.list = async (query) => {
  const { page, limit, skip } = paginate(query);
  const status = query.status ?? 'pending';
  const filter = {};
  if (status !== 'all') filter.status = status;

  const search = typeof query.search === 'string' ? query.search.trim() : '';
  if (search) {
    const patientIds = await patientIdsForSearch(search);
    if (mongoose.isValidObjectId(search)) {
      filter.$or = [{ _id: new mongoose.Types.ObjectId(search) }, { patientId: { $in: patientIds } }];
    } else if (patientIds.length) {
      filter.patientId = { $in: patientIds };
    } else {
      return { verifications: [], total: 0, page };
    }
  }

  const [rows, total] = await Promise.all([
    PatientVerification.find(filter)
      .select(NO_PHOTOS)
      .sort({ createdAt: 1, _id: 1 })
      .skip(skip)
      .limit(limit)
      .populate({ path: 'patientId', select: 'fullName gender dateOfBirth location.governorate' })
      .populate(populateReviewer)
      .lean(),
    PatientVerification.countDocuments(filter),
  ]);

  // How many submissions each patient on this page has made: one aggregation for the whole page
  const patientIds = [...new Set(rows.map((row) => String(row.patientId?._id)).filter(Boolean))].map(
    (id) => new mongoose.Types.ObjectId(id)
  );
  const counts = await PatientVerification.aggregate([
    { $match: { patientId: { $in: patientIds } } },
    { $group: { _id: '$patientId', n: { $sum: 1 } } },
  ]);
  const countOf = new Map(counts.map((row) => [String(row._id), row.n]));

  const verifications = rows.map((row) => {
    const patient = row.patientId;
    return {
      id: row._id,
      status: row.status,
      createdAt: row.createdAt,
      reviewedAt: row.reviewedAt || null,
      reviewedBy: row.reviewedBy || null,
      patient: patient
        ? {
            id: patient._id,
            fullName: patient.fullName || null,
            gender: patient.gender || null,
            age: patient.dateOfBirth ? yearsSince(patient.dateOfBirth) : null,
            governorate: patient.location?.governorate || null,
          }
        : null,
      totalSubmissions: patient ? countOf.get(String(patient._id)) || 0 : 0,
      // what the card read disagrees with (birth date, gender), an expired card, the same ID on another account
      cardFlags: cardReadFlags(cardReadReview(row.cardRead, { dateOfBirth: patient?.dateOfBirth, gender: patient?.gender })),
    };
  });
  return { verifications, total, page };
};

// GET /patient-verifications/:id   everything for the decision: both photos, the patient (no full address,
// no health data), the account (masked phone), and the patient's other submissions, newest first
exports.detail = async (id) => {
  const verification = await PatientVerification.findById(id).populate(populateReviewer).lean();
  if (!verification) throw new AppError('No verification found with that ID', 404);

  const profile = await PatientProfile.findById(verification.patientId)
    .select('userId fullName dateOfBirth gender location.governorate location.area identityStatus')
    .lean();
  const [idDocument, selfie, idBackDocument, user, others] = await Promise.all([
    photoOf(verification.idDocumentKey, verification.idDocumentUrl, 'national-id'),
    photoOf(verification.selfieKey, verification.selfieUrl, 'selfie'),
    verification.evidenceVersion === 2 ? photoOf(verification.idBackDocumentKey, null, 'national-id-back') : null,
    profile ? User.findById(profile.userId).select('phone isActive').lean() : null,
    PatientVerification.find({ patientId: verification.patientId, _id: mongoose.trusted({ $ne: verification._id }) })
      .select('status rejectionReason createdAt reviewedAt')
      .sort({ createdAt: -1, _id: -1 })
      .lean(),
  ]);

  return {
    verification: {
      id: verification._id,
      status: verification.status,
      // both photos, ready to open (links last `expiresIn` seconds): { url, kind: image|pdf, expiresIn, unavailable }
      idDocument,
      selfie,
      idBackDocument,
      backRequired: verification.evidenceVersion === 2,
      retainableSlots: evidenceReuse.eligibleSlots(verification, profile).filter(slot => Boolean(({idDocument,selfie,idBackDocument})[slot]?.url)),
      reusableEvidenceSlots: verification.reusableEvidenceSlots || [],
      aiReview: publicAiReview(verification),
      // read from the ID photos, beside what the patient submitted
      cardRead: cardReadReview(verification.cardRead, {
        dateOfBirth: verification.identitySnapshot?.dateOfBirth || profile?.dateOfBirth,
        gender: profile?.gender,
      }),
      idDocumentUrl: idDocument.url,
      selfieUrl: selfie.url,
      rejectionReason: verification.rejectionReason || null,
      createdAt: verification.createdAt,
      reviewedAt: verification.reviewedAt || null,
      reviewedBy: verification.reviewedBy || null,
    },
    patient: profile
      ? {
          id: profile._id,
          fullName: profile.fullName || null,
          dateOfBirth: profile.dateOfBirth || null,
          gender: profile.gender || null,
          location: { governorate: profile.location?.governorate || null, area: profile.location?.area || null },
          identityStatus: profile.identityStatus,
        }
      : null,
    user: user ? { phoneMasked: maskPhone(user.phone), isActive: user.isActive } : null,
    history: others.map((item) => ({
      id: item._id,
      status: item.status,
      rejectionReason: item.rejectionReason || null,
      createdAt: item.createdAt,
      reviewedAt: item.reviewedAt || null,
    })),
  };
};

// The decision (status verified or rejected), in one transaction with the profile's identityStatus.
// Only a pending submission can be decided; the second of two staff gets 409 and nothing changes.
const decide = async (ctx, id, status, rejectionReason, keepSlots) => {
  const current = await findVerification(id);
  if (current.status !== 'pending') throw new AppError(`This submission is already ${current.status}`, 400);
  const decided = await inTransaction(async (session) => {
    const row = await PatientVerification.findById(current._id).session(session).lean();
    if (!row || row.status !== 'pending') throw new AppError(CHANGED_MEANWHILE, 409);
    const profile = await PatientProfile.findById(row.patientId).session(session).lean();
    if (!profile || profile.identityStatus !== 'pending' || (row.patientUserId && String(row.patientUserId) !== String(profile.userId))) {
      throw new AppError('Patient identity state is inconsistent; reconcile before deciding.', 409);
    }
    if (await PatientVerification.exists({ patientId: row.patientId, status: 'pending', _id: mongoose.trusted({ $ne: row._id }) }).session(session)) {
      throw new AppError('Multiple pending submissions require reconciliation.', 409);
    }
    if (status === 'verified') {
      if (!(row.idDocumentKey || row.idDocumentUrl) || !(row.selfieKey || row.selfieUrl)) throw new AppError('Both identity images are required.', 400);
      if (row.evidenceVersion != null && ![1, 2].includes(row.evidenceVersion)) throw new AppError('Unsupported evidence version.', 409);
      if (row.evidenceVersion === 2 && (!row.idBackDocumentId || !row.idBackDocumentKey || !/^[a-f0-9]{64}$/.test(row.idBackDocumentSha256 || '') || new Set([row.idDocumentKey,row.selfieKey,row.idBackDocumentKey]).size !== 3 || new Set([row.idDocumentSha256,row.selfieSha256,row.idBackDocumentSha256]).size !== 3 || new Set([row.idDocumentId,row.selfieDocumentId,row.idBackDocumentId].map(String)).size !== 3 || !row.idDocumentId || !row.selfieDocumentId)) throw new AppError('ID back evidence is incomplete or duplicated.', 409);
      if ([1, 2].includes(row.evidenceVersion)) {
        if (!row.idDocumentKey || !row.selfieKey || row.idDocumentKey === row.selfieKey ||
            !/^[a-f0-9]{64}$/.test(row.idDocumentSha256 || '') || !/^[a-f0-9]{64}$/.test(row.selfieSha256 || '') ||
            row.idDocumentSha256 === row.selfieSha256 || !row.identitySnapshot?.dateOfBirth ||
            row.identitySnapshot.fullName !== profile.fullName ||
            new Date(row.identitySnapshot.dateOfBirth).getTime() !== new Date(profile.dateOfBirth).getTime()) {
          throw new AppError('Identity evidence changed or is incomplete. Request a new submission.', 409);
        }
      }
    }
    const set = { status, reviewedAt: new Date(), reviewedBy: ctx.staff._id };
    if (rejectionReason) set.rejectionReason = rejectionReason;
    if (status === 'rejected') {
      const keep = evidenceReuse.selectedSlots(row,profile,keepSlots);
      if (keep.length) set.reusableEvidenceSlots = keep;
    }
    const updated = await PatientVerification.findOneAndUpdate(
      { _id: current._id, status: 'pending' },
      { $set: set },
      { returnDocument: 'after', runValidators: true, session }
    ).select(NO_PHOTOS);
    if (!updated) throw new AppError(CHANGED_MEANWHILE, 409);
    const result = await PatientProfile.updateOne({ _id: updated.patientId, identityStatus: 'pending' }, { $set: { identityStatus: status }, $inc: { verificationRevision: 1 } }, { session });
    if (result.matchedCount !== 1) throw new AppError(CHANGED_MEANWHILE, 409);
    return updated;
  });
  await decided.populate(populateReviewer);

  // After the commit: the audit line (never a photo link) and the patient's notification
  await auditService.record(ctx, `patient_verification.${status === 'verified' ? 'approved' : 'rejected'}`, {
    target: decided._id,
    targetModel: 'PatientVerification',
    meta: { status, previousStatus: 'pending', reason: rejectionReason || undefined, ...(decided.reusableEvidenceSlots?.length ? { retainedSlots: decided.reusableEvidenceSlots } : {}) },
  });
  await notifyPatient(decided.patientId, 'patient_verification_reviewed', {
    variant: status,
    entityType: 'patient_verification',
    entityId: decided._id,
    eventKey: eventKey('patient_verification_reviewed', decided._id, decided.reviewedAt),
    vars: { reason: rejectionReason },
  });
  return decided;
};

// PATCH /patient-verifications/:id/approve   (pending -> verified)
exports.approve = (ctx, id) => decide(ctx, id, 'verified');

// PATCH /patient-verifications/:id/reject   (pending -> rejected) with a reason the patient will read
exports.reject = (ctx, id, rejectionReason, keepSlots) => decide(ctx, id, 'rejected', rejectionReason, keepSlots);
