
import { useAdminLocale as useAdminTextLocale } from '@/features/services/i18n'
/**
 * src/features/dashboard/components/PlatformGrowthCard.tsx
 * ------------------------------------------------------------------
 * "Platform Growth & Onboarding" — the widget that replaced the large booking
 * throughput chart on the Home dashboard.
 *
 * It compares the two sign-up streams the platform actually tracks — new patient
 * registrations and new provider applications — over the selected window, and
 * shows each stream's change against the immediately preceding window of equal
 * length.
 *
 * DATA GAP (reported, never fabricated): the API exposes no per-period time
 * series for registrations, so this card presents the real range TOTALS from
 * `/reports/overview` (`people.newPatients` / `people.newProviders`) behind the
 * `reports` permission. No value here is mocked or hardcoded.
 */

import { BarChart3 } from "lucide-react";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { formatNumber } from "@/lib/format";
import { cn } from "@/lib/utils";

import { DeltaPill } from "./DeltaPill";
import type { TrendRangeOption } from "./TrendChartCard";

/** One sign-up stream in the growth comparison. */
export interface GrowthMetric {
  id: "patients" | "providers";
  label: string;
  value: number;
  /** The same metric over the previous window, or `null` when unknown. */
  previous: number | null;
  /** Fractional change vs the previous window, or `null` when it cannot be shown. */
  delta: number | null;
}

interface PlatformGrowthCardProps {
  title?: string;
  description?: string;
  metrics: GrowthMetric[];
  rangeDays: number;
  ranges: TrendRangeOption[];
  onRangeChange: (days: number) => void;
  /** The role may read the finance reports that back these totals. */
  canViewReports: boolean;
  isLoading?: boolean;
  isError?: boolean;
  className?: string;
}

/** Each stream keeps the colour it uses in the console's other charts. */
const BAR_COLOR: Record<GrowthMetric["id"], string> = {
  patients: "bg-chart-1",
  providers: "bg-chart-3",
};

const DOT_COLOR: Record<GrowthMetric["id"], string> = {
  patients: "bg-chart-1",
  providers: "bg-chart-3",
};

interface GrowthComparisonProps {
  current: number;
  previous: number | null;
  delta: number | null;
  context: string;
}

function GrowthComparison({
  current,
  previous,
  delta,
  context,
}: GrowthComparisonProps) {
  const { text: adminText } = useAdminTextLocale()

  if (previous === null) {
    return (
      <span className="inline-flex items-center rounded-full border border-info-foreground/25 bg-info px-2 py-1 text-[10px] font-semibold leading-none text-info-foreground">{adminText("No previous-period data")}</span>
    );
  }

  if (previous === 0) {
    const label = current > 0 ? "New" : "No activity";
    const tone =
      current > 0
        ? "border-success-foreground/25 bg-success text-success-foreground"
        : "border-border bg-muted text-muted-foreground";

    return (
      <span
        className={cn(
          "inline-flex items-center rounded-full border px-2 py-1 text-[10px] font-semibold leading-none",
          tone,
        )}
      >
        {adminText(label)}
      </span>
    );
  }

  return (
    <DeltaPill
      delta={delta ?? (current - previous) / previous}
      context={context}
      className="px-2 py-1 text-[10px]"
    />
  );
}

export function PlatformGrowthCard({
  title = "Platform Growth & Onboarding",
  description,
  metrics,
  rangeDays,
  ranges,
  onRangeChange,
  canViewReports,
  isLoading = false,
  isError = false,
  className,
}: PlatformGrowthCardProps) {
  const { text: adminText } = useAdminTextLocale()

  const total = metrics.reduce((sum, metric) => sum + metric.value, 0);
  const previousTotal = metrics.reduce(
    (sum, metric) => sum + (metric.previous ?? 0),
    0,
  );
  const hasPreviousTotal =
    metrics.length > 0 && metrics.every((metric) => metric.previous !== null);
  const totalDelta =
    hasPreviousTotal && previousTotal > 0
      ? (total - previousTotal) / previousTotal
      : null;
  const peak = metrics.reduce((max, metric) => Math.max(max, metric.value, metric.previous ?? 0), 0);
  const noActivityInEitherPeriod =
    hasPreviousTotal && previousTotal === 0 && total === 0;

  return (
    <Card className={cn("flex flex-col rounded-2xl", className)}>
      <CardHeader className="pb-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <CardTitle className="text-[15px]">{adminText(title)}</CardTitle>
            <p className="mt-1 text-xs text-muted-foreground">
              {description ??
                adminText("New patients and providers joining over the last {days} days", {days:rangeDays})}
            </p>
          </div>

          {canViewReports && (
            <Select
              value={String(rangeDays)}
              onValueChange={(value) => onRangeChange(Number(value))}
            >
              <SelectTrigger
                className="h-9 w-[128px] rounded-full text-xs"
                aria-label={adminText("Time range")}
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent align="end">
                {ranges.map((range) => (
                  <SelectItem
                    key={range.days}
                    value={String(range.days)}
                    className="text-xs"
                  >
                    {adminText(range.label)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        </div>

        <div className="mt-4 flex flex-wrap items-end justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">{adminText("Total registrations")}</p>
            <div className="mt-1 flex flex-wrap items-end gap-2">
              <span className="text-3xl font-semibold leading-none tracking-tight tabular-nums">
                {canViewReports && !isLoading && !isError ? formatNumber(total) : "—"}
              </span>
              {canViewReports && !isLoading && !isError && (
                <GrowthComparison
                  current={total}
                  previous={hasPreviousTotal ? previousTotal : null}
                  delta={totalDelta}
                  context={adminText("vs previous {days} days", {days:rangeDays})}
                />
              )}
            </div>
          </div>

          <ul className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-muted-foreground">
            {metrics.map((metric) => (
              <li key={metric.id} className="flex items-center gap-1.5">
                <span
                  aria-hidden="true"
                  className={cn("h-2 w-2 rounded-full", DOT_COLOR[metric.id])}
                />
                {adminText(metric.label)}
              </li>
            ))}
          </ul>
        </div>
      </CardHeader>

      <CardContent className="flex flex-1 flex-col justify-center">
        {!canViewReports && (
          <div className="grid min-h-[200px] place-items-center rounded-xl border border-dashed border-border px-6 text-center">
            <div className="flex flex-col items-center gap-2">
              <BarChart3
                aria-hidden="true"
                className="h-5 w-5 text-muted-foreground"
              />
              <p className="text-sm font-medium">{adminText("Reports access required")}</p>
              <p className="text-xs text-muted-foreground">{adminText("Ask an owner to grant the Reports permission to see platform growth.")}</p>
            </div>
          </div>
        )}

        {canViewReports && isLoading && (
          <div className="space-y-6" aria-hidden="true">
            {Array.from({ length: 2 }).map((_, index) => (
              <div key={index} className="space-y-2">
                <Skeleton className="h-4 w-40" />
                <Skeleton className="h-2.5 w-full rounded-full" />
              </div>
            ))}
          </div>
        )}

        {canViewReports && !isLoading && isError && (
          <p className="rounded-xl border border-destructive/30 bg-destructive/10 px-3 py-3 text-xs text-destructive">{adminText("Could not load the platform growth data.")}</p>
        )}

        {canViewReports && !isLoading && !isError && peak === 0 && (
          <div className="grid min-h-[150px] place-items-center rounded-xl border border-dashed border-border bg-muted/30 px-4 text-center">
            <div>
              <p className="text-sm font-medium text-foreground">
                {noActivityInEitherPeriod
                  ? adminText("No registrations in either period.")
                  : adminText("No new registrations in this period.")}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                {noActivityInEitherPeriod
                  ? adminText("There is no previous-period activity to compare.")
                  : adminText("Choose another time range to review registration activity.")}
              </p>
            </div>
          </div>
        )}

        {canViewReports && !isLoading && !isError && peak > 0 && (
          <ul className="space-y-3" aria-label={adminText("Platform Growth & Onboarding")}>
            <li className="flex flex-wrap gap-4 text-xs text-muted-foreground"><span>● {adminText("Current period")}</span><span>◌ {adminText("Previous period")}</span></li>
            {metrics.map((metric) => {
              const width = (metric.value / peak) * 100;
              return (
                <li
                  key={metric.id}
                  className="rounded-xl border border-border bg-muted/20 p-3"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <span className="flex min-w-0 items-center gap-2 text-sm font-medium">
                      <span
                        aria-hidden="true"
                        className={cn(
                          "h-2 w-2 rounded-full",
                          DOT_COLOR[metric.id],
                        )}
                      />
                      <span className="min-w-0">{adminText(metric.label)}</span>
                    </span>
                    <span className="flex shrink-0 flex-wrap items-center justify-end gap-2">
                      <span className="text-lg font-semibold leading-none tabular-nums text-foreground">
                        {formatNumber(metric.value)}
                      </span>
                      {!isLoading && !isError && (
                        <GrowthComparison
                          current={metric.value}
                          previous={metric.previous}
                          delta={metric.delta}
                          context={adminText("vs previous {days} days", {days:rangeDays})}
                        />
                      )}
                    </span>
                  </div>

                  <div
                    className="mt-3 h-2.5 w-full overflow-hidden rounded-full bg-background ring-1 ring-inset ring-border/70"
                    role="img"
                    aria-label={adminText("{label}: {count} registrations", {label:adminText(metric.label),count:formatNumber(metric.value)})}
                    title={adminText("{label}: {count} registrations", {label:adminText(metric.label),count:formatNumber(metric.value)})}
                  >
                    <span
                      className={cn(
                        "block h-full rounded-full transition-[width] duration-500 motion-reduce:transition-none",
                        BAR_COLOR[metric.id],
                      )}
                      style={{ width: `${width}%` }}
                    />
                  </div>

                  {metric.previous !== null && <div className="mt-1 h-2 overflow-hidden rounded-full bg-muted" role="img" aria-label={`${adminText("Previously")}: ${formatNumber(metric.previous)}`}><span className="block h-full rounded-full bg-muted-foreground/50" style={{width:`${metric.previous / peak * 100}%`}} /></div>}
                  <p className="mt-1.5 text-xs text-muted-foreground">
                    {metric.previous !== null
                      ? adminText("{count} in the previous {days} days", {count:formatNumber(metric.previous),days:rangeDays})
                      : adminText("Previous-period data is unavailable")}
                  </p>
                </li>
              );
            })}
          </ul>
        )}

        {/* Text alternative for the bars (WCAG 1.1.1) */}
        {canViewReports && !isLoading && !isError && <ul className="sr-only">
          {metrics.map((metric) => (
            <li key={metric.id}>
              {adminText(metric.label)}: {formatNumber(metric.value)}
              {metric.previous !== null &&
                ` · ${adminText("Previously")}: ${formatNumber(metric.previous)}`}
            </li>
          ))}
        </ul>}
      </CardContent>
    </Card>
  );
}
