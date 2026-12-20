/**
 * src/pages/Dashboard.tsx
 * ------------------------------------------------------------------
 * Authenticated landing page - renders the dashboard overview.
 * Shows the shared overview widgets plus the role-aware backend sections.
 */

import { DashboardOverview } from '@/features/dashboard/pages/DashboardOverview'

export function Dashboard() {
  return <DashboardOverview />
}
