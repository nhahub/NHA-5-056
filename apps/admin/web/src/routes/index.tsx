import { CommunityPage } from '@/features/community/CommunityPage'

import { useAdminLocale as useAdminTextLocale } from '@/features/services/i18n'
/**
 * src/routes/index.tsx
 * ------------------------------------------------------------------
 * Central routing configuration for Tabibi Go Admin.
 *
 * Combines and registers all feature route definitions:
 *  - authRoutes (login, MFA)
 *  - dashboardRoutes (control center overview)
 *  - financeRoutes (balances, ledger, topups, commission, reconciliation, reports)
 *  - providersRoutes (provider applications & verifications)
 *  - patientsRoutes (patient verifications & profiles)
 *  - servicesRoutes (service catalog & cards)
 *  - bookingsRoutes (home visits & orders)
 *  - staffRoutes (team administration — owner/super-admin)
 *  - auditLogsRoutes (system audit log — owner only)
 *
 * Structure:
 *  - Public routes: /login
 *  - Home area: / behind AuthGate + HomeLayout + RequireRole (navbar over the hero)
 *  - Dashboard area: everything else behind AuthGate + DashboardLayout + RequireRole
 *  - Fallback: catch-all redirect to /
 */

import { Suspense } from 'react'
import { Navigate, Route, Routes } from 'react-router'

import { AuthGate } from '@/components/auth/AuthGate'
import { AdminNotificationsPage } from '@/features/dashboard/components/AdminNotificationsPage'
import { FeedbackPage } from '@/features/feedback/FeedbackPage'
import { RequirePermission, RequireRole } from '@/components/auth/guards'
import { DashboardLayout } from '@/components/layout/DashboardLayout'
import { HomeLayout } from '@/components/layout/HomeLayout'
import type { StaffRole } from '@/types/auth'
import { ROUTES } from './paths'

import { authRoutes } from './auth.routes'
import { dashboardRoutes, homeRoutes } from './dashboard.routes'
import { financeRoutes } from './finance.routes'
import { providersRoutes } from './providers.routes'
import { patientsRoutes } from './patients.routes'
import { servicesRoutes } from './services.routes'
import { bookingsRoutes } from './bookings.routes'
import { staffRoutes } from './staff.routes'
import { auditLogsRoutes } from './audit-logs.routes'
import { profileRoutes } from './profile.routes'

// Re-export paths and feature routes for consumers
export { ROUTES } from './paths'
export { authRoutes } from './auth.routes'
export { dashboardRoutes, homeRoutes } from './dashboard.routes'
export { financeRoutes } from './finance.routes'
export { providersRoutes } from './providers.routes'
export { patientsRoutes } from './patients.routes'
export { servicesRoutes } from './services.routes'
export { bookingsRoutes } from './bookings.routes'
export { staffRoutes } from './staff.routes'
export { auditLogsRoutes } from './audit-logs.routes'
export { profileRoutes } from './profile.routes'

const ADMIN_ROLES: StaffRole[] = ['owner', 'super-admin', 'admin']

/** Lightweight Suspense fallback shown while a route chunk is being fetched. */
export function RouteFallback() {
  const { text: adminText } = useAdminTextLocale()

  return (
    <div className="flex min-h-[50vh] items-center justify-center" role="status" aria-live="polite">
      <div className="flex flex-col items-center gap-3 text-muted-foreground">
        <div
          className="h-8 w-8 animate-spin rounded-full border-2 border-current border-t-transparent motion-reduce:animate-none"
          aria-hidden="true"
        />
        <span className="text-sm">{adminText("Loading…")}</span>
      </div>
    </div>
  )
}

/**
 * Main application router combining all feature-based routes.
 */
export function AppRoutes() {
  return (
    <Suspense fallback={<RouteFallback />}>
      <Routes>
        {/* Public authentication routes */}
        {authRoutes}

        {/* Home shell — navbar floating over the dark hero */}
        <Route
          element={
            <AuthGate>
              <RequireRole roles={ADMIN_ROLES}>
                <HomeLayout />
              </RequireRole>
            </AuthGate>
          }
        >
          {homeRoutes}
        </Route>

        {/* Dashboard shell — sidebar + top bar */}
        <Route
          element={
            <AuthGate>
              <RequireRole roles={ADMIN_ROLES}>
                <DashboardLayout />
              </RequireRole>
            </AuthGate>
          }
        >
          {dashboardRoutes}
          <Route path={ROUTES.notifications} element={<AdminNotificationsPage/>}/>
          {financeRoutes}
          {providersRoutes}
          {patientsRoutes}
          {servicesRoutes}
          {bookingsRoutes}
          <Route path={ROUTES.complaints} element={<RequirePermission permission="feedback"><FeedbackPage key="reports" mode="reports"/></RequirePermission>}/>
          <Route path={`${ROUTES.complaints}/:id`} element={<RequirePermission permission="feedback"><FeedbackPage key="reports-detail" mode="reports"/></RequirePermission>}/>
          <Route path={ROUTES.reviews} element={<RequirePermission permission="feedback"><FeedbackPage key="reviews" mode="reviews"/></RequirePermission>}/>
          <Route path={`${ROUTES.reviews}/:id`} element={<RequirePermission permission="feedback"><FeedbackPage key="reviews-detail" mode="reviews"/></RequirePermission>}/>
          {import.meta.env.VITE_COMMUNITY_ENABLED==='true'&&<Route path="/community" element={<RequirePermission permission="community_view"><CommunityPage key="community-list"/></RequirePermission>}/>}
          {import.meta.env.VITE_COMMUNITY_ENABLED==='true'&&<Route path="/community/posts/:id" element={<RequirePermission permission="community_view"><CommunityPage key="community-detail"/></RequirePermission>}/>}
          {staffRoutes}
          {auditLogsRoutes}
          {profileRoutes}
        </Route>

        {/* Catch-all fallback */}
        <Route path="*" element={<Navigate to={ROUTES.root} replace />} />
      </Routes>
    </Suspense>
  )
}

export default AppRoutes
