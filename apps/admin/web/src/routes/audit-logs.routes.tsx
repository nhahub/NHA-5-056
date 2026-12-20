/**
 * src/routes/audit-logs.routes.tsx
 * ------------------------------------------------------------------
 * Route definitions for the Audit Logs & Security audit feature.
 * Restricted exclusively to the Owner role.
 */

import { lazy } from 'react'
import { Route } from 'react-router'
import { RequireRole } from '@/components/auth/guards'
import type { StaffRole } from '@/types/auth'
import { ROUTES } from './paths'

const AuditLogsPage = lazy(() =>
  import('@/features/audit-logs/components/AuditLogsPage').then((m) => ({ default: m.AuditLogsPage })),
)

const OWNER_ONLY: StaffRole[] = ['owner']

export const auditLogsRoutes = (
  <Route
    path={ROUTES.auditLogs}
    element={
      <RequireRole roles={OWNER_ONLY}>
        <AuditLogsPage />
      </RequireRole>
    }
  />
)
