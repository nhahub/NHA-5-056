/**
 * Turns Client API responses into the shapes the UI uses. Tolerant on purpose (populated or raw ids,
 * `data.items` or `data`), so small backend differences don't break screens. Adapt here, not in components.
 */
export function unwrap(json) {
  return json?.data ?? json ?? null;
}

const idOf = (value) => (value && typeof value === 'object' ? (value._id ?? value.id ?? null) : (value ?? null));
const listFrom = (data, ...keys) => {
  if (Array.isArray(data)) return data;
  for (const key of keys) if (Array.isArray(data?.[key])) return data[key];
  return [];
};

export function professionKey(name = '') {
  if (/nurs|تمريض|ممرض/i.test(name)) return 'nurse';
  if (/physi|therap|علاج/i.test(name)) return 'physio';
  return 'other';
}

export function adaptProfession(raw) {
  if (!raw) return null;
  if (typeof raw !== 'object') return { id: raw, name: '', key: 'other' };
  return { id: idOf(raw), name: raw.nameEn ?? raw.name ?? raw.nameAr ?? '', nameAr: raw.nameAr, nameEn: raw.nameEn, key: professionKey(raw.nameEn ?? raw.name ?? ''), description: raw.description ?? '', qualifications: raw.qualifications ?? null, interviewRequired: raw.interviewRequired };
}

export function adaptProfessions(json) {
  return listFrom(unwrap(json), 'professions').map(adaptProfession);
}

export function adaptProviderProfile(raw) {
  if (!raw) return null;
  return {
    id: idOf(raw),
    userId: idOf(raw.userId),
    fullName: raw.fullName ?? '',
    profession: adaptProfession(raw.professionId ?? raw.profession),
    photoUrl: raw.photoUrl ?? null,
    bio: raw.bio ?? '',
    yearsOfExperience: raw.yearsOfExperience ?? 0,
    education: (raw.education ?? []).map((item) => ({
      degree: item.degree ?? '',
      institution: item.institution ?? '',
      year: item.year ?? item.graduationYear ?? null,
    })),
    certifications: raw.certifications ?? [],
    serviceArea: raw.serviceArea ?? [],
    availability: (raw.availability ?? []).map((item) => ({
      ...item,
      day: String(item.day ?? '').toLowerCase(),
    })),
    isApproved: Boolean(raw.isApproved),
    isAvailable: typeof raw.isAvailable === 'boolean' ? raw.isAvailable : undefined, // undefined = backend has no field yet
    ratingAvg: raw.ratingAvg ?? 0,
    ratingCount: raw.ratingCount ?? 0,
    balance: raw.balance ?? 0,
    createdAt: raw.createdAt ?? null,
    updatedAt: raw.updatedAt ?? null,
  };
}

/** GET /profiles/me → { email, profile } */
export function adaptMyProfile(json) {
  const data = unwrap(json);
  const profile = adaptProviderProfile(data?.profile ?? (data && !data.user ? data : null));
  return data?.user ? { email: data.user.email ?? null, phone: data.user.phone ?? null, phoneVerified: data.user.phoneVerified === true, profile } : { profile };
}

export function adaptRequirements(json) {
  const data = unwrap(json);
  if (!Array.isArray(data?.requirements) && !Array.isArray(data)) throw new Error('Invalid document requirements response');
  return listFrom(data, 'requirements').filter((item) => item.scope !== 'service').map((item) => ({
    type: item.documentType,
    labelAr: item.labelAr,
    acceptedFormats: item.acceptedFormats,
    maxSizeMb: item.maxSizeMb,
    expiryRequired: item.expiryRequired === true,
    expiresAt: item.expiresAt,
    allowMultiple: item.allowMultiple === true,
    documents: item.documents ?? [],
    canDelete: item.canDelete === true,
    label: item.label ?? item.documentType,
    description: item.description ?? '',
    category: item.category ?? null,
    authority: item.authority ?? null,
    required: item.required !== false,
    status: item.status ?? (item.isUploaded ? 'pending_review' : 'missing'),
    documentId: item.documentId ?? null,
    uploadedAt: item.uploadedAt ?? null,
    rejectionReason: item.rejectionReason ?? null,
  }));
}

export function adaptApplicationStatus(json) {
  const data = unwrap(json);
  const app = data?.application;
  return {
    providerApproved: Boolean(data?.provider?.isApproved),
    application: app
      ? {
          id: idOf(app),
          status: app.status,
          licenseNumber: app.licenseNumber ?? null,
          licenseExpiry: app.licenseExpiry ?? null,
          submittedAt: app.submittedAt ?? null,
          // The Admin API writes rejectionReason; the Client's own decisions use decisionReason.
          decisionReason: app.rejectionReason ?? app.decisionReason ?? null,
          decidedAt: app.decidedAt ?? app.reviewedAt ?? null,
        }
      : null,
  };
}

export function adaptService(raw) {
  if (!raw) return null;
  return {
    id: idOf(raw),
    title: raw.title ?? '',
    description: raw.description ?? '',
    price: raw.price ?? 0,
    currency: raw.currency ?? 'EGP',
    durationMinutes: raw.durationMinutes ?? 60,
    publicationStatus: raw.publicationStatus ?? 'draft',
    moderationStatus: raw.moderationStatus ?? 'pending_review',
    rejectionReason: raw.rejectionReason ?? null,
    suspensionReason: raw.suspensionReason ?? null,
    serviceAreas: raw.serviceAreas ?? [],
    categoryId: idOf(raw.categoryId),
    updatedAt: raw.updatedAt ?? null,
  };
}

export function adaptServices(json) {
  return listFrom(unwrap(json), 'services', 'items').map(adaptService);
}

export function adaptServiceResult(json) {
  const data = unwrap(json);
  return adaptService(data?.service ?? data);
}

export function adaptCategories(json) {
  return listFrom(unwrap(json), 'categories').map((item) => ({ id: idOf(item), name: item.name ?? '' }));
}

export function adaptRequest(raw) {
  if (!raw) return null;
  const service = raw.serviceSnapshot ?? raw.service ?? raw.serviceId ?? raw.catalogId ?? {};
  const patient = raw.patient ?? raw.patientProfile ?? raw.patientId ?? {};
  const location = raw.location ?? raw.address ?? raw.serviceLocation ?? {};
  const streetAddress = [location.street, location.buildingNumber, location.apartmentNumber, location.locationNotes]
    .filter(Boolean)
    .join(', ');
  return {
    id: idOf(raw),
    status: ({ pending_provider: 'pending', provider_rejected: 'rejected' })[raw.status] ?? raw.status,
    scheduledAt: raw.scheduledAt ?? raw.scheduledFor ?? raw.appointmentDate ?? raw.date ?? null,
    createdAt: raw.createdAt ?? null,
    price: raw.priceSnapshot ?? raw.agreedPrice ?? raw.price ?? service.price ?? null,
    currency: raw.currency ?? raw.currencySnapshot ?? service.currency ?? 'EGP',
    service: {
      id: idOf(service),
      title: service.title ?? raw.serviceTitleSnapshot ?? raw.serviceTitle ?? '',
      nameAr: service.nameAr ?? '',
      nameEn: service.nameEn ?? '',
      durationMinutes: service.durationMinutes ?? raw.serviceDurationMinutesSnapshot ?? raw.durationMinutes ?? null,
    },
    patient: {
      name: patient.fullName ?? patient.name ?? raw.patientName ?? '',
      gender: patient.gender ?? null,
      dateOfBirth: patient.dateOfBirth ?? null,
      phone: patient.phone ?? raw.patientPhone ?? null,
      photoUrl: patient.photoUrl ?? null,
    },
    location: {
      governorate: location.governorate ?? null,
      city: location.city ?? null,
      address: location.address ?? location.details ?? (streetAddress || null),
    },
    notes: raw.notes ?? raw.patientNotes ?? '',
    cancellationReason: raw.cancellationReason ?? raw.providerResponseReason ?? raw.rejectionReason ?? null,
    deliveryMode: raw.deliveryMode ?? null,
    paymentMethod: raw.paymentMethod ?? null,
    paymentStatus: raw.paymentStatus ?? null,
    statusHistory: Array.isArray(raw.statusHistory) ? raw.statusHistory : [],
    visitStartedAt: raw.visitStartedAt ?? null,
    visitEndedAt: raw.visitEndedAt ?? null,
    actualVisitDurationSeconds: raw.actualVisitDurationSeconds ?? null,
    visitDurationReviewRequired: raw.visitDurationReviewRequired === true,
    visitDurationReviewReason: raw.visitDurationReviewReason ?? null,
    visitReviewFlags: Array.isArray(raw.visitReviewFlags) ? raw.visitReviewFlags : [],
    visitVerificationHistory: Array.isArray(raw.visitVerificationHistory) ? raw.visitVerificationHistory : [],
    completionMethod: raw.completionMethod ?? null,
    visitDispute: raw.visitDispute ?? null,
    completionRequest: raw.completionRequest ?? null,
    timeProposal: typeof raw.timeProposalId === 'object' ? raw.timeProposalId : null,
  };
}

export function adaptRequests(json) {
  return listFrom(unwrap(json), 'requests', 'serviceRequests', 'items').map(adaptRequest);
}

export function adaptRequestResult(json) {
  const data = unwrap(json);
  return adaptRequest(data?.request ?? data?.serviceRequest ?? data);
}

/** GET /providers/:id → { provider, services } */
export function adaptPublicProvider(json) {
  const data = unwrap(json);
  const rawProvider = data?.provider ?? data?.profile;
  const provider = adaptProviderProfile(rawProvider);
  if (!provider?.id) return null;
  return {
    provider: { ...provider, title: rawProvider.title ?? null, profession: rawProvider.title ? adaptProfession({name:rawProvider.title.nameEn || rawProvider.title.nameAr}) : provider.profession, isApproved: rawProvider.generallyVerified === true, generallyVerified: rawProvider.generallyVerified === true, coverage: rawProvider.coverage ?? [], certifications: rawProvider.certifications ?? [], followerCount: rawProvider.followerCount, ratingAvg: rawProvider.ratingAvg, createdAt: rawProvider.memberSince ?? provider.createdAt },
    services: listFrom(data, 'approvedServices'),
  };
}

export function adaptPublicProviders(json) {
  return listFrom(unwrap(json), 'providers').map(adaptProviderProfile).filter((item) => item?.id);
}

/** One interview or practical exam. Staff notes never reach this API. */
function adaptAssessment(raw, kind) {
  return {
    id: idOf(raw),
    kind, // 'interview' | 'exam'
    mode: raw.interviewType ?? raw.examType ?? raw.type ?? null, // 'online' | 'offline'
    scheduledAt: raw.scheduledAt ?? null,
    meetingUrl: raw.meetingUrl ?? null,
    location: raw.location ?? null,
    description: raw.description ?? '',
    status: raw.status ?? 'scheduled', // scheduled | completed | cancelled | rescheduled
    result: raw.result ?? 'pending', // pending | passed | failed
  };
}

/** GET /provider-applications/assessments → { applicationStatus, items } (newest schedule last) */
export function adaptAssessments(json) {
  const data = unwrap(json);
  const items = [
    ...listFrom(data, 'interviews').map((item) => adaptAssessment(item, 'interview')),

  ].sort((a, b) => new Date(a.scheduledAt ?? 0) - new Date(b.scheduledAt ?? 0));
  return { applicationStatus: data?.applicationStatus ?? null, items };
}

const textList = (value) => (Array.isArray(value) ? value.filter((item) => typeof item === 'string' && item.trim()) : []);

/** GET /provider/visits/:id/care-info → { available, reason, careInfo } */
export function adaptCareInfo(data) {
  if (!data.available) return { available: false, reason: data.reason || 'not_provided', careInfo: null };
  const info = data.careInfo || {};
  return {
    available: true,
    reason: null,
    careInfo: {
      careNeeds: textList(info.careNeeds),
      allergies: textList(info.allergies),
      noAllergies: info.noAllergies === true,
      medications: textList(info.medications),
      chronicDiseases: textList(info.chronicDiseases),
      mobility: { level: info.mobility?.level || '', notes: info.mobility?.notes || '' },
      specialCareNeeds: typeof info.specialCareNeeds === 'string' ? info.specialCareNeeds : '',
      source: info.source === 'reviewed' ? 'reviewed' : 'patient',
      updatedAt: info.updatedAt ? new Date(info.updatedAt) : null,
    },
  };
}
