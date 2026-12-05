
import { useAdminLocale as useAdminTextLocale } from '@/features/services/i18n'
/**
 * src/features/dashboard/components/VerificationOverviewCard.tsx
 * ------------------------------------------------------------------
 * "Verification & Onboarding Overview" — a compact, clickable view of the two
 * review pipelines the platform runs:
 *
 *   · Provider applications (submitted → under review → interview → approved/rejected)
 *   · Patient identity verifications (pending → verified/rejected)
 *
 * Every stage is a real dashboard count and every tile deep-links into the
 * matching filtered page, so the card is a working launch pad rather than a
 * read-only summary. Tones reuse the console-wide `StatusTone` vocabulary, so a
 * stage reads the same colour here as it does in the tables.
 */

import {
  CalendarClock,
  CheckCircle2,
  CircleX,
  Clock3,
  Send,
  ShieldCheck,
  type LucideIcon,
} from "lucide-react";
import { Link } from "react-router";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { formatNumber } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { StatusTone } from "@/types/enums";

/** One stage of a review pipeline. */
export interface PipelineStage {
  id: string;
  label: string;
  count: number;
  /** Filtered destination for this stage. */
  href: string;
  tone: StatusTone;
}

export interface PipelineGroup {
  id: "applications" | "verifications";
  title: string;
  description: string;
  /** Total across every stage (drives the proportion bar). */
  total: number;
  stages: PipelineStage[];
}

interface VerificationOverviewCardProps {
  title?: string;
  description?: string;
  groups: PipelineGroup[];
  isLoading?: boolean;
  isError?: boolean;
  className?: string;
}

/** High-contrast semantic segment colors, using the theme's foreground tokens. */
const SEGMENT_COLOR: Record<StatusTone, string> = {
  neutral: "bg-muted-foreground",
  info: "bg-info-foreground",
  progress: "bg-chart-2",
  success: "bg-success-foreground",
  warning: "bg-warning-foreground",
  danger: "bg-destructive",
};

/** Subtle status-specific surfaces; numbers stay on the main foreground. */
const STAGE_SURFACE: Record<StatusTone, string> = {
  neutral: "border-border bg-muted/50",
  info: "border-info-foreground/25 bg-info",
  progress: "border-chart-2/30 bg-chart-2/10",
  success: "border-success-foreground/25 bg-success",
  warning: "border-warning-foreground/25 bg-warning",
  danger: "border-destructive/25 bg-destructive/10",
};

const STAGE_ACCENT: Record<StatusTone, string> = {
  neutral: "text-muted-foreground",
  info: "text-info-foreground",
  progress: "text-chart-2",
  success: "text-success-foreground",
  warning: "text-warning-foreground",
  danger: "text-destructive",
};

const STAGE_ICON: Record<string, LucideIcon> = {
  submitted: Send,
  under_review: Clock3,
  interview_required: CalendarClock,
  approved: CheckCircle2,
  rejected: CircleX,
  pending: Clock3,
  verified: ShieldCheck,
};

export function VerificationOverviewCard({
  title = "Verification & Onboarding",
  description = "Every review queue, with the numbers behind it",
  groups,
  isLoading = false,
  isError = false,
  className,
}: VerificationOverviewCardProps) {
  const { text: adminText } = useAdminTextLocale()

  return (
    <Card className={cn("flex flex-col rounded-2xl", className)}>
      <CardHeader className="pb-4">
        <CardTitle className="text-[15px]">{adminText(title)}</CardTitle>
        <p className="mt-1 text-xs text-muted-foreground">{adminText(description)}</p>
      </CardHeader>

      <CardContent className="flex-1">
        {isLoading && (
          <div className="space-y-6" aria-hidden="true">
            {Array.from({ length: 2 }).map((_, index) => (
              <div key={index} className="space-y-3">
                <Skeleton className="h-4 w-36" />
                <Skeleton className="h-1.5 w-full rounded-full" />
                <div className="grid grid-cols-3 gap-2">
                  {Array.from({ length: 3 }).map((_, cell) => (
                    <Skeleton key={cell} className="h-16 rounded-xl" />
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}

        {!isLoading && isError && (
          <p className="rounded-xl border border-destructive/30 bg-destructive/10 px-3 py-3 text-xs text-destructive">{adminText("Could not load the verification pipeline.")}</p>
        )}

        {!isLoading && !isError && groups.length === 0 && (
          <p className="grid min-h-[160px] place-items-center rounded-xl border border-dashed border-border text-sm text-muted-foreground">{adminText("No review queues are available for your role.")}</p>
        )}

        {!isLoading && !isError && groups.length > 0 && (
          <div className="space-y-6">
            {groups.map((group) => {
              const stageTotal = group.stages.reduce(
                (sum, stage) => sum + stage.count,
                0,
              );
              const isFiveStageGroup = group.stages.length === 5;

              return (
                <section key={group.id}>
                  <div className="flex items-baseline justify-between gap-2">
                    <h3 className="text-sm font-medium">{adminText(group.title)}</h3>
                    <span className="text-xs tabular-nums text-muted-foreground">
                      {formatNumber(stageTotal)}{" " + adminText("total")}</span>
                  </div>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    {adminText(group.description)}
                  </p>

                  {/* The denominator comes from the displayed stage counts. */}
                  {stageTotal > 0 ? (
                    <div
                      role="img"
                      aria-label={adminText("{label}: {count} total across statuses", {label:adminText(group.title), count:formatNumber(stageTotal)})}
                      className="mt-2 flex h-2.5 overflow-hidden rounded-full bg-muted ring-1 ring-inset ring-border/70"
                    >
                      {group.stages
                        .filter((stage) => stage.count > 0)
                        .map((stage) => (
                          <span
                            key={stage.id}
                            title={`${adminText(stage.label)}: ${formatNumber(stage.count)}`}
                            style={{
                              width: `${(stage.count / stageTotal) * 100}%`,
                            }}
                            className={cn(
                              "h-full shrink-0 rounded-full border-e border-card/80",
                              SEGMENT_COLOR[stage.tone],
                            )}
                          />
                        ))}
                    </div>
                  ) : (
                    <p className="mt-2 text-xs text-muted-foreground">{adminText("No records in this pipeline yet.")}</p>
                  )}

                  <ul
                    className={cn(
                      "mt-3 grid grid-cols-2 gap-2",
                      isFiveStageGroup ? "sm:grid-cols-6" : "sm:grid-cols-3",
                    )}
                  >
                    {group.stages.map((stage, index) => {
                      const Icon = STAGE_ICON[stage.id] ?? CheckCircle2;
                      const placement = isFiveStageGroup
                        ? cn(
                            "sm:col-span-2",
                            index === 3 && "sm:col-start-2",
                            index === 4 && "col-span-2 sm:col-start-4",
                          )
                        : cn("last:col-span-2 sm:last:col-span-1");

                      return (
                        <li key={stage.id} className={placement}>
                          <Link
                            to={stage.href}
                            className={cn(
                              "flex h-full min-h-[68px] flex-col justify-between gap-2 rounded-xl border px-3 py-2.5 transition-all hover:shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
                              STAGE_SURFACE[stage.tone],
                            )}
                          >
                            <span className="flex min-w-0 items-center gap-1.5">
                              <Icon
                                aria-hidden="true"
                                className={cn(
                                  "h-3.5 w-3.5 shrink-0",
                                  STAGE_ACCENT[stage.tone],
                                )}
                              />
                              <span className="truncate text-[11px] font-medium text-foreground/80">
                                {adminText(stage.label)}
                              </span>
                            </span>
                            <span className="text-lg font-semibold leading-none tabular-nums text-foreground">
                              {formatNumber(stage.count)}
                            </span>
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                </section>
              );
            })}

            <p className="flex items-center gap-2 text-xs text-muted-foreground">
              <CheckCircle2 aria-hidden="true" className="h-3.5 w-3.5" />{adminText("Select a stage to open its filtered queue.")}</p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
