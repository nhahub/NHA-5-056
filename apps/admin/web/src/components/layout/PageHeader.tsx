/**
 * src/components/layout/PageHeader.tsx
 * ------------------------------------------------------------------
 * The single, shared page header used by every Admin console page.
 *
 * One consistent pattern everywhere (based on the Provider Applications
 * header): a bold, tight-tracking title with an optional leading icon well, a
 * muted description and an optional trailing actions slot that stacks cleanly
 * on small screens instead of overlapping the title.
 *
 * Purely presentational — it owns no state and never fetches data.
 */

import { useAdminLocale } from '@/features/services/i18n'
import type { ReactNode } from 'react'
import type { LucideIcon } from 'lucide-react'

import { cn } from '@/lib/utils'

interface PageHeaderProps {
  title: string
  /** Muted supporting line under the title. */
  description?: ReactNode
  /** Optional leading icon, rendered inside a soft icon well. */
  icon?: LucideIcon
  /** Optional trailing controls (buttons, selects) aligned to the end. */
  actions?: ReactNode
  className?: string
}

export function PageHeader({
  title,
  description,
  icon: Icon,
  actions,
  className,
}: PageHeaderProps) {
  const { text: adminText } = useAdminLocale()
  return (
    <div
      className={cn(
        'flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between',
        className,
      )}
    >
      <div className="flex min-w-0 items-start gap-3">
        {Icon && (
          <span
            aria-hidden="true"
            className="mt-0.5 grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-secondary text-secondary-foreground"
          >
            <Icon className="h-5 w-5" />
          </span>
        )}
        <div className="min-w-0">
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">{adminText(title)}</h1>
          {description && (
            <p className="mt-1.5 max-w-2xl text-sm text-muted-foreground">{typeof description === "string" ? adminText(description) : description}</p>
          )}
        </div>
      </div>

      {actions && (
        <div className="flex shrink-0 flex-wrap items-center gap-2 sm:justify-end">{actions}</div>
      )}
    </div>
  )
}
