/**
 * src/routes/patients.routes.tsx
 * ------------------------------------------------------------------
 * Route definitions for the Patients management feature.
 * Covers patient identity verifications, profiles, and records.
 */

import { lazy } from 'react'
import { Route } from 'react-router'
import { ROUTES } from './paths'

const PatientsPage = lazy(() =>
  import('@/features/patients/pages/PatientsPage').then((m) => ({ default: m.PatientsPage })),
)

export const patientsRoutes = (
  <Route path={ROUTES.patients} element={<PatientsPage />} />
)
