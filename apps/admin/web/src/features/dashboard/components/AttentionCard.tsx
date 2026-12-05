import { formatNumber } from '@/lib/format'

import { useAdminLocale as useAdminTextLocale } from '@/features/services/i18n'
/**
 * src/features/dashboard/components/AttentionCard.tsx
 * ------------------------------------------------------------------
 * The vivid gradient card that answers "What needs your attention today?".
 *
 * Unlike a plain shortcut list, every row is a REAL pending task derived from
 * the dashboard sections (pending applications, verifications, overdue
 * assessments, top-ups awaiting review, stale bookings), with its live count —
 * so the card highlights work that actually exists. Rows with nothing to do are
 * never fabricated: when the whole queue is clear the card says so.
 */

import { ArrowUpRight, CheckCircle2, type LucideIcon } from 'lucide-react'
import { Link } from 'react-router'

import { cn } from '@/lib/utils'

export type AttentionTone = 'warning' | 'danger' | 'info'

export interface AttentionTask {
  id: string
  label: string
  description: string
  count: number
  href: string
  icon: LucideIcon
  tone: AttentionTone
}

interface AttentionCardProps {
  question: string
  hint?: string
  tasks: AttentionTask[]
  /** True while the underlying dashboard query is still loading. */
  isLoading?: boolean
  isError?: boolean
  className?: string
}

const TONE_BADGE: Record<AttentionTone, string> = {
  warning: 'bg-warning text-warning-foreground',
  danger: 'bg-destructive text-destructive-foreground',
  info: 'bg-info text-info-foreground',
}

export function AttentionCard({
  question,
  hint,
  tasks,
  isLoading = false,
  isError = false,
  className,
}: AttentionCardProps) {
  const { text: adminText } = useAdminTextLocale()

  return (
    <section
      aria-label={adminText("What needs your attention today")}
      className={cn(
        'rounded-2xl border border-border bg-card p-4 text-card-foreground shadow-sm',
        className,
      )}
    >


      <div className="relative">
        <p className="font-semibold text-base leading-snug">{question}</p>
        {hint && <p className="mt-1.5 text-xs text-muted-foreground">{hint}</p>}

        {isLoading && (
          <div className="mt-3 space-y-2" aria-hidden="true">
            {Array.from({ length: 3 }).map((_, index) => (
              <div key={index} className="h-14 animate-pulse rounded-2xl bg-background/40" />
            ))}
          </div>
        )}

        {!isLoading && isError && <p role="alert" className="mt-3 text-sm text-destructive">{adminText("Could not load review queues.")}</p>}
        {!isLoading && !isError && tasks.length === 0 && (
          <div className="mt-3 flex items-center gap-3 rounded-2xl bg-muted/40 border border-border px-4 py-3.5 text-foreground shadow-sm">
            <span className="grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-success text-success-foreground">
              <CheckCircle2 aria-hidden="true" className="h-4 w-4" />
            </span>
            <p className="text-sm font-medium">{adminText("You're all caught up — nothing needs review.")}</p>
          </div>
        )}

        {!isLoading && tasks.length > 0 && (
          <ul className="mt-3 space-y-2">
            {tasks.map((task) => {
              const Icon = task.icon
              return (
                <li key={task.id}>
                  <Link
                    to={task.href}
                    className="group flex items-center gap-3 rounded-2xl bg-muted/40 border border-border px-3.5 py-2.5 text-foreground shadow-sm transition-transform duration-200 hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 motion-reduce:transition-none"
                  >
                    <span className="grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-secondary text-secondary-foreground">
                      <Icon aria-hidden="true" className="h-4 w-4" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold">{adminText(task.label)}</span>
                      <span className="block truncate text-[11px] text-muted-foreground">
                        {adminText(task.description)}
                      </span>
                    </span>
                    <span
                      className={cn(
                        'grid h-6 min-w-6 shrink-0 place-items-center rounded-full px-1.5 text-[11px] font-semibold tabular-nums',
                        TONE_BADGE[task.tone],
                      )}
                    >
                      {formatNumber(task.count)}
                    </span>
                    <ArrowUpRight
                      aria-hidden="true"
                      className="h-4 w-4 shrink-0 text-muted-foreground transition-transform duration-200 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 motion-reduce:transition-none rtl:group-hover:-translate-x-0.5"
                    />
                  </Link>
                </li>
              )
            })}
          </ul>
        )}
      </div>
    </section>
  )
}
