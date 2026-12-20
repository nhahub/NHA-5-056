
import { useAdminLocale as useAdminTextLocale } from '@/features/services/i18n'
/**
 * src/features/finance/pages/FinanceDashboard.tsx
 * ------------------------------------------------------------------
 * Main Finance Dashboard page (overview, links, lowest-balance preview, charts).
 */

import {SimulationJournal} from '../components/SimulationJournal'
import * as React from 'react'
import { Link } from 'react-router'
import {
  ArrowRight,
  BookOpen,
  CreditCard,
  Percent,
  BarChart3,
  Scale,
  Users,
  AlertTriangle,
} from 'lucide-react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { PageHeader } from '@/components/layout/PageHeader'
import { useAccess } from '@/hooks/useAccess'
import { useGetDashboardQuery } from '@/features/dashboard/api/endpoints'
import { isUnavailable } from '@/features/dashboard/types'
import { addDaysYmd, formatPiastres, getCairoDateYmd } from '@/lib/format'
import { ROUTES } from '@/routes/paths'
import { FinanceSummaryCards } from '../components/FinanceSummaryCards'
import { ReportCharts } from '../components/ReportCharts'
import { useCommissionRate, useProvidersBalance, useTopups } from '../hooks/useFinance'

interface QuickNavItem {
  title: string
  description: string
  href: string
  icon: React.ElementType
  visible: boolean
}

export function FinanceDashboard() {
  const { text: adminText } = useAdminTextLocale()

  const { role, hasPermission } = useAccess()
  const canViewBalance = hasPermission('balance')
  const canViewCommission = hasPermission('commission')
  const canViewReports = hasPermission('reports')
  const canViewReconciliation = (role === 'owner' || role === 'super-admin') && canViewBalance

  const [chartRange] = React.useState(() => {
    const to = getCairoDateYmd()
    return {
      from: addDaysYmd(to, -29),
      to,
    }
  })

  const { data: dashboardData } = useGetDashboardQuery()
  const { providers, total: providersTotal, isLoading: providersLoading } = useProvidersBalance({
    limit: 50,
    state: 'all',
  })
  const { commission } = useCommissionRate()
  const { topups: pendingTopups, total: pendingTopupsTotal } = useTopups({
    status: 'pending',
    limit: 50,
  })

  const dashboardBalance = dashboardData?.data?.sections?.balance
  const hasDashboardBalance =
    dashboardBalance !== undefined && !isUnavailable(dashboardBalance)

  const totalBalanceLoaded = providers.reduce((sum, p) => sum + p.balance, 0)
  const providersZeroOrNegative = hasDashboardBalance
    ? dashboardBalance.providersZeroOrNegative
    : providers.filter((p) => p.balance <= 0).length
  const pendingTopupsCount = hasDashboardBalance
    ? dashboardBalance.pendingTopups
    : pendingTopupsTotal
  const pendingTopupsAmount = hasDashboardBalance
    ? dashboardBalance.pendingTopupsAmount
    : pendingTopups.reduce((sum, t) => sum + t.amount, 0)

  const commissionPercent = commission?.percent ?? 0

  if (!canViewBalance && !canViewCommission && !canViewReports) {
    return (
      <div className="py-12 text-center">
        <AlertTriangle className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
        <h2 className="text-xl font-semibold mb-2">{adminText("Access Restricted")}</h2>
        <p className="text-muted-foreground">{adminText("You don't have permission to view financial data.")}</p>
      </div>
    )
  }

  const navCards: QuickNavItem[] = [
    {
      title: 'Provider Balances',
      description: 'Inspect balances, history, adjustments, and direct top-ups',
      href: ROUTES.finance.balances,
      icon: Users,
      visible: canViewBalance,
    },
    {
      title: 'Financial Ledger',
      description: 'Immutable audit trail of welcome credits, commissions, top-ups, adjustments',
      href: ROUTES.finance.ledger,
      icon: BookOpen,
      visible: canViewBalance,
    },
    {
      title: 'Bank Top-ups',
      description: 'Review pending bank transfers and record direct top-ups',
      href: ROUTES.finance.topups,
      icon: CreditCard,
      visible: canViewBalance,
    },
    {
      title: 'Commission Rate',
      description: `Current platform fee: ${commissionPercent}%`,
      href: ROUTES.finance.commission,
      icon: Percent,
      visible: canViewCommission,
    },
    {
      title: 'Reconciliation',
      description: 'Verify stored balances against immutable ledger totals',
      href: ROUTES.finance.reconciliation,
      icon: Scale,
      visible: canViewReconciliation,
    },
    {
      title: 'Financial Reports',
      description: 'Revenue, bookings trends, top services, and top providers',
      href: ROUTES.finance.reports,
      icon: BarChart3,
      visible: canViewReports,
    },
  ].filter((item) => item.visible)

  const lowestProviders = providers.slice(0, 6)

  return (
    <div className="space-y-6">
      {canViewBalance && <SimulationJournal />}
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <PageHeader
          title={adminText("Finance Overview")}
          description={adminText("Platform balances, bank transfers, commission settings, and revenue analytics")}
        />
        <div className="flex flex-wrap items-center gap-2">
          {canViewBalance && (
            <Button variant="outline" size="sm" asChild>
              <Link to={ROUTES.finance.topups}>{adminText("Bank Top-ups")}{pendingTopupsCount > 0 && (
                  <Badge variant="warning" className="ms-2">
                    {pendingTopupsCount} {adminText("pending")}
                  </Badge>
                )}
              </Link>
            </Button>
          )}
          {canViewReports && (
            <Button size="sm" asChild>
              <Link to={ROUTES.finance.reports}>{adminText("Full Reports")}</Link>
            </Button>
          )}
        </div>
      </div>

      {/* Summary Cards */}
      <FinanceSummaryCards
        providersCount={providersTotal}
        totalBalance={totalBalanceLoaded}
        pendingTopupsCount={pendingTopupsCount}
        pendingTopupsAmount={pendingTopupsAmount}
        providersZeroOrNegative={providersZeroOrNegative}
        commissionPercent={commissionPercent}
      />

      {/* Quick Navigation Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {navCards.map((item) => {
          const Icon = item.icon
          return (
            <Card key={item.href} className="hover:border-primary/40 transition-colors">
              <CardHeader className="pb-3">
                <CardTitle className="text-base flex items-center gap-2">
                  <Icon className="h-4 w-4 text-primary" />
                  {item.title}
                </CardTitle>
                <CardDescription className="text-xs">{item.description}</CardDescription>
              </CardHeader>
              <CardContent>
                <Button variant="ghost" size="sm" className="px-0 h-auto font-medium" asChild>
                  <Link to={item.href}>{adminText("Open") + " "}<ArrowRight className="ms-1 h-3.5 w-3.5" />
                  </Link>
                </Button>
              </CardContent>
            </Card>
          )
        })}
      </div>

      {/* Lowest-Balance Providers Preview */}
      {canViewBalance && (
        <Card>
          <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-4">
            <div className="min-w-0">
              <CardTitle>{adminText("Lowest-Balance Providers")}</CardTitle>
              <CardDescription>{adminText("Providers sorted by lowest balance (showing up to 6 of") + " "}{providersTotal})
              </CardDescription>
            </div>
            <Button variant="outline" size="sm" asChild>
              <Link to={ROUTES.finance.balances}>{adminText("View All") + " "}<ArrowRight className="ms-1 h-3.5 w-3.5" />
              </Link>
            </Button>
          </CardHeader>
          <CardContent>
            {providersLoading ? (
              <div className="text-sm text-muted-foreground py-4">{adminText("Loading provider balances...")}</div>
            ) : lowestProviders.length === 0 ? (
              <div className="text-sm text-muted-foreground py-4">{adminText("No providers found.")}</div>
            ) : (
              <div className="divide-y">
                {lowestProviders.map((item) => (
                  <div
                    key={item.provider.id}
                    className="py-2.5 flex items-center justify-between gap-4 text-sm"
                  >
                    <div className="min-w-0">
                      <div className="font-medium truncate">
                        {item.provider.fullName ?? adminText("Unnamed Provider")}
                      </div>
                      <div className="text-xs text-muted-foreground">
                        {item.provider.profession?.nameAr ?? '—'}
                      </div>
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      <span
                        className={
                          item.balance <= 0
                            ? 'font-mono font-semibold tabular-nums text-red-600 dark:text-red-400'
                            : 'font-mono font-semibold tabular-nums text-green-600 dark:text-green-400'
                        }
                      >
                        {formatPiastres(item.balance)}
                      </span>
                      <Badge variant={item.provider.isApproved ? 'success' : 'secondary'}>
                        {item.provider.isApproved ? adminText("Approved") : adminText("Unapproved")}
                      </Badge>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Charts */}
      {canViewReports && (
        <ReportCharts defaultFrom={chartRange.from} defaultTo={chartRange.to} />
      )}
    </div>
  )
}
