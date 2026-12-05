
import { useAdminLocale as useAdminTextLocale } from '@/features/services/i18n'
/**
 * src/features/finance/pages/ReportsPage.tsx
 * ------------------------------------------------------------------
 * Financial & Operational Reports page with date range controls,
 * auto day/month grouping, working Refresh, and comprehensive CSV export.
 */

import * as React from 'react'
import { AlertTriangle, Download, RefreshCw } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { PageHeader } from '@/components/layout/PageHeader'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { useAccess } from '@/hooks/useAccess'
import { downloadCsv, type CsvCell } from '@/lib/csv'
import { addDaysYmd, getCairoDateYmd } from '@/lib/format'
import { toast } from 'sonner'
import { ReportCharts } from '../components/ReportCharts'
import {
  useBookingsReport,
  useOverviewReport,
  useRevenueReport,
  useTopProvidersReport,
  useTopServicesReport,
} from '../hooks/useFinance'
import type { ReportGroupBy } from '../types'

function diffDaysInclusive(fromYmd: string, toYmd: string): number {
  const fromMs = Date.parse(`${fromYmd}T00:00:00Z`)
  const toMs = Date.parse(`${toYmd}T00:00:00Z`)
  if (!Number.isFinite(fromMs) || !Number.isFinite(toMs)) return 0
  return Math.floor((toMs - fromMs) / 86400000) + 1
}

export function ReportsPage() {
  const { text: adminText } = useAdminTextLocale()

  const { hasPermission } = useAccess()
  const canView = hasPermission('reports')

  const [range, setRange] = React.useState<{
    from: string
    to: string
    groupBy: ReportGroupBy
  }>(() => {
    const today = getCairoDateYmd()
    return {
      from: addDaysYmd(today, -29),
      to: today,
      groupBy: 'day',
    }
  })

  const daysCount = diffDaysInclusive(range.from, range.to)
  const effectiveGroupBy: ReportGroupBy = daysCount > 92 ? 'month' : range.groupBy

  // /reports/* takes Cairo calendar dates (YYYY-MM-DD); `to` is inclusive of that whole day,
  // so it is sent as-is (the API turns the range into the matching [start, end) instants itself).
  const apiRange = React.useMemo(() => {
    if (!range.from || !range.to || range.from > range.to || daysCount > 366) {
      const today = getCairoDateYmd()
      return {
        from: addDaysYmd(today, -29),
        to: today,
      }
    }
    return {
      from: range.from,
      to: range.to,
    }
  }, [range.from, range.to, daysCount])

  const overviewQuery = useOverviewReport(apiRange.from, apiRange.to)
  const bookingsQuery = useBookingsReport({
    from: apiRange.from,
    to: apiRange.to,
    groupBy: effectiveGroupBy,
  })
  const revenueQuery = useRevenueReport({
    from: apiRange.from,
    to: apiRange.to,
    groupBy: effectiveGroupBy,
  })
  const topServicesQuery = useTopServicesReport({
    from: apiRange.from,
    to: apiRange.to,
    limit: 8,
  })
  const topProvidersQuery = useTopProvidersReport({
    from: apiRange.from,
    to: apiRange.to,
    limit: 8,
  })

  const handlePreset = (days: number) => {
    const today = getCairoDateYmd()
    setRange({
      from: addDaysYmd(today, -(days - 1)),
      to: today,
      groupBy: days > 92 ? 'month' : 'day',
    })
  }

  const handleRefresh = () => {
    overviewQuery.refetch()
    bookingsQuery.refetch()
    revenueQuery.refetch()
    topServicesQuery.refetch()
    topProvidersQuery.refetch()
    toast.success(adminText("Reports refreshed"))
  }

  const handleExportCsv = () => {
    const overview = overviewQuery.report
    const revSeries = revenueQuery.report?.series ?? []
    const bkSeries = bookingsQuery.report?.series ?? []
    const services = topServicesQuery.report?.services ?? []
    const providers = topProvidersQuery.report?.providers ?? []

    if (!overview && revSeries.length === 0) {
      toast.info(adminText("Report data is still loading"))
      return
    }

    const headers = ['Section', 'Period / Name', 'Metric 1', 'Metric 2', 'Metric 3']
    const rows: CsvCell[][] = []

    if (overview) {
      rows.push([
        'Overview',
        `${range.from} to ${range.to}`,
        `Bookings Created: ${overview.bookings.created}`,
        `Completed Value (EGP): ${overview.bookings.completedValueEgp}`,
        `Commission (EGP): ${(overview.money.commissionPiastres / 100).toFixed(2)}`,
      ])
      rows.push([
        'Overview',
        'Top-ups & Adjustments',
        `Top-ups Count: ${overview.money.topUps.count}`,
        `Top-ups (EGP): ${(overview.money.topUps.amountPiastres / 100).toFixed(2)}`,
        `Net Adjustments (EGP): ${(overview.money.adjustmentsNetPiastres / 100).toFixed(2)}`,
      ])
    }

    for (const pt of revSeries) {
      const bookingsForPeriod = bkSeries.find((b) => b.period === pt.period)?.total ?? 0
      rows.push([
        `Revenue (${effectiveGroupBy})`,
        pt.period,
        `Commission EGP: ${(pt.commissionPiastres / 100).toFixed(2)}`,
        `Top-ups EGP: ${(pt.topUpsPiastres / 100).toFixed(2)}`,
        `Bookings: ${bookingsForPeriod}`,
      ])
    }

    for (const s of services) {
      rows.push([
        'Top Service',
        s.catalog.nameEn || s.catalog.nameAr || s.catalog.code || s.catalog.id,
        `Bookings: ${s.bookings}`,
        `Value EGP: ${s.valueEgp}`,
        '',
      ])
    }

    for (const p of providers) {
      rows.push([
        'Top Provider',
        p.provider.fullName ?? p.provider.id,
        `Bookings: ${p.bookings}`,
        `Value EGP: ${p.valueEgp}`,
        '',
      ])
    }

    downloadCsv(`tabibi-go-report-${range.from}-to-${range.to}.csv`, headers, rows)
    toast.success(adminText("Financial report exported to CSV"))
  }

  if (!canView) {
    return (
      <div className="py-12 text-center">
        <AlertTriangle className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
        <h2 className="text-xl font-semibold mb-2">{adminText("Access Restricted")}</h2>
        <p className="text-muted-foreground">{adminText("You don't have permission to view financial and operational reports.")}</p>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <PageHeader
          title={adminText("Financial & Operational Reports")}
          description={adminText("Platform revenue, commission income, bookings trends, and top performers")}
        />
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" size="sm" onClick={handleRefresh}>
            <RefreshCw className="me-2 h-4 w-4" />{adminText("Refresh")}</Button>
          <Button variant="outline" size="sm" onClick={handleExportCsv}>
            <Download className="me-2 h-4 w-4" />{adminText("Export CSV")}</Button>
        </div>
      </div>

      {/* Controls Bar */}
      <div className="flex flex-wrap items-end justify-between gap-4 rounded-lg border p-4 bg-card">
        <div className="flex flex-wrap items-end gap-3">
          <div className="space-y-1">
            <Label htmlFor="report-from" className="text-xs">{adminText("From Date")}</Label>
            <Input
              id="report-from"
              type="date"
              value={range.from}
              onChange={(e) => setRange((prev) => ({ ...prev, from: e.target.value }))}
              className="w-40"
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor="report-to" className="text-xs">{adminText("To Date")}</Label>
            <Input
              id="report-to"
              type="date"
              value={range.to}
              onChange={(e) => setRange((prev) => ({ ...prev, to: e.target.value }))}
              className="w-40"
            />
          </div>
          <div className="space-y-1 min-w-[140px]">
            <Label htmlFor="report-groupby" className="text-xs">{adminText("Group By")}</Label>
            <Select
              value={effectiveGroupBy}
              onValueChange={(value) =>
                setRange((prev) => ({ ...prev, groupBy: value as ReportGroupBy }))
              }
            >
              <SelectTrigger id="report-groupby">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="day" disabled={daysCount > 92}>{adminText("Daily") + " "}{daysCount > 92 ? adminText("(max 92d)") : ''}
                </SelectItem>
                <SelectItem value="month">{adminText("Monthly")}</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {[
            { label: 'Last 7 days', days: 7 },
            { label: 'Last 30 days', days: 30 },
            { label: 'Last 90 days', days: 90 },
            { label: 'Last 12 months', days: 365 },
          ].map((preset) => (
            <Button
              key={preset.days}
              variant={daysCount === preset.days ? 'default' : 'outline'}
              size="sm"
              onClick={() => handlePreset(preset.days)}
            >
              {adminText(preset.label)}
            </Button>
          ))}
        </div>
      </div>

      {/* Synchronized Charts */}
      <ReportCharts
        from={range.from}
        to={range.to}
        groupBy={effectiveGroupBy}
        onRangeChange={(next) =>
          setRange({
            from: next.from,
            to: next.to,
            groupBy: next.groupBy ?? range.groupBy,
          })
        }
      />
    </div>
  )
}
