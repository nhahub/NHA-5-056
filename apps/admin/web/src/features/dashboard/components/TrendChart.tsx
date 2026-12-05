
import { useAdminLocale as useAdminTextLocale } from '@/features/services/i18n'
/**
 * src/features/dashboard/components/TrendChart.tsx
 * ------------------------------------------------------------------
 * The main trend chart. Loaded lazily (see TrendChartCard) so the chart code
 * never ships in the initial Home bundle.
 *
 * Bars are drawn with CSS rather than a charting library because the reference
 * needs a rounded neutral track, two coloured segments inside each bar, a soft
 * highlight band on the selected column and a floating tooltip card — all of
 * which are simpler and lighter to express with layout than with SVG.
 */

import { useMemo, useState } from 'react'
import { AlertCircle } from 'lucide-react'

import { cn } from '@/lib/utils'

export interface TrendPoint {
  /** Stable key (the report period, e.g. `2026-11-12`). */
  key: string
  /** Axis label. */
  label: string
  /** Full-column value (the neutral track length). */
  total: number
  /** First coloured segment (uses --chart-1). */
  primary: number
  /** Second coloured segment (uses --chart-3). */
  secondary: number
}

interface TrendChartProps {
  points: TrendPoint[]
  primaryLabel: string
  secondaryLabel: string
  /** Formats values inside the tooltip / axis. */
  format?: (value: number) => string
  height?: number
  isLoading?: boolean
  isError?: boolean
  emptyLabel?: string
}

const GRID_STEPS = [0, 25, 50, 75, 100]

export function TrendChart({
  points,
  primaryLabel,
  secondaryLabel,
  format,
  height = 240,
  isLoading = false,
  isError = false,
  emptyLabel = 'No data for this period.',
}: TrendChartProps) {
  const { text: adminText } = useAdminTextLocale()

  const [selectedKey, setSelectedKey] = useState<string | null>(null)

  const formatValue = useMemo(
    () => format ?? ((value: number) => Math.round(value).toLocaleString('en-US')),
    [format],
  )

  const peak = useMemo(
    () => points.reduce((max, point) => Math.max(max, point.total), 0),
    [points],
  )

  const selectedIndex = useMemo(
    () => points.findIndex((point) => point.key === selectedKey),
    [points, selectedKey],
  )
  const previous = selectedIndex > 0 ? points[selectedIndex - 1] : null
  const selectedPoint = selectedIndex >= 0 ? points[selectedIndex] : null

  /**
   * Horizontal centre of the selected column. The floating card is rendered
   * *inside* the plot area (not above it as before), so it can never overlap
   * the legend in the card header. Near the edges it is re-anchored to the plot
   * edge instead of centring on the column, so it never overflows the card.
   */
  const tooltipLeft = points.length > 0 ? ((selectedIndex + 0.5) / points.length) * 100 : 50
  const tooltipSide: 'start' | 'center' | 'end' =
    tooltipLeft < 24 ? 'start' : tooltipLeft > 76 ? 'end' : 'center'

  if (isError) {
    return (
      <div
        className="flex items-center gap-2 rounded-xl border border-destructive/30 bg-destructive/10 px-3 py-6 text-sm text-destructive"
        role="status"
      >
        <AlertCircle aria-hidden="true" className="h-4 w-4 shrink-0" />{adminText("Could not load the trend.")}</div>
    )
  }

  if (isLoading) {
    return <div className="h-[240px] animate-pulse rounded-xl bg-muted" aria-hidden="true" />
  }

  if (points.length === 0 || peak === 0) {
    return (
      <div className="grid h-[200px] place-items-center rounded-xl border border-dashed border-border text-sm text-muted-foreground">
        {emptyLabel}
      </div>
    )
  }

  const stepLabel = Math.max(1, Math.ceil(points.length / 8))

  return (
    <div className="relative">
      <div className="flex">
        {/* Y axis labels */}
        <div
          aria-hidden="true"
          className="relative me-2 w-10 shrink-0"
          style={{ height }}
        >
          {GRID_STEPS.map((step) => (
            <span
              key={step}
              style={{ bottom: `${step}%` }}
              className="absolute end-0 translate-y-1/2 text-[10px] tabular-nums text-muted-foreground"
            >
              {formatValue((peak * step) / 100)}
            </span>
          ))}
        </div>

        {/* Plot area */}
        <div className="relative min-w-0 flex-1" style={{ height }}>
          {/* Dashed gridlines */}
          <div aria-hidden="true" className="absolute inset-0">
            {GRID_STEPS.map((step) => (
              <div
                key={step}
                style={{ bottom: `${step}%` }}
                className="absolute inset-x-0 border-t border-dashed border-border"
              />
            ))}
          </div>

          {/* Columns */}
          <ul className="relative flex h-full items-end gap-1 sm:gap-1.5">
            {points.map((point, index) => {
              const isSelected = point.key === selectedKey
              const trackHeight = Math.max((point.total / peak) * 100, 3)
              const primaryRatio = point.total > 0 ? point.primary / point.total : 0
              const secondaryRatio = point.total > 0 ? point.secondary / point.total : 0

              return (
                <li
                  key={point.key}
                  className="relative flex h-full min-w-0 flex-1 flex-col justify-end"
                >
                  {/* Soft highlight band on the selected column */}
                  <span
                    aria-hidden="true"
                    className={cn(
                      'pointer-events-none absolute inset-y-0 -inset-x-0.5 rounded-lg transition-colors',
                      isSelected ? 'bg-accent/50' : 'bg-transparent',
                    )}
                  />

                  <button
                    type="button"
                    onMouseEnter={() => setSelectedKey(point.key)}
                    onFocus={() => setSelectedKey(point.key)}
                    onClick={() => setSelectedKey(point.key)}
                    aria-label={adminText("{p0}: {p1} total", {p0: String(point.label), p1: String(formatValue(point.total))})}
                    className="relative w-full rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                    style={{ height: `${trackHeight}%` }}
                  >
                    <span className="animate-grow-y relative block h-full w-full overflow-hidden rounded-lg bg-muted">
                      <span
                        style={{ height: `${primaryRatio * 100}%` }}
                        className="absolute inset-x-0 bottom-0 bg-chart-1"
                      />
                      <span
                        style={{
                          bottom: `${primaryRatio * 100}%`,
                          height: `${secondaryRatio * 100}%`,
                        }}
                        className="absolute inset-x-0 bg-chart-3"
                      />
                    </span>
                  </button>

                  {/* X axis label */}
                  <span
                    aria-hidden="true"
                    className={cn(
                      'mt-2 block h-4 whitespace-nowrap text-center text-[10px] tabular-nums',
                      isSelected ? 'font-semibold text-foreground' : 'text-muted-foreground',
                    )}
                  >
                    {index % stepLabel === 0 || isSelected ? point.label : ''}
                  </span>
                </li>
              )
            })}
          </ul>

          {/* Single floating tooltip, anchored inside the plot area. */}
          {selectedPoint && (
            <div
              role="status"
              style={tooltipSide === 'center' ? { left: `${tooltipLeft}%` } : undefined}
              className={cn(
                'pointer-events-none absolute top-2 z-20 w-40 rounded-xl border border-border bg-card p-3 text-start shadow-lg sm:w-44',
                tooltipSide === 'center' && '-translate-x-1/2 rtl:translate-x-1/2',
                tooltipSide === 'start' && 'start-0',
                tooltipSide === 'end' && 'end-0',
              )}
            >
              <p className="text-[11px] font-medium text-muted-foreground">{selectedPoint.label}</p>
              <p className="mt-1 text-lg font-semibold tabular-nums">
                {formatValue(selectedPoint.total)}
              </p>
              {previous && previous.total > 0 && (
                <p className="text-[11px] text-muted-foreground">
                  {(() => {
                    const delta = (selectedPoint.total - previous.total) / previous.total
                    const sign = delta >= 0 ? '+' : '−'
                    return `${sign}${(Math.abs(delta) * 100).toFixed(1)}% vs previous`
                  })()}
                </p>
              )}
              <dl className="mt-2 space-y-1 border-t border-border pt-2">
                <div className="flex items-center justify-between gap-2">
                  <dt className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                    <span aria-hidden="true" className="h-2 w-2 rounded-full bg-chart-1" />
                    {primaryLabel}
                  </dt>
                  <dd className="text-[11px] font-semibold tabular-nums">
                    {formatValue(selectedPoint.primary)}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <dt className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                    <span aria-hidden="true" className="h-2 w-2 rounded-full bg-chart-3" />
                    {secondaryLabel}
                  </dt>
                  <dd className="text-[11px] font-semibold tabular-nums">
                    {formatValue(selectedPoint.secondary)}
                  </dd>
                </div>
              </dl>
            </div>
          )}
        </div>
      </div>

      {/* Text alternative for the chart (WCAG 1.1.1) */}
      <ul className="sr-only">
        {points.map((point) => (
          <li key={point.key}>
            {point.label}: {formatValue(point.total)}{" " + adminText("total,") + " "}{formatValue(point.primary)}{' '}
            {primaryLabel}, {formatValue(point.secondary)} {secondaryLabel}
          </li>
        ))}
      </ul>
    </div>
  )
}
