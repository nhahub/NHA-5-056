/**
 * Patient Profile & Identity Verification API Endpoints
 * THE ONLY FILE THAT KNOWS THE CLIENT API ROUTES FOR THE PATIENT'S PROFILE, VERIFICATION AND RECOMMENDATIONS.
 * Paths are relative to CLIENT_API_URL (the browser calls them through the same-origin /api rewrite).
 */

export const PATIENT_PROFILE_ENDPOINTS = {
  // GET /api/patient/profile → { profile, medical, completion, completeness, missingFields, identityStatus, bookingEligible }
  getProfile: { method: 'GET', path: '/patient/profile' },

  // PATCH /api/patient/profile → same answer as GET (personal details, address, language, emergency contact)
  updateProfile: { method: 'PATCH', path: '/patient/profile' },

  // PUT /api/patient/profile/medical → same answer as GET (the private medical section, sent whole)
  updateMedical: { method: 'PUT', path: '/patient/profile/medical' },

  // POST /api/patient/profile/photo (multipart "photo") and DELETE → same answer as GET
  uploadPhoto: { method: 'POST', path: '/patient/profile/photo', field: 'photo' },
  removePhoto: { method: 'DELETE', path: '/patient/profile/photo' },

  // GET /api/patient/verification → { currentStatus, submissions, pagination }
  getVerifications: { method: 'GET', path: '/patient/verification' },

  // POST /api/patient/verification → { success: true, data: submission }
  submitVerification: { method: 'POST', path: '/patient/verification' },

  // GET /api/patient/recommendations → { context, services, providers }
  recommendations: { method: 'GET', path: '/patient/recommendations' },

  // GET /api/patient/services/:idOrCode/providers?sort=&governorate=&area=&providerTypeId=&minRating=&minExperience=&available=
  serviceProviders: { method: 'GET', path: (id) => `/patient/services/${encodeURIComponent(id)}/providers` },

  // GET /api/patient/providers?q=&sort=&governorate=&area=&providerTypeId=&minRating=&minExperience=&available=
  directory: { method: 'GET', path: '/patient/providers' },

  // GET /api/patient/reviews → { reviews, total, page, limit }
  reviews: { method: 'GET', path: '/patient/reviews' },
};
