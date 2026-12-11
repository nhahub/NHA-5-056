/**
 * Patient Profile & Identity Verification API Client
 * Browser-side calls for profile management and identity verification
 */

import { apiRequest } from '@/lib/api/client';
import { uploadMultipart } from '@/lib/api/upload';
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
  /** GET /api/patient/profile: profile, private medical section, completion and the booking gate */
  async getProfile({ signal } = {}) {
    return adapt.adaptProfileResponse(await call(E.getProfile, { signal }));
  },

  /** PATCH /api/patient/profile: personal details, address, language, emergency contact (only the fields sent) */
  async updateProfile(data, { signal } = {}) {
    return adapt.adaptProfileResponse(await call(E.updateProfile, { body: data, signal }));
  },

  /** PUT /api/patient/profile/medical: the whole medical section */
  async updateMedical(data, { signal } = {}) {
    return adapt.adaptProfileResponse(await call(E.updateMedical, { body: data, signal }));
  },

  /** POST /api/patient/profile/photo (JPEG, PNG or WebP up to 5 MB) */
  async uploadPhoto(file, { onProgress, signal } = {}) {
    return adapt.adaptProfileResponse(await uploadMultipart(E.uploadPhoto.path, { [E.uploadPhoto.field]: file }, { onProgress, signal }));
  },

  /** DELETE /api/patient/profile/photo */
  async removePhoto({ signal } = {}) {
    return adapt.adaptProfileResponse(await call(E.removePhoto, { signal }));
  },

  /** GET /api/patient/verification */
  async getVerifications({ page = 1, limit = 10, signal } = {}) {
    const response = await call(E.getVerifications, { query: { page, limit }, signal });
    return adapt.adaptVerificationsResponse(response);
  },

  /** POST /api/patient/verification with the two uploaded photos */
  async submitVerification(data, { signal } = {}) {
    const response = await call(E.submitVerification, { body: data, signal });
    return adapt.adaptSubmitVerificationResponse(response);
  },

  /** GET /api/patient/recommendations: services and providers that fit, with reasons */
  async recommendations({ signal } = {}) {
    return adapt.adaptRecommendations(await call(E.recommendations, { signal }));
  },

  /** GET /api/patient/services/:id/providers: the service's providers ranked for this patient */
  async serviceProviders(idOrCode, filters = {}, { signal } = {}) {
    const response = await apiRequest(`${E.serviceProviders.path(idOrCode)}${toQuery(filters)}`, { method: 'GET', signal });
    return adapt.adaptRankedProviders(response);
  },

  /** GET /api/patient/providers: every approved provider ranked for this patient */
  async directory(filters = {}, { signal } = {}) {
    return adapt.adaptRankedProviders(await call(E.directory, { query: filters, signal }));
  },

  /** GET /api/patient/reviews: the reviews this patient wrote */
  async reviews({ page = 1, signal } = {}) {
    return adapt.adaptMyReviews(await call(E.reviews, { query: { page, limit: 10 }, signal }));
  },
};
