/**
 * src/features/dashboard/components/StatCard.tsx
 * ------------------------------------------------------------------
 * The stacked KPI card from the reference: small label, big tabular number, an
 * optional solid dark delta pill, a muted caption and an optional tiny
 * dotted-column visual. The number counts up unless the user asked for reduced
 * motion.
 *
 * Operational KPIs (pending queues, approved counts) are snapshots, so their
 * `delta` is `null` and no comparison pill is shown — the caption carries the
 * context instead. When the card has an `href` it becomes a real link.
 */

import { useAdminLocale } from '@/features/services/i18n'
import { formatNumber } from '@/lib/format'
import { memo } from 'react'
import type { LucideIcon } from 'lucide-react'
import { Link } from 'react-router'

import { Card } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { useCountUp } from '@/hooks/useMotion'
import { cn } from '@/lib/utils'

import { DeltaPill } from './DeltaPill'

export type StatTone = 'neutral' | 'info' | 'warning' | 'success' | 'danger'

interface StatCardProps {
  label: string
  value: number
  /** Formats the animated number (defaults to a grouped integer). */
  format?: (value: number) => string
  /** Unit rendered next to the number, e.g. "EGP". */
  suffix?: string
  /** Fractional change vs the previous window. `null` hides the pill entirely. */
  delta: number | null
  /** Muted caption under the number, e.g. "vs previous 30 days". */
  caption: string
  /** Raw per-period samples driving the dotted-column visual (empty = none). */
  series?: number[]
  icon?: LucideIcon
  /** Colours the icon well so a pending/approved state reads at a glance. */
  tone?: StatTone
  /** When set, the whole card links to the module it summarises. */
  href?: string
  isLoading?: boolean
  className?: string
}

/** How many dots the mini visual renders. */
const DOT_COUNT = 16

const TONE_WELL: Record<StatTone, string> = {
  neutral: 'bg-secondary text-secondary-foreground',
  info: 'bg-info text-info-foreground',
  warning: 'bg-warning text-warning-foreground',
  success: 'bg-success text-success-foreground',
  danger: 'bg-destructive/10 text-destructive',
}

export const StatCard = memo(function StatCard({
  label,
  value,
  format,
  suffix,
  delta,
  caption,
  series = [],
  icon: Icon,
  tone = 'neutral',
  href,
  isLoading = false,
  className,
}: StatCardProps) {
  const { text: adminText } = useAdminLocale()
  const animated = useCountUp(value)
  const display = format ? format(animated) : formatNumber(Math.round(animated))

  // Keep the most recent DOT_COUNT samples and normalise them for the mini bars.
  const samples = series.slice(-DOT_COUNT)
  const peak = samples.reduce((max, sample) => Math.max(max, sample), 0)

  if (isLoading) {
    return (
      <Card className={cn('rounded-2xl p-4', className)}>
        <Skeleton className="h-3 w-20" />
        <Skeleton className="mt-4 h-8 w-28" />
        <Skeleton className="mt-3 h-4 w-24" />

      </Card>
    )
  }

  const body = (
    <Card
      className={cn(
        'group h-full rounded-2xl p-4 transition-[transform,box-shadow] duration-200 motion-reduce:transition-none',
        href && 'hover:-translate-y-0.5 hover:shadow-md',
        className,
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-medium text-muted-foreground">{adminText(label)}</p>
          <p className="mt-2 flex items-baseline gap-1.5">
            <span className="text-[28px] font-semibold leading-none tracking-tight tabular-nums">
              {display}
            </span>
            {suffix && <span className="text-xs font-medium text-muted-foreground">{adminText(suffix)}</span>}
          </p>
        </div>
        {Icon && (
          <span className={cn('grid h-8 w-8 shrink-0 place-items-center rounded-xl', TONE_WELL[tone])}>
            <Icon aria-hidden="true" className="h-4 w-4" />
          </span>
        )}
      </div>

      <div className="mt-3 flex items-center gap-2">
        {delta !== null && <DeltaPill delta={delta} context={adminText(caption)} />}
        <span className="truncate text-xs text-muted-foreground">{adminText(caption)}</span>
      </div>

      {/* Tiny visual: dotted columns scaled to the period peak (only when we have samples). */}
      {samples.length > 0 && (
        <div aria-hidden="true" className="mt-5 flex h-8 items-end gap-1">
          {samples.map((sample, index) => {
            const ratio = peak > 0 ? sample / peak : 0
            const height = Math.max(ratio * 100, 8)
            const isLast = index === samples.length - 1
            return (
              <span
                key={index}
                style={{ height: `${height}%` }}
                className={cn(
                  'w-1.5 flex-1 rounded-full transition-colors',
                  isLast ? 'bg-primary' : 'bg-border group-hover:bg-accent',
                )}
              />
            )
          })}
        </div>
      )}
    </Card>
  )

  if (href) {
    return (
      <Link
        to={href}
        viewTransition
        aria-label={adminText(label)}
        className="block h-full rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
      >
        {body}
      </Link>
    )
  }

  return body
})
