/**
 * Response adapters for Patient Profile & Identity Verification API
 * Transform backend responses to frontend data structures
 */

const asDate = (value) => (value ? new Date(value) : null);
const list = (value) => (Array.isArray(value) ? value : []);

/** The private medical section, as the patient sees it */
export function adaptMedical(medical) {
  const m = medical || {};
  return {
    careNeeds: list(m.careNeeds),
    conditions: list(m.conditions),
    chronicDiseases: list(m.chronicDiseases),
    currentProblems: m.currentProblems || '',
    specialCareNeeds: m.specialCareNeeds || '',
    surgeries: list(m.surgeries),
    allergies: list(m.allergies),
    medications: list(m.medications),
    mobility: { level: m.mobility?.level || '', notes: m.mobility?.notes || '' },
    notes: m.notes || '',
    none: {
      allergies: m.none?.allergies === true,
      medications: m.none?.medications === true,
      chronicDiseases: m.none?.chronicDiseases === true,
      surgeries: m.none?.surgeries === true,
    },
    shareWithProviders: m.shareWithProviders !== false,
    updatedAt: asDate(m.updatedAt),
    // 'patient' (what the patient wrote) or 'reviewed' (a medically qualified admin reviewed this exact content)
    source: m.source === 'reviewed' ? 'reviewed' : 'patient',
    review: m.review ? { at: asDate(m.review.at), byName: m.review.byName || null, note: m.review.note || null } : null,
    reviewOutdated: m.reviewOutdated === true,
  };
}

/**
 * Adapt GET/PATCH /api/patient/profile, PUT /profile/medical and the photo calls (all answer the same shape)
 */
export function adaptProfileResponse(response) {
  if (!response?.success || !response?.data) {
    throw new Error('Invalid profile response structure');
  }
  const { profile, medical, completion, completeness, missingFields, identityStatus, bookingEligible } = response.data;
  const location = profile?.location || {};
  return {
    profile: {
      id: profile?.id || profile?._id || null,
      fullName: profile?.fullName || '',
      // what the patient goes by on the site; fullName stays the verified name (ID card)
      displayName: profile?.displayName || '',
      dateOfBirth: asDate(profile?.dateOfBirth),
      gender: profile?.gender || null,
      photoUrl: profile?.photoUrl || null,
      preferredLanguage: profile?.preferredLanguage || '',
      phone: profile?.phone || null,
      phoneVerified: profile?.phoneVerified === true,
      email: profile?.email || null,
      emailVerified: profile?.emailVerified === true,
      location: {
        governorate: location.governorate || '',
        area: location.area || location.city || '',
        city: location.area || location.city || '',
        street: location.street || '',
        building: location.building || '',
        floor: location.floor || '',
        apartment: location.apartment || '',
        landmark: location.landmark || '',
        address: location.address || '',
      },
      emergencyContact: {
        name: profile?.emergencyContact?.name || '',
        relation: profile?.emergencyContact?.relation || '',
        phone: profile?.emergencyContact?.phone || '',
      },
      createdAt: asDate(profile?.createdAt),
      updatedAt: asDate(profile?.updatedAt),
    },
    medical: adaptMedical(medical),
    completion: {
      percent: Number.isFinite(completion?.percent) ? completion.percent : 0,
      items: list(completion?.items),
      missing: list(completion?.missing),
      requiredMissing: list(completion?.requiredMissing),
    },
    // the booking gate (unchanged meaning)
    completeness: { percentage: completeness || 0, missingFields: missingFields || [] },
    identityStatus: identityStatus || profile?.identityStatus || 'none',
    bookingEligible: bookingEligible || false,
  };
}

/** Same structure as GET */
export function adaptUpdateProfileResponse(response) {
  return adaptProfileResponse(response);
}

const reasonList = (value) => list(value).filter((reason) => reason && typeof reason.code === 'string');

/** GET /api/patient/recommendations */
export function adaptRecommendations(response) {
  if (!response?.success || !response?.data) throw new Error('Invalid recommendations response structure');
  const { context, services, providers } = response.data;
  return {
    context: {
      governorate: context?.governorate || null,
      careNeeds: list(context?.careNeeds),
      hasLocation: context?.hasLocation === true,
    },
    services: list(services).map((service) => ({
      ...service,
      providersCount: Number(service.providersCount) || 0,
      match: { score: Number(service.match?.score) || 0, reasons: reasonList(service.match?.reasons) },
    })),
    providers: list(providers).map(adaptRankedProvider),
  };
}

export function adaptRankedProvider(provider) {
  return {
    ...provider,
    services: list(provider.services),
    coverage: list(provider.coverage),
    areas: list(provider.areas),
    match: {
      score: Number(provider.match?.score) || 0,
      labels: list(provider.match?.labels),
      reasons: reasonList(provider.match?.reasons),
      distanceKm: Number.isFinite(provider.match?.distanceKm) ? provider.match.distanceKm : null,
    },
  };
}

/** GET /api/patient/services/:id/providers */
export function adaptRankedProviders(response) {
  if (!response?.success || !response?.data) throw new Error('Invalid providers response structure');
  return {
    providers: list(response.data.providers).map(adaptRankedProvider),
    sort: response.data.sort || 'best_match',
    total: Number(response.total) || 0,
    page: Number(response.page) || 1,
    limit: Number(response.limit) || 10,
  };
}

/** GET /api/patient/reviews */
export function adaptMyReviews(response) {
  if (!response?.success || !response?.data) throw new Error('Invalid reviews response structure');
  return {
    reviews: list(response.data.reviews).map((review) => ({ ...review, createdAt: asDate(review.createdAt), scheduledAt: asDate(review.scheduledAt) })),
    total: Number(response.data.total) || 0,
    page: Number(response.data.page) || 1,
    limit: Number(response.data.limit) || 10,
  };
}

/**
 * Adapt GET /api/patient/verification response
 */
export function adaptVerificationsResponse(response) {
  if (!response?.success || !response?.data) {
    throw new Error('Invalid verification response structure');
  }

  const { currentStatus, submissions, pagination, draft } = response.data;

  return {
    currentStatus: currentStatus || 'none',
    aiAvailable: response.data.aiAvailable === true,
    captureRequired: response.data.captureRequired === true,
    backRequired: response.data.backRequired === true,
    draft: { idDocument: draft?.idDocument || null, selfie: draft?.selfie || null, ...(response.data.backRequired === true ? { idBackDocument: draft?.idBackDocument || null } : {}) },
    submissions: (submissions || []).map((submission) => ({
      id: submission._id,
      status: submission.status,
      rejectionReason: submission.rejectionReason || null,
      submittedAt: submission.submittedAt ? new Date(submission.submittedAt) : submission.createdAt ? new Date(submission.createdAt) : null,
      // the admin's decision time (Admin API: reviewedAt; older Client rows: decidedAt)
      reviewedAt: submission.reviewedAt || submission.decidedAt ? new Date(submission.reviewedAt || submission.decidedAt) : null,
      decidedAt: submission.decidedAt ? new Date(submission.decidedAt) : null,
      decidedByAdminId: submission.decidedByAdminId || null,
    })),
    pagination: {
      total: pagination?.total || 0,
      page: pagination?.page || 1,
      limit: pagination?.limit || 10,
      pages: pagination?.pages || 0,
    },
  };
}

/**
 * Adapt POST /api/patient/verification response
 */
export function adaptSubmitVerificationResponse(response) {
  if (!response?.success || !response?.data) {
    throw new Error('Invalid verification submission response');
  }

  const submission = response.data;

  return {
    id: submission._id,
    status: submission.status,
    rejectionReason: submission.rejectionReason || null,
    submittedAt: submission.submittedAt ? new Date(submission.submittedAt) : null,
    decidedAt: submission.decidedAt ? new Date(submission.decidedAt) : null,
    decidedByAdminId: submission.decidedByAdminId || null,
  };
}
