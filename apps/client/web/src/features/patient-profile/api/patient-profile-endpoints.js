/**
 * Patient Profile & Identity Verification API Endpoints
 * THE ONLY FILE THAT KNOWS THE CLIENT API ROUTES FOR PATIENT PROFILE AND VERIFICATION.
 * Paths are relative to CLIENT_API_URL (the browser calls them through the same-origin /api rewrite).
 */

export const PATIENT_PROFILE_ENDPOINTS = {
  // GET /api/patient/profile → { success: true, data: { profile, completeness, missingFields, identityStatus, bookingEligible } }
  getProfile: { method: 'GET', path: '/patient/profile' },
  
  // PATCH /api/patient/profile → { success: true, data: { profile, completeness, missingFields, identityStatus, bookingEligible } }
  updateProfile: { method: 'PATCH', path: '/patient/profile' },
  
  // GET /api/patient/verification → { success: true, data: { currentStatus, submissions, pagination } }
  getVerifications: { method: 'GET', path: '/patient/verification' },
  
  // POST /api/patient/verification → { success: true, data: submission }
  submitVerification: { method: 'POST', path: '/patient/verification' },
};
