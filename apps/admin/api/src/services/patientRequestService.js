// Patient service requests, read only (v3). The Client API writes `Patient_Requests` and `offers`; the admin follows
// them here: all / active / closed requests, one request with its offers (the providers who applied) and its booking.
// The patient's full address is shown to staff (they handle disputes) but never written to the audit log.
const mongoose = require('mongoose');
const PatientRequest = require('../models/patientRequestModel');
const Offer = require('../models/offerModel');
const ServiceCatalog = require('../models/serviceCatalogModel');
const PatientProfile = require('../models/patientProfileModel');
const ProviderProfile = require('../models/providerProfileModel');
const Booking = require('../models/bookingModel');
const AppError = require('../utils/appError');
const paginate = require('../utils/paginate');
const escapeRegex = require('../utils/escapeRegex');
const { isId } = require('../utils/objectId');

const { trusted } = mongoose;
const ACTIVE = ['open'];
const CLOSED = ['assigned', 'cancelled', 'expired', 'declined'];
const map = (list) => new Map(list.map((doc) => [String(doc._id), doc]));

// GET /patient-requests?state=active|closed|all&status=&type=public|direct&catalogId=&governorate=&q=&page=&limit=
exports.list = async (query) => {
  const { page, limit, skip } = paginate(query);
  const filter = {};
  const state = ['active', 'closed', 'all'].includes(query.state) ? query.state : 'all';
  if (typeof query.status === 'string' && [...ACTIVE, ...CLOSED].includes(query.status)) filter.status = query.status;
  else if (state === 'active') filter.status = trusted({ $in: ACTIVE });
  else if (state === 'closed') filter.status = trusted({ $in: CLOSED });
  if (['public', 'direct'].includes(query.type)) {
    // v2 rows have no type: they are public
    filter.type = query.type === 'public' ? trusted({ $in: ['public', null] }) : 'direct';
  }
  if (isId(query.catalogId)) filter.catalogId = query.catalogId;
  if (typeof query.governorate === 'string' && query.governorate) filter['address.governorate'] = query.governorate.slice(0, 40);
  if (typeof query.q === 'string' && query.q.trim()) {
    const pattern = new RegExp(escapeRegex(query.q.trim().slice(0, 80)), 'i');
    const patients = await PatientProfile.find({ fullName: pattern }).select('_id').limit(200).lean();
    filter.$or = [{ description: pattern }, { patientId: trusted({ $in: patients.map((p) => p._id) }) }];
  }
  const [requests, total] = await Promise.all([
    PatientRequest.find(filter).sort({ createdAt: -1, _id: -1 }).skip(skip).limit(limit).lean(),
    PatientRequest.countDocuments(filter),
  ]);
  const [catalogs, patients, providers] = await Promise.all([
    ServiceCatalog.find({ _id: trusted({ $in: requests.map((r) => r.catalogId).filter(Boolean) }) }).select('code nameAr nameEn').lean(),
    PatientProfile.find({ _id: trusted({ $in: requests.map((r) => r.patientId).filter(Boolean) }) }).select('fullName').lean(),
    ProviderProfile.find({ _id: trusted({ $in: requests.map((r) => r.targetProviderId).filter(Boolean) }) }).select('fullName').lean(),
  ]);
  const catalogOf = map(catalogs);
  const patientOf = map(patients);
  const providerOf = map(providers);
  return {
    requests: requests.map((request) => {
      const catalog = catalogOf.get(String(request.catalogId));
      const target = request.targetProviderId ? providerOf.get(String(request.targetProviderId)) : null;
      return {
        id: request._id,
        type: request.type || 'public',
        status: request.status,
        service: catalog ? { id: catalog._id, code: catalog.code, nameAr: catalog.nameAr, nameEn: catalog.nameEn } : null,
        patient: { id: request.patientId, fullName: patientOf.get(String(request.patientId))?.fullName || null },
        targetProvider: target ? { id: target._id, fullName: target.fullName } : null,
        governorate: request.address?.governorate || null,
        city: request.address?.city || null,
        budget: request.budget ?? null,
        minPriceSnapshot: request.minPriceSnapshot ?? null,
        preferredAt: request.preferredTime?.from || null,
        offersCount: request.offersCount ?? null,
        expiresAt: request.expiresAt || null,
        createdAt: request.createdAt,
      };
    }),
    total,
    page,
  };
};

// GET /patient-requests/:id   the request, its offers (with the providers) and the booking it became
exports.detail = async (id) => {
  const request = await PatientRequest.findById(id).lean();
  if (!request) throw new AppError('No patient request found with that ID', 404);
  const [catalog, patient, offers, booking] = await Promise.all([
    ServiceCatalog.findById(request.catalogId).select('code nameAr nameEn pricing priceReference').lean(),
    PatientProfile.findById(request.patientId).select('fullName location').lean(),
    Offer.find({ requestId: request._id }).sort({ createdAt: 1 }).lean(),
    request.assignedBookingId ? Booking.findById(request.assignedBookingId).select('status price scheduledAt source').lean() : null,
  ]);
  const providerIds = [...offers.map((o) => o.providerId), request.targetProviderId].filter(Boolean);
  const providers = await ProviderProfile.find({ _id: trusted({ $in: providerIds }) })
    .select('fullName photoUrl ratingAvg ratingCount yearsOfExperience')
    .lean();
  const providerOf = map(providers);
  const shapeProvider = (pid) => {
    const provider = providerOf.get(String(pid));
    return provider
      ? {
          id: provider._id,
          fullName: provider.fullName,
          photoUrl: provider.photoUrl || null,
          ratingAvg: provider.ratingAvg ?? null,
          ratingCount: provider.ratingCount || 0,
          yearsOfExperience: provider.yearsOfExperience ?? null,
        }
      : null;
  };
  return {
    request: {
      id: request._id,
      type: request.type || 'public',
      status: request.status,
      description: request.description,
      address: request.address || null,
      preferredTime: request.preferredTime || null,
      budget: request.budget ?? null,
      minPriceSnapshot: request.minPriceSnapshot ?? null,
      currency: request.currency || 'EGP',
      expiresAt: request.expiresAt || null,
      cancellationReason: request.cancellationReason || null,
      providerResponse: request.providerResponse || null,
      createdAt: request.createdAt,
      updatedAt: request.updatedAt,
    },
    service: catalog ? { id: catalog._id, code: catalog.code, nameAr: catalog.nameAr, nameEn: catalog.nameEn } : null,
    patient: patient ? { id: patient._id, fullName: patient.fullName || null } : null,
    targetProvider: request.targetProviderId ? shapeProvider(request.targetProviderId) : null,
    offers: offers.map((offer) => ({
      id: offer._id,
      kind: offer.kind || 'offer',
      status: offer.status,
      price: offer.price,
      availableAt: offer.availableAt || null,
      durationMinutes: offer.durationMinutes || null,
      message: offer.message || '',
      createdAt: offer.createdAt,
      acceptedAt: offer.acceptedAt || null,
      provider: shapeProvider(offer.providerId),
    })),
    booking: booking ? { id: booking._id, status: booking.status, price: booking.price, scheduledAt: booking.scheduledAt, source: booking.source } : null,
  };
};
