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

const populateReviewer = { path: 'reviewedBy', select: 'name email role', options: { includeInactive: true } };
// the list and the decision answers never carry the photo references
const NO_PHOTOS = '-idDocumentUrl -selfieUrl -idDocumentKey -selfieKey';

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
  const [idDocument, selfie, user, others] = await Promise.all([
    photoOf(verification.idDocumentKey, verification.idDocumentUrl, 'national-id'),
    photoOf(verification.selfieKey, verification.selfieUrl, 'selfie'),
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
const decide = async (ctx, id, status, rejectionReason) => {
  const current = await findVerification(id);
  if (current.status !== 'pending') throw new AppError(`This submission is already ${current.status}`, 400);
  if (status === 'verified') {
    // An identity is approved only on both photos: the ID and the selfie (an R2 key, or a link on older rows)
    const photos = await PatientVerification.findById(current._id)
      .select('idDocumentKey selfieKey idDocumentUrl selfieUrl')
      .lean();
    const hasId = Boolean(photos?.idDocumentKey || photos?.idDocumentUrl);
    const hasSelfie = Boolean(photos?.selfieKey || photos?.selfieUrl);
    if (!hasId || !hasSelfie) {
      throw new AppError('This submission is missing the ID photo or the selfie, so it cannot be approved. Reject it so the patient can send both photos.', 400);
    }
  }

  const decided = await inTransaction(async (session) => {
    const set = { status, reviewedAt: new Date(), reviewedBy: ctx.staff._id };
    if (rejectionReason) set.rejectionReason = rejectionReason;
    const updated = await PatientVerification.findOneAndUpdate(
      { _id: current._id, status: 'pending' },
      { $set: set },
      { returnDocument: 'after', runValidators: true, session }
    ).select(NO_PHOTOS);
    if (!updated) throw new AppError(CHANGED_MEANWHILE, 409);
    await PatientProfile.updateOne({ _id: updated.patientId }, { $set: { identityStatus: status } }, { session });
    return updated;
  });
  await decided.populate(populateReviewer);

  // After the commit: the audit line (never a photo link) and the patient's notification
  await auditService.record(ctx, `patient_verification.${status === 'verified' ? 'approved' : 'rejected'}`, {
    target: decided._id,
    targetModel: 'PatientVerification',
    meta: { status, previousStatus: 'pending', reason: rejectionReason || undefined },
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
exports.reject = (ctx, id, rejectionReason) => decide(ctx, id, 'rejected', rejectionReason);
