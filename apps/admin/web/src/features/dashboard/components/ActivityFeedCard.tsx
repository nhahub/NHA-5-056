
import { useAdminLocale as useAdminTextLocale } from '@/features/services/i18n'
/**
 * src/features/dashboard/components/ActivityFeedCard.tsx
 * ------------------------------------------------------------------
 * "Recent Platform Activity" — the latest entries from the real audit log the
 * dashboard already exposes (`operations.latest`). Nothing is invented: each row
 * shows what happened, who did it (with their role identity colour) and when.
 *
 * The icon is derived from the action/target keywords so the feed scans quickly;
 * when a value is unknown the row simply omits it.
 */

import { Link } from 'react-router'
import { ROUTES } from '@/routes/paths'
import {
  Activity,
  BadgeCheck,
  CalendarClock,
  CalendarDays,
  CreditCard,
  FileText,
  ShieldCheck,
  type LucideIcon,
} from 'lucide-react'

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { formatDate, formatRelativeTime } from '@/lib/format'
import { getRoleChipClasses } from '@/lib/roleIdentity'
import { cn } from '@/lib/utils'
import { ROLE_LABELS, type StaffRole } from '@/types/enums'

/** One audit-log entry, shaped for display. */
export interface ActivityItem {
  id: string
  /** Human label, e.g. "Provider application approved". */
  label: string
  targetModel: string | null
  actorName: string | null
  actorRole: StaffRole | null
  createdAt: string
}

interface ActivityFeedCardProps {
  title?: string
  description?: string
  items: ActivityItem[]
  isLoading?: boolean
  isError?: boolean
  emptyLabel?: string
  className?: string
  showAuditLink?: boolean
}

/** Pick a representative icon from the action/target keywords. */
function iconFor(item: ActivityItem): LucideIcon {
  const haystack = `${item.label} ${item.targetModel ?? ''}`.toLowerCase()
  if (haystack.includes('verif')) return ShieldCheck
  if (haystack.includes('patient')) return Activity
  if (haystack.includes('applicat') || haystack.includes('provider')) return FileText
  if (haystack.includes('approv')) return BadgeCheck
  if (haystack.includes('assess') || haystack.includes('interview') || haystack.includes('exam'))
    return CalendarClock
  if (haystack.includes('booking') || haystack.includes('order')) return CalendarDays
  if (haystack.includes('top') || haystack.includes('payment') || haystack.includes('invoice'))
    return CreditCard
  return Activity
}

export function ActivityFeedCard({
  title = 'Recent Platform Activity',
  description = 'The latest actions recorded across the console',
  items,
  isLoading = false,
  isError = false,
  emptyLabel = 'No activity has been recorded yet.',
  className,
  showAuditLink = false,
}: ActivityFeedCardProps) {
  const { text: adminText } = useAdminTextLocale()

  return (
    <Card className={cn('flex flex-col rounded-2xl', className)}>
      <CardHeader className="pb-4">
        <div className="flex items-center justify-between gap-2"><CardTitle className="text-[15px]">{adminText(title)}</CardTitle>{showAuditLink&&<Link to={ROUTES.auditLogs} className="text-xs text-primary hover:underline">{adminText("Audit Logs")}</Link>}</div>
        <p className="mt-1 text-xs text-muted-foreground">{adminText(description)}</p>
      </CardHeader>

      <CardContent className="flex-1">
        {isLoading && (
          <div className="space-y-2" aria-hidden="true">
            {Array.from({ length: 5 }).map((_, index) => (
              <Skeleton key={index} className="h-14 rounded-xl" />
            ))}
          </div>
        )}

        {!isLoading && isError && (
          <p className="rounded-xl border border-destructive/30 bg-destructive/10 px-3 py-3 text-xs text-destructive">{adminText("Could not load recent activity.")}</p>
        )}

        {!isLoading && !isError && items.length === 0 && (
          <p className="grid min-h-[64px] place-items-center rounded-xl border border-dashed border-border text-sm text-muted-foreground">
            {adminText(emptyLabel)}
          </p>
        )}

        {!isLoading && !isError && items.length > 0 && (
          <ul className="space-y-2">
            {items.map((item) => {
              const Icon = iconFor(item)
              return (
                <li
                  key={item.id}
                  className="flex items-start gap-3 rounded-xl border border-border bg-muted/40 px-3 py-2"
                >
                  <span className="grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-secondary text-secondary-foreground">
                    <Icon aria-hidden="true" className="h-4 w-4" />
                  </span>

                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{adminText(item.label)}</p>
                    <p className="mt-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-1 text-[11px] text-muted-foreground">
                      {item.actorName && <span className="truncate">{item.actorName}</span>}
                      {item.actorRole && (
                        <span
                          className={cn(
                            'rounded-full border px-1.5 py-0.5 text-[10px] font-medium leading-none',
                            getRoleChipClasses(item.actorRole),
                          )}
                        >
                          {adminText(ROLE_LABELS[item.actorRole])}
                        </span>
                      )}
                      {item.targetModel && <span className="truncate">· {adminText(item.targetModel)}</span>}
                    </p>
                  </div>

                  <time
                    dateTime={item.createdAt}
                    title={formatDate(item.createdAt)}
                    className="shrink-0 text-[11px] tabular-nums text-muted-foreground"
                  >
                    {formatRelativeTime(item.createdAt)}
                  </time>
                </li>
              )
            })}
          </ul>
        )}
      </CardContent>
    </Card>
  )
}
