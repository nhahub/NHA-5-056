/**
 * Patient Profile & Identity Verification API Client
 * Browser-side calls for profile management and identity verification
 */

import { apiRequest } from '@/lib/api/client';
import * as adapt from './adapters';
import { PATIENT_PROFILE_ENDPOINTS as E } from './patient-profile-endpoints';

/** Build query string from an object; empty values are left out. */
function toQuery(query) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query ?? {})) {
    if (value !== undefined && value !== null && value !== '') {
      params.set(key, String(value));
    }
  }
  const text = params.toString();
  return text ? `?${text}` : '';
}

const call = (endpoint, { query, body, signal } = {}) =>
  apiRequest(`${endpoint.path}${toQuery(query)}`, {
    method: endpoint.method,
    body,
    signal,
  });

/** Patient Profile API client - wrapped with adapters and error handling */
export const patientProfileApi = {
  /**
   * GET /api/patient/profile
   * Returns: profile + completeness + missingFields + identityStatus + bookingEligible
   */
  async getProfile({ signal } = {}) {
    const response = await call(E.getProfile, { signal });
    return adapt.adaptProfileResponse(response);
  },

  /**
   * PATCH /api/patient/profile
   * Updates: fullName, dateOfBirth, gender, location, healthInfo (respects profile lock)
   * Returns: updated profile + completeness evaluation
   */
  async updateProfile(data, { signal } = {}) {
    const response = await call(E.updateProfile, { body: data, signal });
    return adapt.adaptUpdateProfileResponse(response);
  },

  /**
   * GET /api/patient/verification
   * Returns: currentStatus + submissions (paginated) + pagination info
   */
  async getVerifications({ page = 1, limit = 10, signal } = {}) {
    const response = await call(E.getVerifications, { query: { page, limit }, signal });
    return adapt.adaptVerificationsResponse(response);
  },

  /**
   * POST /api/patient/verification
   * Submit identity verification with document IDs
   * Requires: profile.fullName and profile.dateOfBirth to be completed
   * Returns: new verification submission
   */
  async submitVerification(data, { signal } = {}) {
    const response = await call(E.submitVerification, { body: data, signal });
    return adapt.adaptSubmitVerificationResponse(response);
  },
};
