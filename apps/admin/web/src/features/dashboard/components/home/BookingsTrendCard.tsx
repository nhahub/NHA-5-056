/**
 * src/features/dashboard/components/home/BookingsTrendCard.tsx
 * ------------------------------------------------------------------
 * The big chart on Home: bookings (or platform commission) per day or month,
 * the window's total, and how it compares with the window before it.
 *
 * Reports are permission-gated. A role without `reports` but with `bookings`
 * sees where today's open visits stand instead, so the card is never a
 * permission error on an otherwise healthy page.
 */

import { useState } from 'react'
import { ChevronDown, Download, TrendingDown, TrendingUp } from 'lucide-react'
import * as DropdownMenuPrimitive from '@radix-ui/react-dropdown-menu'

import { DropdownMenu, DropdownMenuContent, DropdownMenuRadioItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { useAdminLocale } from '@/features/services/i18n'
import { downloadCsv } from '@/lib/csv'
import { cn } from '@/lib/utils'

import { useBookingsTrend, type TrendMetric } from '../../hooks/useBookingsTrend'
import { countNoun, formatCompact, formatCount, formatPoundsFromPiastres, formatShare } from '../../lib/display'
import { RANGE_KEYS, isRangeKey, rangeLabel, type RangeKey } from '../../lib/ranges'
import { Panel } from '../shared/Panel'
import { Placeholder, RetryButton } from '../shared/Placeholder'
import { SegmentedControl } from '../shared/SegmentedControl'
import { ColumnChart } from './ColumnChart'

export interface StatusCount {
  id: string
  label: string
  value: number
  /** CSS colour of the bar (a --chart-* token). */
  color: string
}

interface BookingsTrendCardProps {
  /** Open visits by status, shown when the role cannot read reports. */
  visitsByStatus: StatusCount[] | null
  className?: string
}

export function BookingsTrendCard({ visitsByStatus, className }: BookingsTrendCardProps) {
  const { t, locale } = useAdminLocale()
  const [metric, setMetric] = useState<TrendMetric>('bookings')
  const [range, setRange] = useState<RangeKey>('90d')
  const trend = useBookingsTrend(range, metric)

  if (!trend.canReports) {
    return visitsByStatus ? <VisitsByStatusCard items={visitsByStatus} className={className} /> : null
  }

  const isBookings = metric === 'bookings'
  const headline = isBookings ? formatCount(trend.total, locale) : formatPoundsFromPiastres(trend.total, locale)
  const empty = !trend.isLoading && !trend.isError && trend.total === 0

  const download = () => {
    downloadCsv(
      `tabibi-go-${metric}-${trend.window.from}-to-${trend.window.to}`,
      [t('Period', 'الفترة'), isBookings ? t('Bookings', 'الحجوزات') : t('Commission (EGP)', 'العمولة (ج.م.)')],
      trend.points.map((point) => [point.period, point.value]),
    )
  }

  return (
    <Panel aria-labelledby="trend-title" className={cn('flex min-w-0 flex-col p-5 sm:p-6', className)}>
      <div className="flex flex-wrap items-start gap-x-4 gap-y-4">
        <div className="min-w-0 flex-1">
          <h2 id="trend-title" className="text-sm font-medium text-muted-foreground">
            {isBookings ? t('Bookings overview', 'نظرة على الحجوزات') : t('Commission overview', 'نظرة على العمولة')}
          </h2>
          {trend.isLoading ? (
            <Placeholder className="mt-2 h-9 w-36 rounded-lg bg-muted" />
          ) : (
            <p className="mt-1.5 text-[2rem] font-semibold leading-none tracking-[-0.03em] tabular-nums">
              {trend.isError ? '—' : headline}
            </p>
          )}
          <p className="mt-2 flex flex-wrap items-center gap-x-1.5 text-xs">
            {trend.change !== null && (
              <span
                className={cn(
                  'inline-flex items-center gap-1 font-semibold tabular-nums',
                  trend.change >= 0 ? 'text-success-foreground' : 'text-destructive',
                )}
              >
                {trend.change >= 0 ? (
                  <TrendingUp aria-hidden="true" className="h-3.5 w-3.5" />
                ) : (
                  <TrendingDown aria-hidden="true" className="h-3.5 w-3.5" />
                )}
                <span className="sr-only">{trend.change >= 0 ? t('Up', 'ارتفاع') : t('Down', 'انخفاض')}</span>
                {formatShare(Math.abs(trend.change), locale)}
              </span>
            )}
            <span className="text-muted-foreground">
              {trend.change !== null ? rangeLabel(range, locale, 'compare') : rangeLabel(range, locale)}
            </span>
          </p>
        </div>

        <div className="order-3 flex w-full flex-wrap items-center gap-2 sm:order-2 sm:w-auto">
          <SegmentedControl
            label={t('Chart metric', 'مقياس الرسم')}
            value={metric}
            onChange={setMetric}
            options={[
              { value: 'bookings', label: t('Bookings', 'الحجوزات') },
              { value: 'commission', label: t('Commission', 'العمولة') },
            ]}
          />

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                type="button"
                className="inline-flex h-8 items-center gap-1.5 rounded-full border border-border bg-card px-3 text-xs font-medium transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                aria-label={t(`Period: ${rangeLabel(range, locale)}`, `الفترة: ${rangeLabel(range, locale)}`)}
              >
                {rangeLabel(range, locale, 'short')}
                <ChevronDown aria-hidden="true" className="h-3.5 w-3.5 opacity-60" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="min-w-40">
              <DropdownMenuPrimitive.RadioGroup value={range} onValueChange={(value) => isRangeKey(value) && setRange(value)}>
                {RANGE_KEYS.map((key) => (
                  <DropdownMenuRadioItem key={key} value={key} className="text-sm">
                    {rangeLabel(key, locale)}
                  </DropdownMenuRadioItem>
                ))}
              </DropdownMenuPrimitive.RadioGroup>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>

        <button
          type="button"
          onClick={download}
          disabled={trend.points.length === 0}
          className="order-2 grid h-8 w-8 shrink-0 place-items-center rounded-full border border-border bg-card text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-40 sm:order-3"
          aria-label={t('Download as CSV', 'تنزيل بصيغة CSV')}
          title={t('Download as CSV', 'تنزيل بصيغة CSV')}
        >
          <Download aria-hidden="true" className="h-3.5 w-3.5" />
        </button>
      </div>

      <div className="relative mt-6 flex min-h-[15rem] flex-1 flex-col">
        {trend.isLoading && (
          <div aria-hidden="true" className="flex flex-1 items-end gap-[3px] ps-11 pb-7">
            {Array.from({ length: 36 }).map((_, index) => (
              <Placeholder key={index} className="flex-1 rounded-full bg-muted" style={{ height: `${25 + ((index * 37) % 60)}%` }} />
            ))}
          </div>
        )}

        {trend.isError && (
          <div role="alert" className="flex flex-1 flex-col items-center justify-center gap-3 text-center">
            <p className="max-w-xs text-sm text-muted-foreground">
              {t('The chart could not load. Check your connection, then try again.', 'تعذر تحميل الرسم. تحقق من الاتصال ثم حاول مرة أخرى.')}
            </p>
            <RetryButton label={t('Try again', 'إعادة المحاولة')} onClick={trend.refetch} />
          </div>
        )}

        {!trend.isLoading && !trend.isError && (
          <>
            <ColumnChart
              className="flex-1"
              data={trend.points}
              label={
                isBookings
                  ? t(`Bookings per period, ${rangeLabel(range, locale)}`, `الحجوزات لكل فترة، ${rangeLabel(range, locale)}`)
                  : t(`Commission per period, ${rangeLabel(range, locale)}`, `العمولة لكل فترة، ${rangeLabel(range, locale)}`)
              }
              formatValue={(value) =>
                isBookings ? countNoun(value, 'booking', locale) : formatPoundsFromPiastres(value * 100, locale)
              }
              formatTick={(value) => formatCompact(value, locale)}
            />
            {empty && (
              <p className="pointer-events-none absolute inset-x-0 top-24 text-center text-sm text-muted-foreground">
                {isBookings
                  ? t('No bookings in this period yet.', 'لا توجد حجوزات في هذه الفترة بعد.')
                  : t('No commission in this period yet.', 'لا توجد عمولة في هذه الفترة بعد.')}
              </p>
            )}
          </>
        )}
      </div>
    </Panel>
  )
}

/** Fallback for roles without reports: today's open visits, by where they stand. */
function VisitsByStatusCard({ items, className }: { items: StatusCount[]; className?: string }) {
  const { t, locale } = useAdminLocale()
  const total = items.reduce((sum, item) => sum + item.value, 0)
  const peak = Math.max(1, ...items.map((item) => item.value))

  return (
    <Panel aria-labelledby="visits-status-title" className={cn('flex min-w-0 flex-col p-5 sm:p-6', className)}>
      <h2 id="visits-status-title" className="text-sm font-medium text-muted-foreground">
        {t('Open visits by status', 'الزيارات المفتوحة حسب الحالة')}
      </h2>
      <p className="mt-1.5 text-[2rem] font-semibold leading-none tracking-[-0.03em] tabular-nums">{formatCount(total, locale)}</p>
      <ul className="mt-6 space-y-3">
        {items.map((item) => (
          <li key={item.id} className="grid grid-cols-[9rem_minmax(0,1fr)_2.5rem] items-center gap-3 text-sm">
            <span className="truncate text-muted-foreground">{item.label}</span>
            <span className="h-2 rounded-full bg-muted">
              <span
                className="block h-full rounded-full"
                style={{ width: `${Math.max((item.value / peak) * 100, item.value > 0 ? 4 : 0)}%`, background: item.color }}
              />
            </span>
            <span className="text-end font-semibold tabular-nums">{formatCount(item.value, locale)}</span>
          </li>
        ))}
      </ul>
    </Panel>
  )
}
