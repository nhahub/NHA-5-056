/**
 * THE ONLY FILE THAT KNOWS THE CLIENT API ROUTES FOR THE PROVIDER AREA.
 * Paths are relative to CLIENT_API_URL (e.g. http://localhost:5000/api). The browser reaches them through
 * the same-origin /api/v1 rewrite, so session cookies travel with every call.
 *
 * Status of each route against the Client API docs:
 *   EXISTS  — documented in BACKEND_DOCUMENTATION.md
 *   VERIFY  — the feature exists (service.routes.js / serviceRequest.routes.js) but the exact path isn't documented
 *   GAP     — missing; see BACKEND_CONTRACT.md for the exact spec
 */
const profileBody = (values) => {
  if (!values?.education) return values;
  return {
    ...values,
    education: values.education.map(({ year, graduationYear, ...rest }) => {
      const grad = graduationYear ?? year;
      return {
        ...rest,
        ...(grad !== undefined && grad !== '' ? { graduationYear: Number(grad) } : {}),
      };
    }),
  };
};

/** Status values the UI tracks for each action on a booking; provider-api routes respond / cancel / status. */
export const REQUEST_ACTIONS = Object.freeze({
  accept: 'accepted',
  decline: 'rejected',
  travel: 'provider_on_the_way',
  arrive: 'arrived',
  start: 'in_progress',
  complete: 'completed',
  cancel: 'cancelled',
});

export const PROVIDER_ENDPOINTS = {
  // Profiles — EXISTS
  myProfile: { method: 'GET', path: () => '/profiles/me' },
  professions: { method: 'GET', path: () => '/profiles/professions' },
  saveProfile: { method: 'POST', path: () => '/profiles/provider', body: profileBody },
  updateProfile: { method: 'PUT', path: () => '/profiles/me', body: profileBody },
  // GAP (G2): public photo upload (multipart field "photo"); sets ProviderProfile.photoUrl
  uploadPhoto: { method: 'POST', path: () => '/profiles/me/photo', field: 'photo' },
  // Dedicated v3 provider workspace endpoint persists the availability switch.
  setAvailable: { method: 'PATCH', path: () => '/provider/availability', body: ({ isAvailable }) => ({ isAvailable }) },

  // Documents — EXISTS
  requirements: { method: 'GET', path: () => '/documents/requirements' },
  uploadDocument: { method: 'POST', path: () => '/documents/upload', field: 'file' },
  deleteDocument: { method: 'DELETE', path: (id) => `/documents/${id}` },
  documentFile: { method: 'GET', path: (id) => `/documents/${id}/download` },

  verification: { method: 'GET', path: () => '/provider/verification' },
  confirmInterview: { method: 'POST', path: (id) => `/provider/interviews/${id}/confirm` },
  rescheduleInterview: { method: 'POST', path: (id) => `/provider/interviews/${id}/reschedule-request`, body: (values) => values },
  // The patient's care information for an active booking (only what the patient chose to share)
  careInfo: { method: 'GET', path: (id) => `/provider/visits/${id}/care-info` },
  // Provider application — EXISTS
  applicationStatus: { method: 'GET', path: () => '/provider-applications/status' },
  // Interviews / practical exams scheduled by the Admin (read-only) — GET /api/provider-applications/assessments
  assessments: { method: 'GET', path: () => '/provider-applications/assessments' },
  submitApplication: {
    method: 'POST',
    path: () => '/provider-applications/submit',
    body: ({ licenseNumber, licenseExpiry }) => ({ licenseNumber, licenseExpiry }),
  },

  // Active Admin-managed V3 catalog and service applications.
  myServices: { method: 'GET', path: () => '/provider/services/approved' },
  serviceCategories: { method: 'GET', path: () => '/catalog/categories' },
  availableServices: { method: 'GET', path: () => '/provider/services/available' },
  availableService: { method: 'GET', path: id => `/provider/services/available/${encodeURIComponent(id)}` },
  serviceApplications: { method: 'GET', path: () => '/provider/service-applications' },
  serviceApplication: { method: 'GET', path: id => `/provider/service-applications/${encodeURIComponent(id)}` },
  uploadServiceDocument: { path: (id,key) => `/provider/services/${encodeURIComponent(id)}/documents/${encodeURIComponent(key)}/upload` },
  replaceApplicationDocument: { path: (id,key) => `/provider/service-applications/${encodeURIComponent(id)}/documents/${encodeURIComponent(key)}/replace` },
  serviceInfo: { path: id => `/provider/service-applications/${encodeURIComponent(id)}/info-response` },
  practicalAssessments: { path: () => '/provider/practical-exams' },
  confirmPractical: { path: id => `/provider/practical-exams/${encodeURIComponent(id)}/confirm` },
  reschedulePractical: { path: id => `/provider/practical-exams/${encodeURIComponent(id)}/reschedule-request` },

  // Service requests (bookings) — aligned with src/routes/serviceRequest.routes.js
  myRequests: { method: 'GET', path: () => '/provider/bookings?limit=50' },
  requestDetails: { method: 'GET', path: (id) => `/provider/bookings/${encodeURIComponent(id)}` },
  respondRequest: {
    method: 'PATCH',
    path: (id, action) => `/provider/bookings/${encodeURIComponent(id)}/${action}`,
    body: ({ action, reason }) => ({ action, ...(reason ? { reason } : {}) }),
  },
  cancelRequest: {
    method: 'PATCH',
    path: (id) => `/provider/bookings/${encodeURIComponent(id)}/cancel`,
    body: ({ reason }) => ({ ...(reason ? { reason } : {}) }),
  },
  updateRequestStatus: {
    method: 'PATCH',
    path: (id, status) => {
      const action = { provider_on_the_way: 'on-the-way', arrived: 'arrive', in_progress: 'start', completed: 'complete' }[status];
      if (!action) throw new Error('Unsupported visit status');
      return `/provider/bookings/${encodeURIComponent(id)}/${action}`;
    },
    body: ({ status, reason, notes }) => ({ status, ...(notes || reason ? { notes: notes ?? reason } : {}) }),
  },
  verifyVisitStart: {
    method: 'POST',
    path: (id) => `/provider/bookings/${encodeURIComponent(id)}/visit-verification/start`,
    body: (credential) => credential,
  },

  // Public provider profile — mounted at GET /api/providers/:id in src/routes/publicProvider.routes.js
  publicProvider: { method: 'GET', path: (id) => `/providers/${id}` },
  // GAP (G1): ids + names + updatedAt of approved providers, for the sitemap
  publicProviders: { method: 'GET', path: () => '/providers/public' },
};
