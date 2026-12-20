
import { useAdminLocale as useAdminTextLocale } from '@/features/services/i18n'
/**
 * src/features/dashboard/components/TrendChartCard.tsx
 * ------------------------------------------------------------------
 * The main chart card: title, time-range dropdown, legend dots, headline value
 * with a delta pill and the lazily-loaded bar chart.
 */

import { Suspense, lazy, useId } from 'react'

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { cn } from '@/lib/utils'

import { DeltaPill } from './DeltaPill'
import type { TrendPoint } from './TrendChart'

// Lazily loaded so the chart code is not part of the initial Home bundle.
const TrendChart = lazy(() =>
  import('./TrendChart').then((module) => ({ default: module.TrendChart })),
)

export interface TrendRangeOption {
  days: number
  label: string
}

interface TrendChartCardProps {
  title: string
  description?: string
  points: TrendPoint[]
  headlineValue: number
  /** Formats the headline (and axis) values. */
  format?: (value: number) => string
  delta: number | null
  deltaCaption: string
  primaryLabel: string
  secondaryLabel: string
  ranges: TrendRangeOption[]
  rangeDays: number
  onRangeChange: (days: number) => void
  isLoading?: boolean
  isError?: boolean
  className?: string
}

export function TrendChartCard({
  title,
  description,
  points,
  headlineValue,
  format,
  delta,
  deltaCaption,
  primaryLabel,
  secondaryLabel,
  ranges,
  rangeDays,
  onRangeChange,
  isLoading = false,
  isError = false,
  className,
}: TrendChartCardProps) {
  const { text: adminText } = useAdminTextLocale()

  const headingId = useId()
  const formatValue = format ?? ((value: number) => Math.round(value).toLocaleString('en-US'))

  return (
    <Card className={cn('rounded-2xl', className)}>
      <CardHeader className="pb-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <CardTitle id={headingId} className="text-[15px]">
              {title}
            </CardTitle>
            {description && <p className="mt-1 text-xs text-muted-foreground">{description}</p>}
          </div>

          <Select value={String(rangeDays)} onValueChange={(value) => onRangeChange(Number(value))}>
            <SelectTrigger className="h-9 w-[128px] rounded-full text-xs" aria-label={adminText("Time range")}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent align="end">
              {ranges.map((range) => (
                <SelectItem key={range.days} value={String(range.days)} className="text-xs">
                  {adminText(range.label)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="mt-4 flex flex-wrap items-end justify-between gap-3">
          <div className="flex items-end gap-2">
            <span className="text-[30px] font-semibold leading-none tracking-tight tabular-nums">
              {formatValue(headlineValue)}
            </span>
            <DeltaPill delta={delta} context={deltaCaption} />
          </div>

          <ul className="flex items-center gap-4 text-[11px] text-muted-foreground">
            <li className="flex items-center gap-1.5">
              <span aria-hidden="true" className="h-2 w-2 rounded-full bg-chart-1" />
              {primaryLabel}
            </li>
            <li className="flex items-center gap-1.5">
              <span aria-hidden="true" className="h-2 w-2 rounded-full bg-chart-3" />
              {secondaryLabel}
            </li>
          </ul>
        </div>
      </CardHeader>

      <CardContent>
        <Suspense
          fallback={<div className="h-[268px] animate-pulse rounded-xl bg-muted" aria-hidden="true" />}
        >
          <TrendChart
            points={points}
            primaryLabel={primaryLabel}
            secondaryLabel={secondaryLabel}
            format={format}
            isLoading={isLoading}
            isError={isError}
            emptyLabel={adminText("No bookings recorded for this period.")}
          />
        </Suspense>
      </CardContent>
    </Card>
  )
}
