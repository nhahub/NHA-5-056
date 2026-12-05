/**
 * src/routes/staff.routes.tsx
 * ------------------------------------------------------------------
 * Route definitions for the Staff & Team administration feature.
 * Restricted to Owner and Super-Admin roles.
 */

import { lazy } from 'react'
import { Route } from 'react-router'
import { RequireRole } from '@/components/auth/guards'
import type { StaffRole } from '@/types/auth'
import { ROUTES } from './paths'

const StaffPage = lazy(() =>
  import('@/features/staff/pages/StaffPage').then((m) => ({ default: m.StaffPage })),
)

const OWNER_SUPER_ADMIN_ROLES: StaffRole[] = ['owner', 'super-admin']

export const staffRoutes = (
  <Route
    path={ROUTES.staff}
    element={
      <RequireRole roles={OWNER_SUPER_ADMIN_ROLES}>
        <StaffPage />
      </RequireRole>
    }
  />
)
