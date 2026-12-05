
import { useAdminLocale as useAdminTextLocale } from '@/features/services/i18n'
/**
 * src/features/finance/components/FinanceSummaryCards.tsx
 * ------------------------------------------------------------------
 * Summary cards for finance dashboard showing key financial metrics.
 */

import * as React from 'react'
import { CreditCard, TrendingUp, ArrowUpDown, AlertTriangle, DollarSign } from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { formatPiastres } from '@/lib/format'
import { cn } from '@/lib/utils'

interface FinanceSummaryCardsProps {
  providersCount: number
  totalBalance: number
  pendingTopupsCount: number
  pendingTopupsAmount: number
  providersZeroOrNegative: number
  commissionPercent: number
}

const SummaryCard = React.memo(function SummaryCard({
  icon: Icon,
  title,
  value,
  subtitle,
  variant = 'default',
  trend,
  loading = false,
}: {
  icon: React.ElementType
  title: string
  value: string | number
  subtitle: string
  variant?: 'default' | 'success' | 'warning' | 'destructive' | 'info'
  trend?: { value: number; label: string }
  loading?: boolean
}) {
  const { text: adminText } = useAdminTextLocale()

  const valueClass = cn(
    'text-2xl font-bold tabular-nums',
    variant === 'success' && 'text-green-600 dark:text-green-400',
    variant === 'destructive' && 'text-red-600 dark:text-red-400',
    variant === 'warning' && 'text-yellow-600 dark:text-yellow-400'
  )

  if (loading) {
    return (
      <Card className="h-full">
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle className="text-sm font-medium"><Icon className="h-4 w-4 text-muted-foreground" /></CardTitle>
        </CardHeader>
        <CardContent>
          <div className="h-8 w-32 animate-pulse bg-muted rounded" />
          <div className="h-4 w-24 animate-pulse bg-muted rounded mt-2" />
        </CardContent>
      </Card>
    )
  }

  return (
    <Card className="h-full">
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
        <CardTitle className="text-sm font-medium flex items-center gap-2">
          <Icon className="h-4 w-4 text-muted-foreground" />
          {title}
        </CardTitle>
        {trend && (
          <Badge variant={trend.value >= 0 ? 'success' : 'destructive'} className="text-xs">
            {trend.value >= 0 ? '↑' : '↓'} {Math.abs(trend.value)} {adminText(trend.label)}
          </Badge>
        )}
      </CardHeader>
      <CardContent>
        <div className={valueClass}>
          {typeof value === 'number' ? value.toLocaleString('en-US') : value}
        </div>
        <p className="text-xs text-muted-foreground">{subtitle}</p>
      </CardContent>
    </Card>
  )
})

export function FinanceSummaryCards({
  providersCount,
  totalBalance,
  pendingTopupsCount,
  pendingTopupsAmount,
  providersZeroOrNegative,
  commissionPercent,
}: FinanceSummaryCardsProps) {
  const { text: adminText } = useAdminTextLocale()

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
      <SummaryCard
        icon={CreditCard}
        title={adminText("Total Balance")}
        value={formatPiastres(totalBalance)}
        subtitle={adminText("{p0} providers", {p0: String(providersCount)})}
        variant={totalBalance >= 0 ? 'success' : 'destructive'}
      />
      <SummaryCard
        icon={ArrowUpDown}
        title={adminText("Pending Top-ups")}
        value={formatPiastres(pendingTopupsAmount)}
        subtitle={adminText("{p0} awaiting review", {p0: String(pendingTopupsCount)})}
        variant={pendingTopupsCount > 0 ? 'warning' : 'default'}
      />
      <SummaryCard
        icon={AlertTriangle}
        title={adminText("Zero/Negative Balance")}
        value={providersZeroOrNegative}
        subtitle={adminText("Providers need attention")}
        variant={providersZeroOrNegative > 0 ? 'destructive' : 'success'}
      />
      <SummaryCard
        icon={TrendingUp}
        title={adminText("Commission Rate")}
        value={`${commissionPercent}%`}
        subtitle={adminText("Platform commission")}
        variant="default"
      />
      <SummaryCard
        icon={DollarSign}
        title={adminText("Total Providers")}
        value={providersCount}
        subtitle={adminText("Active providers")}
        variant="default"
      />
      <SummaryCard
        icon={CreditCard}
        title={adminText("Avg Balance")}
        value={providersCount > 0 ? formatPiastres(Math.round(totalBalance / providersCount)) : '0.00 EGP'}
        subtitle={adminText("Per provider")}
        variant="default"
      />
    </div>
  )
}