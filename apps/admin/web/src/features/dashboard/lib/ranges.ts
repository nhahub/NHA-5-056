/**
 * src/features/dashboard/lib/ranges.ts
 * ------------------------------------------------------------------
 * The report windows the Home chart and the Dashboard share.
 *
 * Limits come from the Admin API (utils/reportRange.js): a window is at most
 * 366 days and `groupBy=day` is allowed up to 92 days, so the year view is
 * grouped by month.
 *
 * Each window carries the window it is compared with:
 *   · 30 / 90 days → the same number of days right before it
 *   · 12 months    → the same dates one year earlier (a partial current month
 *                    is compared with the same partial month, not a full one)
 */

import type { AdminLocale } from '@/features/services/i18n'
import type { ReportGroupBy } from '@/features/finance/types'
import { addDaysYmd, getCairoDateYmd } from '@/lib/format'

import { formatCount } from './display'

export type RangeKey = '30d' | '90d' | '12m'

export const RANGE_KEYS: RangeKey[] = ['30d', '90d', '12m']

export interface ReportWindow {
  key: RangeKey
  from: string
  to: string
  groupBy: ReportGroupBy
  previousFrom: string
  previousTo: string
}

function shiftYears(ymd: string, years: number): string {
  const [year, month, day] = ymd.split('-').map(Number)
  // 29 Feb → 28 Feb in a non-leap year (Date.UTC would roll over into March).
  const lastDay = new Date(Date.UTC(year + years, month, 0)).getUTCDate()
  return new Date(Date.UTC(year + years, month - 1, Math.min(day, lastDay))).toISOString().slice(0, 10)
}

export function resolveWindow(key: RangeKey, today: string = getCairoDateYmd()): ReportWindow {
  if (key === '12m') {
    const [year, month] = today.split('-').map(Number)
    const from = new Date(Date.UTC(year, month - 12, 1)).toISOString().slice(0, 10)
    return {
      key,
      from,
      to: today,
      groupBy: 'month',
      previousFrom: shiftYears(from, -1),
      previousTo: shiftYears(today, -1),
    }
  }

  const days = key === '30d' ? 30 : 90
  const from = addDaysYmd(today, -(days - 1))
  const previousTo = addDaysYmd(from, -1)
  return {
    key,
    from,
    to: today,
    groupBy: 'day',
    previousFrom: addDaysYmd(previousTo, -(days - 1)),
    previousTo,
  }
}

export function isRangeKey(value: string | null | undefined): value is RangeKey {
  return value === '30d' || value === '90d' || value === '12m'
}

const RANGE_SIZE: Record<RangeKey, { count: number; unit: 'day' | 'month' }> = {
  '30d': { count: 30, unit: 'day' },
  '90d': { count: 90, unit: 'day' },
  '12m': { count: 12, unit: 'month' },
}

/**
 * "Last 90 days" · "90 days" · "vs the previous 90 days", with the number in
 * the locale's digits (30 / 90 / 12 all take the singular accusative in Arabic:
 * يومًا · شهرًا).
 */
export function rangeLabel(key: RangeKey, locale: AdminLocale, form: 'long' | 'short' | 'compare' = 'long'): string {
  const { count, unit } = RANGE_SIZE[key]
  const n = formatCount(count, locale)
  if (locale === 'ar') {
    const word = unit === 'day' ? 'يومًا' : 'شهرًا'
    if (form === 'short') return `${n} ${word}`
    if (form === 'compare') {
      return unit === 'day' ? `مقارنة بالـ ${n} ${word} السابقة` : 'مقارنة بالفترة نفسها من العام الماضي'
    }
    return `آخر ${n} ${word}`
  }
  const word = unit === 'day' ? 'days' : 'months'
  if (form === 'short') return `${n} ${word}`
  if (form === 'compare') return unit === 'day' ? `vs the previous ${n} ${word}` : 'vs the same dates last year'
  return `Last ${n} ${word}`
}
