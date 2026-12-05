/**
 * src/features/patients/index.ts
 * ------------------------------------------------------------------
 * Barrel export for patients feature.
 */

export * from './types';
export * from './api/endpoints';
export * from './hooks/usePatients';
export { PatientsTable } from './components/PatientsTable';
export { PatientDetail } from './components/PatientDetail';
export { PatientVerificationsTable } from './components/PatientVerificationsTable';
export { PatientVerificationDetail } from './components/PatientVerificationDetail';
export { PatientsPage } from './pages/PatientsPage';