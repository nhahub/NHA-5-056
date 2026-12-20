
import { useAdminLocale as useAdminTextLocale } from '@/features/services/i18n'
/**
 * src/features/finance/components/ReportCharts.tsx
 * ------------------------------------------------------------------
 * Financial & Operational Reports charts aligned with backend /reports contracts:
 * - Piastre fields (`commissionPiastres`, `topUpsPiastres`, `adjustmentsNetPiastres`) -> formatPiastres
 * - EGP fields (`completedValueEgp`, `valueEgp`) -> formatEgp
 */

import * as React from 'react'
import {
  AreaChart,
  Area,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts'
import { AlertTriangle, Calendar, TrendingUp, Users, Stethoscope, DollarSign } from 'lucide-react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Alert, AlertDescription } from '@/components/ui/alert'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  addDaysYmd,
  formatEgp,
  formatEnumLabel,
  formatNumber,
  formatPiastres,
  getCairoDateYmd,
} from '@/lib/format'
import { queryErrorMessage } from '@/lib/queryError'
import { cn } from '@/lib/utils'
import {
  useBookingsReport,
  useOverviewReport,
  useRevenueReport,
  useTopProvidersReport,
  useTopServicesReport,
} from '../hooks/useFinance'
import type { ReportGroupBy } from '../types'

interface ReportChartsProps {
  className?: string
  defaultFrom?: string
  defaultTo?: string
  from?: string
  to?: string
  groupBy?: ReportGroupBy
  onRangeChange?: (next: { from: string; to: string; groupBy?: ReportGroupBy }) => void
}

type RevenueMetric = 'commissionPiastres' | 'topUpsPiastres' | 'adjustmentsNetPiastres'

const PIE_COLORS = [
  'var(--chart-1)',
  'var(--chart-3)',
  'var(--chart-5)',
  'var(--chart-2)',
  'var(--chart-4)',
  'var(--muted-foreground)',
  'var(--destructive)',
]

function diffDaysInclusive(fromYmd: string, toYmd: string): number {
  const fromMs = Date.parse(`${fromYmd}T00:00:00Z`)
  const toMs = Date.parse(`${toYmd}T00:00:00Z`)
  if (!Number.isFinite(fromMs) || !Number.isFinite(toMs)) return 0
  return Math.floor((toMs - fromMs) / 86400000) + 1
}

interface CustomTooltipPayloadItem {
  name?: string
  value?: number
  color?: string
}

interface CustomTooltipProps {
  active?: boolean
  label?: string
  payload?: CustomTooltipPayloadItem[]
  formatValue: (val: number) => string
}

function ChartTooltip({ active, label, payload, formatValue }: CustomTooltipProps) {
  if (!active || !payload || payload.length === 0) return null
  return (
    <div className="rounded-lg border bg-popover px-3 py-2 text-xs shadow-md text-popover-foreground">
      {label && <div className="font-semibold mb-1">{label}</div>}
      {payload.map((entry, idx) => (
        <div key={idx} className="flex items-center justify-between gap-4">
          <span className="text-muted-foreground">{entry.name}:</span>
          <span className="font-mono font-medium">
            {formatValue(typeof entry.value === 'number' ? entry.value : 0)}
          </span>
        </div>
      ))}
    </div>
  )
}

export function ReportCharts({
  className,
  defaultFrom,
  defaultTo,
  from: controlledFrom,
  to: controlledTo,
  groupBy: controlledGroupBy,
  onRangeChange,
}: ReportChartsProps) {
  const { text: adminText, locale } = useAdminTextLocale()

  const [internalRange, setInternalRange] = React.useState(() => {
    const today = defaultTo ?? getCairoDateYmd()
    return {
      from: defaultFrom ?? addDaysYmd(today, -29),
      to: today,
      groupBy: 'day' as ReportGroupBy,
    }
  })

  const [revenueMetric, setRevenueMetric] = React.useState<RevenueMetric>('commissionPiastres')

  const fromYmd = controlledFrom ?? internalRange.from
  const toYmd = controlledTo ?? internalRange.to
  const requestedGroupBy = controlledGroupBy ?? internalRange.groupBy

  const daysCount = diffDaysInclusive(fromYmd, toYmd)
  const isInvalidOrder = Boolean(fromYmd && toYmd && fromYmd > toYmd)
  const exceedsMaxDays = daysCount > 366
  const effectiveGroupBy: ReportGroupBy = daysCount > 92 ? 'month' : requestedGroupBy

  // /reports/* takes Cairo calendar dates (YYYY-MM-DD); `to` is inclusive of that whole day,
  // so it is sent as-is (the API turns the range into the matching [start, end) instants itself).
  const apiRange = React.useMemo(() => {
    if (!fromYmd || !toYmd || isInvalidOrder || exceedsMaxDays) {
      const today = getCairoDateYmd()
      return {
        from: addDaysYmd(today, -29),
        to: today,
      }
    }
    return {
      from: fromYmd,
      to: toYmd,
    }
  }, [fromYmd, toYmd, isInvalidOrder, exceedsMaxDays])

  const { report: overview, isLoading: overviewLoading, error: overviewError } = useOverviewReport(
    apiRange.from,
    apiRange.to,
  )
  const { report: bookingsReport, isLoading: bookingsLoading } = useBookingsReport({
    from: apiRange.from,
    to: apiRange.to,
    groupBy: effectiveGroupBy,
  })
  const { report: revenueReport, isLoading: revenueLoading } = useRevenueReport({
    from: apiRange.from,
    to: apiRange.to,
    groupBy: effectiveGroupBy,
  })
  const { report: topServicesReport } = useTopServicesReport({
    from: apiRange.from,
    to: apiRange.to,
    limit: 8,
  })
  const { report: topProvidersReport } = useTopProvidersReport({
    from: apiRange.from,
    to: apiRange.to,
    limit: 8,
  })

  const applyPreset = (days: number) => {
    const today = getCairoDateYmd()
    const nextFrom = addDaysYmd(today, -(days - 1))
    const nextGroupBy: ReportGroupBy = days > 92 ? 'month' : 'day'
    if (onRangeChange) {
      onRangeChange({ from: nextFrom, to: today, groupBy: nextGroupBy })
    } else {
      setInternalRange({ from: nextFrom, to: today, groupBy: nextGroupBy })
    }
  }

  const metricLabel =
    revenueMetric === 'commissionPiastres'
      ? 'Platform Commission'
      : revenueMetric === 'topUpsPiastres'
        ? 'Bank Top-ups'
        : 'Net Adjustments'

  const statusBreakdownData = React.useMemo(() => {
    if (!overview) return []
    return Object.entries(overview.bookings.byStatus)
      .filter(([, count]) => count > 0)
      .map(([status, count]) => ({
        name: formatEnumLabel(status),
        value: count,
      }))
  }, [overview, locale])

  const revenueSeriesData = React.useMemo(() => {
    return (revenueReport?.series ?? []).map((pt) => ({
      period: pt.period,
      valuePiastres: pt[revenueMetric],
    }))
  }, [revenueReport, revenueMetric])

  const bookingsSeriesData = bookingsReport?.series ?? []
  const topServices = topServicesReport?.services ?? []
  const topProviders = topProvidersReport?.providers ?? []

  return (
    <div className={cn('space-y-6', className)}>
      {/* Standalone quick presets when uncontrolled */}
      {!onRangeChange && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Calendar className="h-4 w-4" />
            <span>{adminText("Range:") + " "}{fromYmd}{" " + adminText("to") + " "}{toYmd} ({daysCount}{adminText("d, grouped by") + " "}{effectiveGroupBy})
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {[
              { label: '7D', days: 7 },
              { label: '30D', days: 30 },
              { label: '90D', days: 90 },
              { label: '1Y', days: 365 },
            ].map((preset) => (
              <Button
                key={preset.label}
                variant={daysCount === preset.days ? 'default' : 'outline'}
                size="sm"
                onClick={() => applyPreset(preset.days)}
              >
                {adminText(preset.label)}
              </Button>
            ))}
          </div>
        </div>
      )}

      {(isInvalidOrder || exceedsMaxDays) && (
        <Alert variant="destructive">
          <AlertTriangle className="h-4 w-4" />
          <AlertDescription>
            {isInvalidOrder
              ? adminText("Start date must be on or before end date.")
              : adminText("Report window cannot exceed 366 days.")}
          </AlertDescription>
        </Alert>
      )}

      {daysCount > 92 && !exceedsMaxDays && !isInvalidOrder && requestedGroupBy === 'day' && (
        <Alert>
          <AlertDescription className="text-xs">{adminText("Ranges longer than 92 days automatically group charts by month.")}</AlertDescription>
        </Alert>
      )}

      {overviewError ? (
        <Alert variant="destructive">
          <AlertTriangle className="h-4 w-4" />
          <AlertDescription>
            {queryErrorMessage(overviewError, 'Failed to load financial overview report')}
          </AlertDescription>
        </Alert>
      ) : null}

      {/* Overview KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center gap-1.5">
              <DollarSign className="h-3.5 w-3.5" />{adminText("Platform Commission")}</CardDescription>
            <CardTitle className="text-2xl font-mono tabular-nums">
              {overviewLoading
                ? '...'
                : formatPiastres(overview?.money.commissionPiastres ?? 0)}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">{adminText("Completed Bookings Value:")}{' '}
            <span className="font-mono font-medium tabular-nums text-foreground">
              {formatEgp(overview?.bookings.completedValueEgp ?? 0)}
            </span>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center gap-1.5">
              <TrendingUp className="h-3.5 w-3.5" />{adminText("Recorded Bank Top-ups")}</CardDescription>
            <CardTitle className="text-2xl font-mono tabular-nums">
              {overviewLoading
                ? '...'
                : formatPiastres(overview?.money.topUps.amountPiastres ?? 0)}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground tabular-nums">
            {formatNumber(overview?.money.topUps.count ?? 0)}{" " + adminText("top-up transfer(s) • Net Adj:")}{' '}
            {formatPiastres(overview?.money.adjustmentsNetPiastres ?? 0)}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center gap-1.5">
              <Stethoscope className="h-3.5 w-3.5" />{adminText("Bookings Created")}</CardDescription>
            <CardTitle className="text-2xl font-mono tabular-nums">
              {overviewLoading ? '...' : formatNumber(overview?.bookings.created ?? 0)}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground tabular-nums">
            {formatNumber(overview?.catalog.publishedCards ?? 0)}{" " + adminText("active service cards")}</CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription className="flex items-center gap-1.5">
              <Users className="h-3.5 w-3.5" />{adminText("Growth & Onboarding")}</CardDescription>
            <CardTitle className="text-2xl font-mono tabular-nums">
              {overviewLoading
                ? '...'
                : formatNumber(
                    (overview?.people.newPatients ?? 0) + (overview?.people.newProviders ?? 0),
                  )}
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground tabular-nums">
            {overview?.people.newPatients ?? 0}{" " + adminText("patients •") + " "}{overview?.people.newProviders ?? 0}{' '}{adminText("providers (")}{overview?.people.applicationsApproved ?? 0}{" " + adminText("approved)")}</CardContent>
        </Card>
      </div>

      {/* Revenue & Bookings Time Series */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3">
            <div className="min-w-0">
              <CardTitle>{adminText("Financial Volume Trend")}</CardTitle>
              <CardDescription>
                {adminText(metricLabel)} ({adminText(effectiveGroupBy === 'day' ? 'daily' : 'monthly')})
              </CardDescription>
            </div>
            <Select
              value={revenueMetric}
              onValueChange={(v) => setRevenueMetric(v as RevenueMetric)}
            >
              <SelectTrigger className="w-44 shrink-0">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="commissionPiastres">{adminText("Commission Income")}</SelectItem>
                <SelectItem value="topUpsPiastres">{adminText("Bank Top-ups")}</SelectItem>
                <SelectItem value="adjustmentsNetPiastres">{adminText("Net Adjustments")}</SelectItem>
              </SelectContent>
            </Select>
          </CardHeader>
          <CardContent>
            {revenueLoading ? (
              <div className="h-64 flex items-center justify-center text-sm text-muted-foreground">{adminText("Loading revenue chart...")}</div>
            ) : revenueSeriesData.length === 0 ? (
              <div className="h-64 flex items-center justify-center text-sm text-muted-foreground border rounded-md">{adminText("No financial transactions recorded in this period.")}</div>
            ) : (
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={revenueSeriesData}>
                    <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                    <XAxis
                      dataKey="period"
                      tick={{ fontSize: 11, fill: 'var(--muted-foreground)' }}
                    />
                    <YAxis
                      tick={{ fontSize: 11, fill: 'var(--muted-foreground)' }}
                      tickFormatter={(v: number) => `${(v / 100).toFixed(0)}`}
                    />
                    <Tooltip
                      content={
                        <ChartTooltip formatValue={(val) => formatPiastres(val)} />
                      }
                    />
                    <Area
                      type="monotone"
                      dataKey="valuePiastres"
                      name={adminText(metricLabel)}
                      stroke="var(--chart-1)"
                      fill="var(--chart-1)"
                      fillOpacity={0.18}
                      strokeWidth={2}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>{adminText("Bookings Volume Trend")}</CardTitle>
            <CardDescription>{adminText("Bookings created per") + " "}{effectiveGroupBy}</CardDescription>
          </CardHeader>
          <CardContent>
            {bookingsLoading ? (
              <div className="h-64 flex items-center justify-center text-sm text-muted-foreground">{adminText("Loading bookings chart...")}</div>
            ) : bookingsSeriesData.length === 0 ? (
              <div className="h-64 flex items-center justify-center text-sm text-muted-foreground border rounded-md">{adminText("No bookings created in this period.")}</div>
            ) : (
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={bookingsSeriesData}>
                    <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                    <XAxis
                      dataKey="period"
                      tick={{ fontSize: 11, fill: 'var(--muted-foreground)' }}
                    />
                    <YAxis
                      allowDecimals={false}
                      tick={{ fontSize: 11, fill: 'var(--muted-foreground)' }}
                    />
                    <Tooltip
                      content={
                        <ChartTooltip formatValue={(val) => `${formatNumber(val)} bookings`} />
                      }
                    />
                    <Bar
                      dataKey="total"
                      name={adminText("Bookings")}
                      fill="var(--chart-3)"
                      radius={[4, 4, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Status Distribution + Top Services + Top Providers */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card>
          <CardHeader>
            <CardTitle>{adminText("Booking Status Breakdown")}</CardTitle>
            <CardDescription>{adminText("Distribution across selected range")}</CardDescription>
          </CardHeader>
          <CardContent>
            {statusBreakdownData.length === 0 ? (
              <div className="h-56 flex items-center justify-center text-sm text-muted-foreground border rounded-md">{adminText("No bookings in range.")}</div>
            ) : (
              <div className="space-y-4">
                <div className="h-44">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={statusBreakdownData}
                        dataKey="value"
                        nameKey="name"
                        innerRadius={38}
                        outerRadius={68}
                        paddingAngle={2}
                      >
                        {statusBreakdownData.map((entry, idx) => (
                          <Cell
                            key={entry.name}
                            fill={PIE_COLORS[idx % PIE_COLORS.length]}
                          />
                        ))}
                      </Pie>
                      <Tooltip
                        content={
                          <ChartTooltip formatValue={(val) => `${formatNumber(val)} bookings`} />
                        }
                      />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
                <div className="grid grid-cols-2 gap-1.5 text-xs">
                  {statusBreakdownData.map((entry, idx) => (
                    <div key={entry.name} className="flex items-center justify-between gap-2">
                      <span className="flex items-center gap-1.5 truncate">
                        <span
                          className="h-2.5 w-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: PIE_COLORS[idx % PIE_COLORS.length] }}
                        />
                        <span className="truncate">{entry.name}</span>
                      </span>
                      <span className="font-mono font-semibold tabular-nums">{entry.value}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>{adminText("Top Services")}</CardTitle>
            <CardDescription>{adminText("Completed bookings value (EGP)")}</CardDescription>
          </CardHeader>
          <CardContent>
            {topServices.length === 0 ? (
              <div className="py-8 text-center text-sm text-muted-foreground border rounded-md">{adminText("No completed service bookings in range.")}</div>
            ) : (
              <div className="space-y-3">
                {topServices.map((item, idx) => {
                  const title =
                    item.catalog.nameEn ||
                    item.catalog.nameAr ||
                    item.catalog.code ||
                    item.catalog.id
                  return (
                    <div
                      key={item.catalog.id}
                      className="flex items-center justify-between gap-2 text-sm"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <Badge variant="outline" className="w-6 justify-center shrink-0">
                          {idx + 1}
                        </Badge>
                        <div className="truncate font-medium" title={title}>
                          {title}
                        </div>
                      </div>
                      <div className="text-end shrink-0">
                        <div className="font-mono font-semibold tabular-nums">{formatEgp(item.valueEgp)}</div>
                        <div className="text-xs text-muted-foreground tabular-nums">
                          {item.bookings} {adminText("bookings")}
                        </div>
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>{adminText("Top Providers")}</CardTitle>
            <CardDescription>{adminText("Completed bookings value (EGP)")}</CardDescription>
          </CardHeader>
          <CardContent>
            {topProviders.length === 0 ? (
              <div className="py-8 text-center text-sm text-muted-foreground border rounded-md">{adminText("No completed provider bookings in range.")}</div>
            ) : (
              <div className="space-y-3">
                {topProviders.map((item, idx) => {
                  const name = item.provider.fullName ?? 'Unnamed Provider'
                  return (
                    <div
                      key={item.provider.id}
                      className="flex items-center justify-between gap-2 text-sm"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <Badge variant="outline" className="w-6 justify-center shrink-0">
                          {idx + 1}
                        </Badge>
                        <div className="truncate font-medium" title={name}>
                          {name}
                        </div>
                      </div>
                      <div className="text-end shrink-0">
                        <div className="font-mono font-semibold tabular-nums">{formatEgp(item.valueEgp)}</div>
                        <div className="text-xs text-muted-foreground tabular-nums">
                          {item.bookings} {adminText("bookings")}
                        </div>
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
