/**
 * src/features/dashboard/components/analytics/AnalyticsCard.tsx
 * ------------------------------------------------------------------
 * The frame of every Dashboard chart: a title, a one-line takeaway, optional
 * controls, and the chart — or a loading, error or empty state in its place,
 * worded as what happened and what to do next.
 */

import type { ReactNode } from 'react'

import { useAdminLocale } from '@/features/services/i18n'
import { cn } from '@/lib/utils'

import { Panel, PanelHeader } from '../shared/Panel'
import { Placeholder, RetryButton } from '../shared/Placeholder'

export type CardStatus = 'loading' | 'error' | 'empty' | 'ready'

interface AnalyticsCardProps {
  id: string
  title: string
  /** The one thing to take away from the chart, e.g. "71% of bookings completed". */
  insight?: ReactNode
  actions?: ReactNode
  status: CardStatus
  onRetry?: () => void
  emptyText?: string
  /** Height reserved for the chart body, so states don't make the grid jump. */
  bodyClassName?: string
  className?: string
  children?: ReactNode
}

export function AnalyticsCard({
  id,
  title,
  insight,
  actions,
  status,
  onRetry,
  emptyText,
  bodyClassName = 'h-64',
  className,
  children,
}: AnalyticsCardProps) {
  const { t } = useAdminLocale()
  const titleId = `${id}-title`

  return (
    <Panel aria-labelledby={titleId} className={cn('flex min-w-0 flex-col p-5 sm:p-6', className)}>
      <PanelHeader
        titleId={titleId}
        title={title}
        description={status === 'ready' ? insight : undefined}
        actions={actions}
      />

      <div className={cn('mt-5 min-w-0', bodyClassName)}>
        {status === 'loading' && <Placeholder className="h-full w-full rounded-2xl bg-muted" />}

        {status === 'error' && (
          <div role="alert" className="flex h-full flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-border px-6 text-center">
            <p className="max-w-xs text-sm text-muted-foreground">
              {t('This chart could not load. Check your connection, then try again.', 'تعذر تحميل هذا الرسم. تحقق من الاتصال ثم حاول مرة أخرى.')}
            </p>
            {onRetry && <RetryButton label={t('Try again', 'إعادة المحاولة')} onClick={onRetry} />}
          </div>
        )}

        {status === 'empty' && (
          <div className="flex h-full items-center justify-center rounded-2xl border border-dashed border-border px-6 text-center text-sm text-muted-foreground">
            {emptyText ?? t('No data for this period yet.', 'لا توجد بيانات لهذه الفترة بعد.')}
          </div>
        )}

        {status === 'ready' && children}
      </div>
    </Panel>
  )
}

interface LegendItem {
  id: string
  label: string
  color: string
  value?: string
}

/** A compact legend: colour key, label and (optionally) its value. */
export function ChartLegend({ items, className }: { items: LegendItem[]; className?: string }) {
  return (
    <ul className={cn('flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-muted-foreground', className)}>
      {items.map((item) => (
        <li key={item.id} className="inline-flex items-center gap-1.5">
          <span aria-hidden="true" className="h-2 w-2 shrink-0 rounded-full" style={{ background: item.color }} />
          <span>{item.label}</span>
          {item.value && <span className="font-semibold text-foreground tabular-nums">{item.value}</span>}
        </li>
      ))}
    </ul>
  )
}

interface TooltipRow {
  label: string
  value: string
  color?: string
}

/** The dark callout used by every Dashboard chart (matches the Home chart). */
export function ChartTooltipCard({ title, rows }: { title: string; rows: TooltipRow[] }) {
  return (
    <div className="min-w-[9rem] rounded-2xl bg-foreground px-3.5 py-2.5 text-xs text-background shadow-[0_12px_28px_-12px_rgb(7_32_39/0.55)]">
      <p className="font-medium opacity-75">{title}</p>
      <ul className="mt-1.5 space-y-1">
        {rows.map((row) => (
          <li key={row.label} className="flex items-center justify-between gap-4">
            <span className="inline-flex items-center gap-1.5">
              {row.color && <span aria-hidden="true" className="h-2 w-2 rounded-full" style={{ background: row.color }} />}
              {row.label}
            </span>
            <span className="font-semibold tabular-nums">{row.value}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}
