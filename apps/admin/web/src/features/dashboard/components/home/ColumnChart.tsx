/**
 * src/features/dashboard/components/home/ColumnChart.tsx
 * ------------------------------------------------------------------
 * A slim-column chart (no chart library) for one series over time:
 *
 *   · hairline-thin rounded columns on a dashed grid; the focused one turns ink
 *   · a dark callout floats just above the focused column, tied to it by a
 *     hairline and a dot — it follows the pointer and the arrow keys, and
 *     rests on the latest period
 *   · columns grow in once on first paint (skipped with reduced motion)
 *
 * The chart fills the height its parent gives it (min 200px).
 *
 * Accessibility: the plot is one Tab stop; ←/→ (mirrored in RTL), Home and End
 * move between periods and the focused period is announced politely.
 * Direction: in RTL the time axis runs right-to-left, like the text.
 */

import { useId, useState, type KeyboardEvent } from 'react'

import { useAdminLocale } from '@/features/services/i18n'
import { usePrefersReducedMotion } from '@/hooks/useMotion'
import { cn } from '@/lib/utils'

import { niceScale } from '../../lib/chart'

export interface ColumnDatum {
  id: string
  value: number
  title: string
  detail?: string
  axisLabel?: string
}

interface ColumnChartProps {
  data: ColumnDatum[]
  label: string
  formatValue: (value: number) => string
  formatTick: (value: number) => string
  className?: string
}

/** Callout height (px) and the gap between it and the top of its column. */
const CALLOUT_H = 70
const CALLOUT_GAP = 16

export function ColumnChart({ data, label, formatValue, formatTick, className }: ColumnChartProps) {
  const { isRtl, t } = useAdminLocale()
  const hintId = useId()
  const reducedMotion = usePrefersReducedMotion()
  const [focused, setFocused] = useState<number | null>(null)
  const [announcement, setAnnouncement] = useState('')

  const count = data.length
  if (count === 0) return null

  const active = Math.min(focused ?? count - 1, count - 1)
  // Head-room above the tallest column leaves space for the callout.
  const { top, ticks } = niceScale(Math.max(...data.map((datum) => datum.value)) * 1.12)
  // Columns take a share of their slot (so 90 of them still fit a phone), capped thin.
  const barWidth = count > 40 ? 'w-[58%] max-w-[3px]' : count > 16 ? 'w-[52%] max-w-[7px]' : 'w-[40%] max-w-[14px]'

  // Physical position (% from the left) of a column's centre; RTL runs right-to-left.
  const xOf = (index: number) => {
    const fromStart = ((index + 0.5) / count) * 100
    return isRtl ? 100 - fromStart : fromStart
  }
  const heightOf = (value: number) => (top > 0 ? (value / top) * 100 : 0)

  const datum = data[active]
  const activeX = xOf(active)
  const activeH = heightOf(datum.value)
  // The callout sits above its column, but never above the plot.
  const calloutTop = `max(0px, calc(${100 - activeH}% - ${CALLOUT_H + CALLOUT_GAP}px))`

  const describe = (item: ColumnDatum) =>
    [item.title, formatValue(item.value), item.detail].filter(Boolean).join(t(', ', '، '))

  const nextIndex = (key: string): number | null => {
    const forward = isRtl ? 'ArrowLeft' : 'ArrowRight'
    const back = isRtl ? 'ArrowRight' : 'ArrowLeft'
    if (key === forward) return Math.min(count - 1, active + 1)
    if (key === back) return Math.max(0, active - 1)
    if (key === 'Home') return 0
    if (key === 'End') return count - 1
    return null
  }

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const next = nextIndex(event.key)
    if (next === null) return
    event.preventDefault()
    setFocused(next)
    setAnnouncement(describe(data[next]))
  }

  return (
    <div className={cn('grid min-h-[200px] grid-cols-[auto_minmax(0,1fr)] grid-rows-[minmax(0,1fr)_auto] gap-x-3', className)}>
      {/* Y axis */}
      <div aria-hidden="true" className="relative w-8">
        {ticks.map((tick) => (
          <span
            key={tick}
            className="absolute end-0 translate-y-1/2 text-[11px] leading-none text-muted-foreground tabular-nums"
            style={{ bottom: `${(tick / top) * 100}%` }}
          >
            {formatTick(tick)}
          </span>
        ))}
      </div>

      {/* Plot */}
      <div
        role="group"
        aria-roledescription={t('chart', 'رسم بياني')}
        aria-label={label}
        aria-describedby={hintId}
        tabIndex={0}
        onKeyDown={onKeyDown}
        onPointerLeave={() => setFocused(null)}
        onBlur={() => setFocused(null)}
        className="relative rounded-md outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-4 focus-visible:ring-offset-card"
      >
        <span id={hintId} className="sr-only">
          {t('Use the arrow keys to move between periods.', 'استخدم مفاتيح الأسهم للتنقل بين الفترات.')}
        </span>
        <span aria-live="polite" className="sr-only">
          {announcement}
        </span>

        <div aria-hidden="true" className="absolute inset-0">
          {ticks.map((tick) => (
            <span
              key={tick}
              className={cn('absolute inset-x-0 border-t', tick === 0 ? 'border-border' : 'border-dashed border-border/80')}
              style={{ bottom: `${(tick / top) * 100}%` }}
            />
          ))}

          <div className="absolute inset-0 flex items-end">
            {data.map((item, index) => {
              const isActive = index === active
              return (
                <div
                  key={item.id}
                  className="flex h-full min-w-0 flex-1 items-end justify-center"
                  onPointerEnter={() => setFocused(index)}
                >
                  <span
                    className={cn(
                      'animate-grow-y block min-w-px rounded-full transition-colors duration-150',
                      barWidth,
                      isActive
                        ? 'bg-foreground'
                        : item.value > 0
                          ? 'bg-[color-mix(in_oklab,var(--primary)_24%,var(--border))] dark:bg-[color-mix(in_oklab,var(--primary)_55%,var(--border))]'
                          : 'bg-[color-mix(in_oklab,var(--primary)_8%,var(--border))]',
                    )}
                    style={{
                      height: `max(${heightOf(item.value)}%, 4px)`,
                      animationDelay: reducedMotion ? undefined : `${Math.min(index * 5, 400)}ms`,
                    }}
                  />
                </div>
              )
            })}
          </div>

          {/* Hairline + dot joining the callout to the focused column. */}
          <span
            className="absolute w-px -translate-x-1/2 bg-foreground/40"
            style={{ left: `${activeX}%`, top: `calc(${calloutTop} + ${CALLOUT_H}px)`, bottom: `calc(${activeH}% + 7px)` }}
          />
          <span
            className="absolute h-2.5 w-2.5 -translate-x-1/2 translate-y-1/2 rounded-full border-2 border-card bg-foreground"
            style={{ left: `${activeX}%`, bottom: `calc(${activeH}% + 7px)` }}
          />

          {/* Callout */}
          <div
            className="pointer-events-none absolute z-10 flex w-max min-w-[8.5rem] max-w-[13rem] -translate-x-1/2 flex-col justify-center rounded-2xl bg-foreground px-3.5 text-background shadow-[0_12px_28px_-12px_rgb(7_32_39/0.55)]"
            style={{ left: `clamp(4.5rem, ${activeX}%, calc(100% - 4.5rem))`, top: calloutTop, height: CALLOUT_H }}
          >
            {datum.detail && (
              <span className="w-fit rounded-full bg-background/15 px-2 py-0.5 text-[11px] font-medium leading-tight">
                {datum.detail}
              </span>
            )}
            <span className="mt-1 text-sm font-semibold leading-tight tabular-nums">{formatValue(datum.value)}</span>
            <span className="text-[11px] leading-tight opacity-70">{datum.title}</span>
          </div>
        </div>
      </div>

      {/* X axis */}
      <div aria-hidden="true" />
      <div aria-hidden="true" className="relative mt-2.5 h-4">
        {data.map((item, index) =>
          item.axisLabel ? (
            <span
              key={item.id}
              className="absolute top-0 -translate-x-1/2 whitespace-nowrap text-[11px] leading-none text-muted-foreground"
              style={{ left: `${xOf(index)}%` }}
            >
              {item.axisLabel}
            </span>
          ) : null,
        )}
      </div>
    </div>
  )
}
