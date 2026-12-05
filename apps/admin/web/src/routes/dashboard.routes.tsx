/**
 * src/routes/dashboard.routes.tsx
 * ------------------------------------------------------------------
 * Route definitions for the console overview:
 *  - `homeRoutes`      → `/`         the Home overview (inside HomeLayout)
 *  - `dashboardRoutes` → `/dashboard` the dashboard overview (inside DashboardLayout)
 */

import { lazy } from 'react'
import { Route } from 'react-router'
import { ROUTES } from './paths'

const Home = lazy(() => import('@/features/dashboard/pages/Home'))

const DashboardOverview = lazy(() =>
  import('@/features/dashboard/pages/DashboardOverview').then((m) => ({
    default: m.DashboardOverview,
  })),
)

/** Home overview, mounted as the index of the Home shell. */
export const homeRoutes = <Route index element={<Home />} />

/** Dashboard overview, mounted at `/dashboard` inside the dashboard shell. */
export const dashboardRoutes = <Route path={ROUTES.dashboard} element={<DashboardOverview />} />
