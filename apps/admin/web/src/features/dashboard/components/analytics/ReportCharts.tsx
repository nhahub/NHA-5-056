/**
 * src/features/dashboard/components/analytics/ReportCharts.tsx
 * ------------------------------------------------------------------
 * The Dashboard charts that follow the selected period. All read the Admin
 * API reports (permission `reports`):
 *
 *   BookingsOutcomeCard  bookings created per period, stacked by how they ended
 *   OutcomeMixCard       the period's bookings by outcome (donut)
 *   RevenueCard          commission (columns) against provider top-ups (line)
 *   TopPerformersCard    the five most-booked services / providers
 */

import { useMemo, useState } from 'react'
import {
  Area,
  AreaChart,
  Bar,
  CartesianGrid,
  Cell,
  ComposedChart,
  Line,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'

import {
  useGetBookingsReportQuery,
  useGetOverviewReportQuery,
  useGetRevenueReportQuery,
  useGetTopProvidersReportQuery,
  useGetTopServicesReportQuery,
} from '@/features/finance/api/endpoints'
import { localizedBilingualName, useAdminLocale } from '@/features/services/i18n'
import { usePrefersReducedMotion } from '@/hooks/useMotion'
import { formatEgp } from '@/lib/format'

import { CANCELLED_STATUSES, DONE_STATUSES, OPEN_STATUSES, ratio, sumOf } from '../../lib/chart'
import {
  formatCompact,
  formatCount,
  formatDayShort,
  formatDayTitle,
  formatMonthShort,
  formatMonthTitle,
  formatPoundsFromPiastres,
  formatShare,
} from '../../lib/display'
import type { ReportWindow } from '../../lib/ranges'
import { SegmentedControl } from '../shared/SegmentedControl'
import { AnalyticsCard, ChartLegend, ChartTooltipCard, type CardStatus } from './AnalyticsCard'

const TICK = { fill: 'var(--muted-foreground)', fontSize: 11 }

function statusOf(query: { isLoading: boolean; isError: boolean }, isEmpty: boolean): CardStatus {
  if (query.isLoading) return 'loading'
  if (query.isError) return 'error'
  return isEmpty ? 'empty' : 'ready'
}

function usePeriodLabels(window: ReportWindow) {
  const { locale } = useAdminLocale()
  const monthly = window.groupBy === 'month'
  return useMemo(
    () => ({
      axis: (period: string) => (monthly ? formatMonthShort(period, locale) : formatDayShort(period, locale)),
      title: (period: string) => (monthly ? formatMonthTitle(period, locale) : formatDayTitle(period, locale)),
    }),
    [monthly, locale],
  )
}

// ---------------------------------------------------------------------------
// Bookings by outcome
// ---------------------------------------------------------------------------

export function BookingsOutcomeCard({ window, className }: { window: ReportWindow; className?: string }) {
  const { t, locale, isRtl } = useAdminLocale()
  const reducedMotion = usePrefersReducedMotion()
  const labels = usePeriodLabels(window)
  const query = useGetBookingsReportQuery({ from: window.from, to: window.to, groupBy: window.groupBy })

  const { rows, totals } = useMemo(() => {
    const series = query.data?.series ?? []
    const rows = series.map((point) => ({
      period: point.period,
      axis: labels.axis(point.period),
      title: labels.title(point.period),
      done: sumOf(point.byStatus, DONE_STATUSES),
      open: sumOf(point.byStatus, OPEN_STATUSES),
      cancelled: sumOf(point.byStatus, CANCELLED_STATUSES),
    }))
    const totals = rows.reduce(
      (acc, row) => ({ done: acc.done + row.done, open: acc.open + row.open, cancelled: acc.cancelled + row.cancelled }),
      { done: 0, open: 0, cancelled: 0 },
    )
    return { rows, totals }
  }, [query.data, labels])

  const total = totals.done + totals.open + totals.cancelled
  const doneShare = ratio(totals.done, total)
  const series = [
    { key: 'done', label: t('Completed', 'مكتملة'), color: 'var(--chart-done)', total: totals.done },
    { key: 'open', label: t('In progress', 'قيد التنفيذ'), color: 'var(--chart-open)', total: totals.open },
    { key: 'cancelled', label: t('Cancelled or declined', 'ملغاة أو مرفوضة'), color: 'var(--chart-cancel)', total: totals.cancelled },
  ] as const

  return (
    <AnalyticsCard
      id="bookings-outcome"
      className={className}
      title={t('Bookings by outcome', 'الحجوزات حسب النتيجة')}
      insight={
        doneShare !== null &&
        t(
          `${formatShare(doneShare, locale)} completed out of ${formatCount(total, locale)} bookings`,
          `${formatShare(doneShare, locale)} مكتملة من إجمالي ${formatCount(total, locale)} حجز`,
        )
      }
      status={statusOf(query, total === 0)}
      onRetry={() => void query.refetch()}
      emptyText={t('No bookings were created in this period.', 'لم يُنشأ أي حجز في هذه الفترة.')}
      bodyClassName="h-72"
    >
      <div className="flex h-full flex-col">
        <div className="min-h-0 flex-1">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={rows} margin={{ top: 8, right: 4, bottom: 0, left: 4 }}>
              <defs>
                {series.map((item) => (
                  <linearGradient key={item.key} id={`outcome-${item.key}`} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={item.color} stopOpacity={0.55} />
                    <stop offset="100%" stopColor={item.color} stopOpacity={0.08} />
                  </linearGradient>
                ))}
              </defs>
              <CartesianGrid vertical={false} stroke="var(--border)" strokeDasharray="3 5" />
              <XAxis dataKey="axis" reversed={isRtl} tick={TICK} tickLine={false} axisLine={false} minTickGap={28} />
              <YAxis
                orientation={isRtl ? 'right' : 'left'}
                width={34}
                allowDecimals={false}
                tick={TICK}
                tickLine={false}
                axisLine={false}
                tickFormatter={(value: number) => formatCompact(value, locale)}
              />
              <Tooltip
                cursor={{ stroke: 'var(--foreground)', strokeOpacity: 0.2 }}
                content={({ active, payload }) => {
                  const row = active ? (payload?.[0]?.payload as (typeof rows)[number] | undefined) : undefined
                  if (!row) return null
                  return (
                    <ChartTooltipCard
                      title={row.title}
                      rows={series.map((item) => ({ label: item.label, value: formatCount(row[item.key], locale), color: item.color }))}
                    />
                  )
                }}
              />
              {series.map((item) => (
                <Area
                  key={item.key}
                  type="monotone"
                  dataKey={item.key}
                  name={item.label}
                  stackId="outcome"
                  stroke={item.color}
                  strokeWidth={2}
                  fill={`url(#outcome-${item.key})`}
                  isAnimationActive={!reducedMotion}
                />
              ))}
            </AreaChart>
          </ResponsiveContainer>
        </div>
        <ChartLegend
          className="mt-4"
          items={series.map((item) => ({ id: item.key, label: item.label, color: item.color, value: formatCount(item.total, locale) }))}
        />
      </div>
    </AnalyticsCard>
  )
}

// ---------------------------------------------------------------------------
// Outcome mix (donut)
// ---------------------------------------------------------------------------

export function OutcomeMixCard({ window, className }: { window: ReportWindow; className?: string }) {
  const { t, locale } = useAdminLocale()
  const reducedMotion = usePrefersReducedMotion()
  const query = useGetOverviewReportQuery({ from: window.from, to: window.to })

  const byStatus = query.data?.bookings.byStatus
  const slices = [
    { id: 'completed', label: t('Completed', 'مكتملة'), value: byStatus?.completed ?? 0, color: 'var(--chart-done)' },
    { id: 'rated', label: t('Completed and rated', 'مكتملة ومقيّمة'), value: byStatus?.rated ?? 0, color: 'var(--chart-rated)' },
    { id: 'open', label: t('In progress', 'قيد التنفيذ'), value: sumOf(byStatus, OPEN_STATUSES), color: 'var(--chart-open)' },
    { id: 'cancelled', label: t('Cancelled', 'ملغاة'), value: byStatus?.cancelled ?? 0, color: 'var(--chart-cancel)' },
    { id: 'provider_rejected', label: t('Declined by provider', 'رفضها مقدم الخدمة'), value: byStatus?.provider_rejected ?? 0, color: 'var(--chart-rejected)' },
  ]
  const total = slices.reduce((sum, slice) => sum + slice.value, 0)
  const value = query.data ? formatEgp(query.data.bookings.completedValueEgp) : ''

  return (
    <AnalyticsCard
      id="outcome-mix"
      className={className}
      title={t('Outcome mix', 'توزيع النتائج')}
      insight={t(`Completed visits were worth ${value}`, `قيمة الزيارات المكتملة ${value}`)}
      status={statusOf(query, total === 0)}
      onRetry={() => void query.refetch()}
      emptyText={t('No bookings were created in this period.', 'لم يُنشأ أي حجز في هذه الفترة.')}
      bodyClassName="h-72"
    >
      <div className="flex h-full flex-col">
        <div className="relative min-h-0 flex-1">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={slices.filter((slice) => slice.value > 0)}
                dataKey="value"
                nameKey="label"
                innerRadius="64%"
                outerRadius="92%"
                paddingAngle={2}
                cornerRadius={6}
                stroke="none"
                isAnimationActive={!reducedMotion}
              >
                {slices
                  .filter((slice) => slice.value > 0)
                  .map((slice) => (
                    <Cell key={slice.id} fill={slice.color} />
                  ))}
              </Pie>
              <Tooltip
                content={({ active, payload }) => {
                  const slice = active ? (payload?.[0]?.payload as (typeof slices)[number] | undefined) : undefined
                  if (!slice) return null
                  return (
                    <ChartTooltipCard
                      title={slice.label}
                      rows={[
                        { label: t('Bookings', 'الحجوزات'), value: formatCount(slice.value, locale), color: slice.color },
                        { label: t('Share', 'النسبة'), value: formatShare(slice.value / total, locale) },
                      ]}
                    />
                  )
                }}
              />
            </PieChart>
          </ResponsiveContainer>
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
            <span className="text-2xl font-semibold tracking-tight tabular-nums">{formatCount(total, locale)}</span>
            <span className="text-xs text-muted-foreground">{t('Total bookings', 'إجمالي الحجوزات')}</span>
          </div>
        </div>
        <ChartLegend
          className="mt-4 justify-center"
          items={slices
            .filter((slice) => slice.value > 0)
            .map((slice) => ({ id: slice.id, label: slice.label, color: slice.color, value: formatShare(slice.value / total, locale) }))}
        />
      </div>
    </AnalyticsCard>
  )
}

// ---------------------------------------------------------------------------
// Commission and top-ups
// ---------------------------------------------------------------------------

export function RevenueCard({ window, className }: { window: ReportWindow; className?: string }) {
  const { t, locale, isRtl } = useAdminLocale()
  const reducedMotion = usePrefersReducedMotion()
  const labels = usePeriodLabels(window)
  const query = useGetRevenueReportQuery({ from: window.from, to: window.to, groupBy: window.groupBy })

  const rows = useMemo(
    () =>
      (query.data?.series ?? []).map((point) => ({
        axis: labels.axis(point.period),
        title: labels.title(point.period),
        commission: Math.round(point.commissionPiastres / 100),
        topUps: Math.round(point.topUpsPiastres / 100),
      })),
    [query.data, labels],
  )
  const totals = query.data?.totals
  const isEmpty = !totals || (totals.commissionPiastres === 0 && totals.topUpsPiastres === 0)

  return (
    <AnalyticsCard
      id="revenue"
      className={className}
      title={t('Commission and top-ups', 'العمولة والشحنات')}
      insight={
        totals &&
        t(
          `${formatPoundsFromPiastres(totals.commissionPiastres, locale)} commission, ${formatPoundsFromPiastres(totals.topUpsPiastres, locale)} topped up by providers`,
          `عمولة ${formatPoundsFromPiastres(totals.commissionPiastres, locale)}، وشحنات مقدمي الخدمة ${formatPoundsFromPiastres(totals.topUpsPiastres, locale)}`,
        )
      }
      status={statusOf(query, isEmpty)}
      onRetry={() => void query.refetch()}
      emptyText={t('No commission or top-ups in this period.', 'لا توجد عمولة أو شحنات في هذه الفترة.')}
      bodyClassName="h-72"
    >
      <div className="flex h-full flex-col">
        <div className="min-h-0 flex-1">
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={rows} margin={{ top: 8, right: 4, bottom: 0, left: 4 }}>
              <CartesianGrid vertical={false} stroke="var(--border)" strokeDasharray="3 5" />
              <XAxis dataKey="axis" reversed={isRtl} tick={TICK} tickLine={false} axisLine={false} minTickGap={28} />
              <YAxis
                orientation={isRtl ? 'right' : 'left'}
                width={40}
                tick={TICK}
                tickLine={false}
                axisLine={false}
                tickFormatter={(value: number) => formatCompact(value, locale)}
              />
              <Tooltip
                cursor={{ fill: 'var(--muted)', opacity: 0.6 }}
                content={({ active, payload }) => {
                  const row = active ? (payload?.[0]?.payload as (typeof rows)[number] | undefined) : undefined
                  if (!row) return null
                  return (
                    <ChartTooltipCard
                      title={row.title}
                      rows={[
                        { label: t('Commission', 'العمولة'), value: formatPoundsFromPiastres(row.commission * 100, locale), color: 'var(--chart-done)' },
                        { label: t('Top-ups', 'الشحنات'), value: formatPoundsFromPiastres(row.topUps * 100, locale), color: 'var(--muted-foreground)' },
                      ]}
                    />
                  )
                }}
              />
              <Bar dataKey="commission" fill="var(--chart-done)" radius={[6, 6, 2, 2]} maxBarSize={22} isAnimationActive={!reducedMotion} />
              <Line
                dataKey="topUps"
                type="monotone"
                stroke="var(--muted-foreground)"
                strokeWidth={2}
                strokeDasharray="5 4"
                dot={false}
                activeDot={{ r: 4, strokeWidth: 0, fill: 'var(--muted-foreground)' }}
                isAnimationActive={!reducedMotion}
              />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
        <ChartLegend
          className="mt-4"
          items={[
            { id: 'commission', label: t('Platform commission', 'عمولة المنصة'), color: 'var(--chart-done)' },
            { id: 'topups', label: t('Provider top-ups', 'شحنات مقدمي الخدمة'), color: 'var(--muted-foreground)' },
          ]}
        />
      </div>
    </AnalyticsCard>
  )
}

// ---------------------------------------------------------------------------
// Top services / providers
// ---------------------------------------------------------------------------

type PerformerTab = 'services' | 'providers'

export function TopPerformersCard({ window, className }: { window: ReportWindow; className?: string }) {
  const { t, locale } = useAdminLocale()
  const [tab, setTab] = useState<PerformerTab>('services')
  const params = { from: window.from, to: window.to, limit: 5 }
  const services = useGetTopServicesReportQuery(params)
  const providers = useGetTopProvidersReportQuery(params)
  const active = tab === 'services' ? services : providers

  const rows =
    tab === 'services'
      ? (services.data?.services ?? []).map((item) => ({
          id: item.catalog.id,
          name: localizedBilingualName(item.catalog, locale),
          bookings: item.bookings,
          value: item.valueEgp,
        }))
      : (providers.data?.providers ?? []).map((item) => ({
          id: item.provider.id,
          name: item.provider.fullName ?? t('Unnamed provider', 'مقدم خدمة بلا اسم'),
          bookings: item.bookings,
          value: item.valueEgp,
        }))
  const peak = Math.max(1, ...rows.map((row) => row.bookings))

  return (
    <AnalyticsCard
      id="top-performers"
      className={className}
      title={t('Most booked', 'الأكثر حجزًا')}
      insight={t('Ranked by bookings in this period', 'مرتبة حسب عدد الحجوزات في هذه الفترة')}
      actions={
        <SegmentedControl
          label={t('Rank by', 'الترتيب حسب')}
          value={tab}
          onChange={setTab}
          options={[
            { value: 'services', label: t('Services', 'الخدمات') },
            { value: 'providers', label: t('Providers', 'مقدمو الخدمة') },
          ]}
        />
      }
      status={statusOf(active, rows.length === 0)}
      onRetry={() => void active.refetch()}
      emptyText={t('No completed bookings in this period yet.', 'لا توجد حجوزات في هذه الفترة بعد.')}
      bodyClassName="h-72"
    >
      <ol className="flex h-full flex-col justify-between">
        {rows.map((row, index) => (
          <li key={row.id} className="grid grid-cols-[1.5rem_minmax(0,1fr)] items-start gap-x-3">
            <span className="mt-0.5 grid h-6 w-6 place-items-center rounded-full bg-secondary text-[11px] font-semibold text-secondary-foreground tabular-nums">
              {formatCount(index + 1, locale)}
            </span>
            <div className="min-w-0">
              <div className="flex items-baseline justify-between gap-3">
                <p className="truncate text-sm font-medium">{row.name}</p>
                <p className="shrink-0 text-sm font-semibold tabular-nums">{formatCount(row.bookings, locale)}</p>
              </div>
              <div className="mt-1.5 h-1.5 rounded-full bg-muted">
                <div className="h-full rounded-full bg-[var(--chart-done)]" style={{ width: `${(row.bookings / peak) * 100}%` }} />
              </div>
              <p className="mt-1 text-[11px] text-muted-foreground tabular-nums">{formatEgp(row.value)}</p>
            </div>
          </li>
        ))}
      </ol>
    </AnalyticsCard>
  )
}
