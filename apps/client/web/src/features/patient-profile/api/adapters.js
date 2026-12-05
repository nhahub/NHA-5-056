/**
 * Response adapters for Patient Profile & Identity Verification API
 * Transform backend responses to frontend data structures
 */

/**
 * Adapt GET /api/patient/profile response
 */
export function adaptProfileResponse(response) {
  if (!response?.success || !response?.data) {
    throw new Error('Invalid profile response structure');
  }

  const { profile, completeness, missingFields, identityStatus, bookingEligible } = response.data;

  return {
    profile: {
      id: profile._id,
      fullName: profile.fullName || '',
      dateOfBirth: profile.dateOfBirth ? new Date(profile.dateOfBirth) : null,
      gender: profile.gender || null,
      location: {
        governorate: profile.location?.governorate || '',
        city: profile.location?.city || '',
        address: profile.location?.address || '',
      },
      healthInfo: profile.healthInfo || {
        conditions: [],
        allergies: [],
        notes: '',
      },
      createdAt: profile.createdAt ? new Date(profile.createdAt) : null,
      updatedAt: profile.updatedAt ? new Date(profile.updatedAt) : null,
    },
    completeness: {
      percentage: completeness || 0,
      missingFields: missingFields || [],
    },
    identityStatus: identityStatus || 'none',
    bookingEligible: bookingEligible || false,
  };
}

/**
 * Adapt PATCH /api/patient/profile response (same structure as GET)
 */
export function adaptUpdateProfileResponse(response) {
  return adaptProfileResponse(response);
}

/**
 * Adapt GET /api/patient/verification response
 */
export function adaptVerificationsResponse(response) {
  if (!response?.success || !response?.data) {
    throw new Error('Invalid verification response structure');
  }

  const { currentStatus, submissions, pagination } = response.data;

  return {
    currentStatus: currentStatus || 'none',
    submissions: (submissions || []).map((submission) => ({
      id: submission._id,
      status: submission.status,
      rejectionReason: submission.rejectionReason || null,
      submittedAt: submission.submittedAt ? new Date(submission.submittedAt) : null,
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
