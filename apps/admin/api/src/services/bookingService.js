// The bookings monitor (Step 16A): read only. The admin follows bookings (list, filters, details); payment is cash
// and the cancellation and refund rules are still undecided, so there is no admin cancel or refund (BACKLOG.md).
// Privacy: the booking address is never returned, phones only masked, and nothing about health.

const mongoose = require('mongoose');
const Booking = require('../models/bookingModel');
const PatientProfile = require('../models/patientProfileModel');
const ProviderProfile = require('../models/providerProfileModel');
const ServiceCatalog = require('../models/serviceCatalogModel');
const Service = require('../models/serviceModel');
const User = require('../models/userModel');
const LedgerEntry = require('../models/ledgerEntryModel');
const AppError = require('../utils/appError');
const paginate = require('../utils/paginate');
const maskPhone = require('../utils/maskPhone');
const { cairoMidnight, addDays } = require('../utils/reportRange');

const { trusted } = mongoose;
const unique = (values) => [...new Set(values.filter(Boolean).map(String))];
const SORTS = {
  created_desc: { createdAt: -1, _id: -1 },
  scheduled_asc: { scheduledAt: 1, _id: 1 },
  scheduled_desc: { scheduledAt: -1, _id: -1 },
};

// The people and the service of many bookings at once (one query per collection, never one per row)
const lookups = async (bookings) => {
  const [patients, providers, catalogs] = await Promise.all([
    PatientProfile.find({ _id: trusted({ $in: unique(bookings.map((b) => b.patientId)) }) }).select('fullName userId').lean(),
    ProviderProfile.find({ _id: trusted({ $in: unique(bookings.map((b) => b.providerId)) }) }).select('fullName userId').lean(),
    ServiceCatalog.find({ _id: trusted({ $in: unique(bookings.map((b) => b.catalogId)) }) }).select('code nameAr nameEn').lean(),
  ]);
  const map = (docs) => new Map(docs.map((d) => [String(d._id), d]));
  return { patients: map(patients), providers: map(providers), catalogs: map(catalogs) };
};

const itemOf = (booking, { patients, providers, catalogs }) => {
  const patient = patients.get(String(booking.patientId));
  const provider = providers.get(String(booking.providerId));
  const catalog = catalogs.get(String(booking.catalogId));
  return {
    id: booking._id,
    status: booking.status,
    source: booking.source,
    scheduledAt: booking.scheduledAt,
    durationMinutes: booking.durationMinutes,
    price: booking.price, // EGP
    paymentStatus: booking.paymentStatus,
    createdAt: booking.createdAt,
    completedAt: booking.completedAt || null,
    completionMethod: booking.completionMethod || null,
    visitStartedAt: booking.visitStartedAt || null,
    visitEndedAt: booking.visitEndedAt || null,
    actualVisitDurationSeconds: booking.actualVisitDurationSeconds ?? null,
    visitDurationReviewRequired: booking.visitDurationReviewRequired === true,
    visitDurationReviewReason: booking.visitDurationReviewReason || null,
    visitReviewFlags: Array.isArray(booking.visitReviewFlags) ? booking.visitReviewFlags : [],
    visitReviewedAt: booking.visitReview?.reviewedAt || null,
    visitDispute: booking.visitDispute || null,
    completionRequestStatus: booking.completionRequest?.status || null,
    completionDeadlineAt: booking.completionRequest?.deadlineAt || null,
    completionDisputedAt: booking.completionRequest?.disputedAt || null,
    visitDisputeStatus: booking.visitDispute?.status || null,
    cancelledBy: booking.cancelledBy || null,
    patient: patient ? { id: patient._id, fullName: patient.fullName || null } : null,
    provider: provider ? { id: provider._id, fullName: provider.fullName || null } : null,
    catalog: catalog ? { id: catalog._id, code: catalog.code, nameAr: catalog.nameAr, nameEn: catalog.nameEn } : null,
  };
};

// GET /bookings?status=&source=&paymentStatus=&providerId=&patientId=&catalogId=&from=&to=&sort=&page=&limit=
// from / to are Cairo dates on scheduledAt (both whole days included)
exports.list = async (query) => {
  const { page, limit, skip } = paginate(query);
  const filter = {};
  if (query.status !== undefined && query.status !== 'all') filter.status = query.status;
  ['source', 'paymentStatus', 'providerId', 'patientId', 'catalogId'].forEach((key) => {
    if (query[key] !== undefined) filter[key] = query[key];
  });
  if (query.stale === 'true' && !filter.status) filter.status = trusted({ $in: ['confirmed','upcoming','provider_on_the_way','arrived','in_progress'] });
  // finished visits flagged for a look (short, long, auto-closed, started far from the appointment)
  if (query.visitReview === 'pending') {
    filter.visitDurationReviewRequired = true;
    filter['visitReview.reviewedAt'] = null;
  } else if (query.visitReview === 'reviewed') {
    filter.visitDurationReviewRequired = true;
    filter['visitReview.reviewedAt'] = trusted({ $ne: null });
  }
  if (query.from !== undefined || query.to !== undefined || query.stale === 'true') {
    const range = {};
    if (query.from !== undefined) range.$gte = cairoMidnight(query.from);
    if (query.to !== undefined) range.$lt = cairoMidnight(addDays(query.to, 1));
    if (query.stale === 'true') {
      const cutoff = new Date(Date.now() - 86400000);
      if (!range.$lt || range.$lt > cutoff) range.$lt = cutoff;
    }
    filter.scheduledAt = trusted(range);
  }

  const [bookings, total] = await Promise.all([
    Booking.find(filter).sort(SORTS[query.sort ?? 'created_desc']).skip(skip).limit(limit).lean(),
    Booking.countDocuments(filter),
  ]);
  const found = await lookups(bookings);
  return { bookings: bookings.map((b) => itemOf(b, found)), total, page };
};

// GET /bookings/:id   everything to follow one booking (no address), with the commission entry when there is one
exports.detail = async (id) => {
  const booking = await Booking.findById(id).lean(); // address is select:false
  if (!booking) throw new AppError('No booking found with that ID', 404);

  const found = await lookups([booking]);
  const patient = found.patients.get(String(booking.patientId));
  const provider = found.providers.get(String(booking.providerId));
  const [users, service, entry] = await Promise.all([
    User.find({ _id: trusted({ $in: unique([patient?.userId, provider?.userId]) }) }).select('phone').lean(),
    booking.serviceId ? Service.findById(booking.serviceId).select('titleAr titleEn').lean() : null,
    LedgerEntry.findOne({ idempotencyKey: `commission:${booking._id}` }).lean(),
  ]);
  const phoneOf = new Map(users.map((u) => [String(u._id), maskPhone(u.phone)]));
  const item = itemOf(booking, found);

  return {
    ...item,
    visitVerificationHistory: booking.visitVerificationHistory || [],
    completionRequest: booking.completionRequest || null,
    visitReview: booking.visitReview || null,
    deliveryMode: booking.deliveryMode,
    paymentMethod: booking.paymentMethod,
    cancelReason: booking.cancellationReason || booking.cancelReason || null,
    rejectionReason: booking.rejectionReason || null,
    proposedScheduledAt: booking.proposedScheduledAt || null,
    proposalExpiresAt: booking.proposalExpiresAt || null,
    reminderOneSentAt: booking.reminderOneSentAt || null,
    reminderTwoSentAt: booking.reminderTwoSentAt || null,
    serviceId: booking.serviceId || null,
    requestId: booking.requestId || null,
    offerId: booking.offerId || null,
    service: service ? { id: service._id, titleAr: service.titleAr, titleEn: service.titleEn } : null,
    patient: item.patient ? { ...item.patient, phoneMasked: phoneOf.get(String(patient.userId)) || null } : null,
    provider: item.provider ? { ...item.provider, phoneMasked: phoneOf.get(String(provider.userId)) || null } : null,
    commissionEntry: entry
      ? {
          amount: entry.amount, // piastres (negative: taken from the provider)
          balanceAfter: entry.balanceAfter,
          rate: entry.meta?.rate ?? null,
          bookingPrice: entry.meta?.bookingPrice ?? null, // EGP
          createdAt: entry.createdAt,
        }
      : null,
  };
};
