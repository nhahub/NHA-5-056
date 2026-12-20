/**
 * React Query key factory for Patient Profile & Identity Verification
 * Ensures consistent cache invalidation and query deduplication
 */

export const patientProfileQueryKeys = {
  // Root key for all patient profile queries
  all: ['patientProfile'],
  
  // GET /api/patient/profile
  profile: () => [...patientProfileQueryKeys.all, 'profile'],
  
  // GET /api/patient/verification with pagination
  verifications: () => [...patientProfileQueryKeys.all, 'verifications'],
  verificationsList: (page, limit) => [
    ...patientProfileQueryKeys.verifications(),
    'list',
    page,
    limit,
  ],

  // GET /api/patient/recommendations (follows the profile: refreshed whenever the profile changes)
  recommendations: () => [...patientProfileQueryKeys.all, 'recommendations'],

  // GET /api/patient/services/:id/providers with filters
  serviceProviders: (id, filters) => [...patientProfileQueryKeys.all, 'serviceProviders', id, filters],

  // GET /api/patient/providers (the directory ranked for this patient)
  directory: (filters) => [...patientProfileQueryKeys.all, 'directory', filters],

  // GET /api/patient/reviews
  reviews: (page) => [...patientProfileQueryKeys.all, 'reviews', page],
};
