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
};
