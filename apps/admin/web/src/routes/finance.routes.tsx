/**
 * src/routes/finance.routes.tsx
 * ------------------------------------------------------------------
 * Route definitions for the Finance & Accounting feature.
 * Covers financial overview, provider balances, platform ledger, topups,
 * commission rates, reconciliation (owner/super-admin only), and financial reports.
 */

import { lazy } from 'react'
import { Route } from 'react-router'
import { RequireRole } from '@/components/auth/guards'
import type { StaffRole } from '@/types/auth'
import { ROUTES } from './paths'

const FinanceDashboard = lazy(() =>
  import('@/features/finance/pages/FinanceDashboard').then((m) => ({ default: m.FinanceDashboard })),
)
const ProvidersBalancePage = lazy(() =>
  import('@/features/finance/pages/ProvidersBalancePage').then((m) => ({ default: m.ProvidersBalancePage })),
)
const LedgerPage = lazy(() =>
  import('@/features/finance/pages/LedgerPage').then((m) => ({ default: m.LedgerPage })),
)
const TopupsPage = lazy(() =>
  import('@/features/finance/pages/TopupsPage').then((m) => ({ default: m.TopupsPage })),
)
const CommissionPage = lazy(() =>
  import('@/features/finance/pages/CommissionPage').then((m) => ({ default: m.CommissionPage })),
)
const ReconciliationPage = lazy(() =>
  import('@/features/finance/pages/ReconciliationPage').then((m) => ({ default: m.ReconciliationPage })),
)
const ReportsPage = lazy(() =>
  import('@/features/finance/pages/ReportsPage').then((m) => ({ default: m.ReportsPage })),
)

const OWNER_SUPER_ADMIN_ROLES: StaffRole[] = ['owner', 'super-admin']

export const financeRoutes = (
  <>
    <Route path={ROUTES.finance.root} element={<FinanceDashboard />} />
    <Route path={ROUTES.finance.balances} element={<ProvidersBalancePage />} />
    <Route path={ROUTES.finance.ledger} element={<LedgerPage />} />
    <Route path={ROUTES.finance.topups} element={<TopupsPage />} />
    <Route path={ROUTES.finance.commission} element={<CommissionPage />} />
    <Route
      path={ROUTES.finance.reconciliation}
      element={
        <RequireRole roles={OWNER_SUPER_ADMIN_ROLES}>
          <ReconciliationPage />
        </RequireRole>
      }
    />
    <Route path={ROUTES.finance.reports} element={<ReportsPage />} />
  </>
)
