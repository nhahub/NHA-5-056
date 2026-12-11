/**
 * src/features/dashboard/hooks/useBookingsTrend.ts
 * ------------------------------------------------------------------
 * Series for the Home "Bookings overview" chart.
 *
 *   · bookings   → GET /reports/bookings  (bookings created per day / month)
 *   · commission → GET /reports/revenue   (platform commission per day / month)
 *   · comparison → GET /reports/overview  for the comparison window
 *
 * All three sit behind the `reports` permission; without it the hook reports
 * `canReports: false` and fetches nothing.
 */

import { useMemo } from 'react'

import {
  useGetBookingsReportQuery,
  useGetOverviewReportQuery,
  useGetRevenueReportQuery,
} from '@/features/finance/api/endpoints'
import { useAdminLocale } from '@/features/services/i18n'
import { useAccess } from '@/hooks/useAccess'

import { changeBetween, DONE_STATUSES, ratio, sumOf } from '../lib/chart'
import {
  formatDayShort,
  formatDayTitle,
  formatMonthShort,
  formatMonthTitle,
  formatPoundsFromPiastres,
  formatShare,
} from '../lib/display'
import { resolveWindow, type RangeKey, type ReportWindow } from '../lib/ranges'

export type TrendMetric = 'bookings' | 'commission'

export interface TrendPoint {
  id: string
  period: string
  /** Bookings, or whole pounds for commission. */
  value: number
  /** Tooltip heading, e.g. "Sat, Dec 6". */
  title: string
  /** Tooltip chip, e.g. "71% completed". */
  detail: string
  /** Axis label; empty for periods that are not labelled. */
  axisLabel: string
}

export interface BookingsTrend {
  canReports: boolean
  window: ReportWindow
  points: TrendPoint[]
  /** Total of the window in the metric's unit (bookings, or piastres). */
  total: number
  /** Fractional change vs the comparison window, or null. */
  change: number | null
  isLoading: boolean
  isError: boolean
  refetch: () => void
}

export function useBookingsTrend(rangeKey: RangeKey, metric: TrendMetric): BookingsTrend {
  const { locale, t } = useAdminLocale()
  const { hasPermission } = useAccess()
  const canReports = hasPermission('reports')

  const window = useMemo(() => resolveWindow(rangeKey), [rangeKey])
  const params = { from: window.from, to: window.to, groupBy: window.groupBy }

  const bookings = useGetBookingsReportQuery(params, { skip: !canReports || metric !== 'bookings' })
  const revenue = useGetRevenueReportQuery(params, { skip: !canReports || metric !== 'commission' })
  const previous = useGetOverviewReportQuery(
    { from: window.previousFrom, to: window.previousTo },
    { skip: !canReports },
  )

  const active = metric === 'bookings' ? bookings : revenue

  const { points, total } = useMemo(() => {
    const monthly = window.groupBy === 'month'
    const titleOf = (period: string) => (monthly ? formatMonthTitle(period, locale) : formatDayTitle(period, locale))
    const labelOf = (period: string, index: number, count: number) => {
      if (monthly) return formatMonthShort(period, locale)
      if (window.key === '30d') return (count - 1 - index) % 7 === 0 ? formatDayShort(period, locale) : ''
      return period.endsWith('-01') ? formatMonthShort(period, locale) : ''
    }

    if (metric === 'bookings') {
      const series = bookings.data?.series ?? []
      return {
        total: series.reduce((sum, point) => sum + point.total, 0),
        points: series.map<TrendPoint>((point, index) => {
          const done = ratio(sumOf(point.byStatus, DONE_STATUSES), point.total)
          return {
            id: point.period,
            period: point.period,
            value: point.total,
            title: titleOf(point.period),
            detail:
              done === null
                ? t('No bookings', 'لا توجد حجوزات')
                : t(`${formatShare(done, locale)} completed`, `${formatShare(done, locale)} مكتملة`),
            axisLabel: labelOf(point.period, index, series.length),
          }
        }),
      }
    }

    const series = revenue.data?.series ?? []
    return {
      total: series.reduce((sum, point) => sum + point.commissionPiastres, 0),
      points: series.map<TrendPoint>((point, index) => ({
        id: point.period,
        period: point.period,
        value: Math.round(point.commissionPiastres / 100),
        title: titleOf(point.period),
        detail:
          point.commissionCount > 0
            ? t(
                `${formatPoundsFromPiastres(point.commissionPiastres / point.commissionCount, locale)} per visit`,
                `${formatPoundsFromPiastres(point.commissionPiastres / point.commissionCount, locale)} لكل زيارة`,
              )
            : t('No completed visits', 'لا توجد زيارات مكتملة'),
        axisLabel: labelOf(point.period, index, series.length),
      })),
    }
  }, [metric, bookings.data, revenue.data, window, locale, t])

  const previousTotal =
    metric === 'bookings' ? previous.data?.bookings.created : previous.data?.money.commissionPiastres

  return {
    canReports,
    window,
    points,
    total,
    change: active.data ? changeBetween(total, previousTotal) : null,
    isLoading: canReports && active.isLoading,
    isError: canReports && active.isError,
    refetch: () => void active.refetch(),
  }
}
