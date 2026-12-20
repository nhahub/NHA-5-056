/**
 * src/routes/profile.routes.tsx
 * ------------------------------------------------------------------
 * Authenticated Staff self-profile route, rendered inside DashboardLayout.
 */

import { lazy } from 'react'
import { Route } from 'react-router'
import { ROUTES } from './paths'

const StaffProfilePage = lazy(() =>
  import('@/features/profile/pages/StaffProfilePage').then((m) => ({ default: m.StaffProfilePage })),
)

export const profileRoutes = <Route path={ROUTES.profile} element={<StaffProfilePage />} />
