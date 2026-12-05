
import { useAdminLocale as useAdminTextLocale } from '@/features/services/i18n'
/**
 * src/features/dashboard/components/QuickActionsCard.tsx
 * ------------------------------------------------------------------
 * The vivid gradient card from the reference. The console has no assistant, so
 * this is the "quick actions" surface the brief allows: the question plus three
 * chips that deep-link into the real modules.
 */

import { ArrowUpRight } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { Link } from 'react-router'

import { cn } from '@/lib/utils'

export interface QuickAction {
  id: string
  label: string
  description: string
  href: string
  icon: LucideIcon
}

interface QuickActionsCardProps {
  question: string
  hint?: string
  actions: QuickAction[]
  className?: string
}

export function QuickActionsCard({ question, hint, actions, className }: QuickActionsCardProps) {
  const { text: adminText } = useAdminTextLocale()

  return (
    <section
      aria-label={adminText("Quick actions")}
      className={cn(
        'relative overflow-hidden rounded-2xl bg-[linear-gradient(135deg,var(--primary-hover),var(--primary)_45%,var(--accent))] p-5 text-primary-foreground shadow-sm',
        className,
      )}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -end-10 -top-10 h-32 w-32 rounded-full bg-[var(--glass-strong)] blur-2xl"
      />

      <div className="relative">
        <p className="font-serif text-xl leading-snug">{question}</p>
        {hint && <p className="mt-1.5 text-xs text-primary-foreground/80">{hint}</p>}

        <ul className="mt-5 space-y-2">
          {actions.map((action) => {
            const Icon = action.icon
            return (
              <li key={action.id}>
                <Link
                  to={action.href}
                  className="group flex items-center gap-3 rounded-2xl bg-background/95 px-3.5 py-2.5 text-foreground shadow-sm transition-transform duration-200 hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 motion-reduce:transition-none"
                >
                  <span className="grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-secondary text-secondary-foreground">
                    <Icon aria-hidden="true" className="h-4 w-4" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold">{adminText(action.label)}</span>
                    <span className="block truncate text-[11px] text-muted-foreground">
                      {adminText(action.description)}
                    </span>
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
      </div>
    </section>
  )
}
