
import { useAdminLocale as useAdminTextLocale } from '@/features/services/i18n'
/**
 * src/features/dashboard/components/HeroGreeting.tsx
 * ------------------------------------------------------------------
 * The dark banner at the top of Home: a refined serif greeting, a muted
 * subtitle, the "Open Dashboard" call to action and a stack of translucent
 * glass cards previewing the next real items on the schedule.
 *
 * The banner is dark in BOTH themes (see styles/dashboard-tokens.css, which only
 * aliases existing tokens — no new colour values).
 */

import { AlertCircle, ArrowRight, CalendarClock, Stethoscope, UserCheck } from 'lucide-react'
import { Link } from 'react-router'

import { Skeleton } from '@/components/ui/skeleton'
import { ROUTES } from '@/routes/paths'
import { cn } from '@/lib/utils'

export type HeroPreviewKind = 'interview' | 'exam'

export interface HeroPreviewItem {
  id: string
  kind: HeroPreviewKind
  title: string
  meta: string
  /** Pre-formatted time label, e.g. "14:30". */
  timeLabel: string
  /** Pre-formatted day label, e.g. "Today" / "Mon 30 Nov". */
  dayLabel: string
}

interface HeroGreetingProps {
  name: string
  roleLabel: string
  subtitle: string
  previews: HeroPreviewItem[]
  isLoading?: boolean
  /** The schedule query failed — show a real error state, never a fake empty one. */
  isError?: boolean
  className?: string
}

const KIND_ICON = {
  interview: UserCheck,
  exam: Stethoscope,
} as const

/** Time-of-day greeting (local clock). */
function greetingForHour(hour: number): string {
  if (hour < 5) return 'Good night'
  if (hour < 12) return 'Good morning'
  if (hour < 17) return 'Good afternoon'
  return 'Good evening'
}

export function HeroGreeting({
  name,
  roleLabel,
  subtitle,
  previews,
  isLoading = false,
  isError = false,
  className,
}: HeroGreetingProps) {
  const { text: adminText } = useAdminTextLocale()

  const greeting = greetingForHour(new Date().getHours())

  return (
    <section
      aria-labelledby="home-hero-heading"
      className={cn(
        'relative overflow-hidden bg-[var(--hero-bg)] text-[var(--hero-fg)]',
        className,
      )}
    >
      {/* Soft depth layers — token colour-mixes only. */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 -end-16 h-72 w-72 rounded-full bg-[var(--glass)] blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-32 start-1/4 h-72 w-72 rounded-full bg-[var(--accent)] opacity-15 blur-3xl"
      />
      {/* Bottom seam: blends the dark hero into the page background so the
          overview cards below read as one continuous surface (§3.3). */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-28 bg-[linear-gradient(to_bottom,transparent,var(--background))]"
      />

      <div className="relative mx-auto grid max-w-[1400px] gap-10 px-4 pb-20 pt-28 sm:px-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,0.85fr)] lg:items-center lg:gap-14 lg:px-8 lg:pb-28 lg:pt-36">
        <div>
          <p className="inline-flex items-center gap-2 rounded-full border border-[var(--hero-border)] px-3 py-1 text-[11px] font-medium uppercase tracking-[0.14em] text-[var(--hero-muted)]">
            {roleLabel}{" " + adminText("workspace")}</p>

          <h1
            id="home-hero-heading"
            className="mt-5 font-serif text-4xl leading-[1.08] tracking-tight sm:text-5xl lg:text-[3.4rem]"
          >
            {greeting},{' '}
            <span className="italic text-[var(--hero-fg)]">{name}</span>
          </h1>

          <p className="mt-4 max-w-xl text-sm leading-relaxed text-[var(--hero-muted)] sm:text-base">
            {subtitle}
          </p>

          <div className="mt-8 flex flex-wrap items-center gap-3">
            <Link
              to={ROUTES.dashboard}
              viewTransition
              className="inline-flex items-center gap-2 rounded-full bg-[linear-gradient(120deg,var(--primary-hover),var(--primary)_55%,var(--accent))] px-5 py-2.5 text-sm font-semibold text-primary-foreground shadow-sm transition-transform duration-200 hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--hero-fg)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--hero-bg)] motion-reduce:transition-none"
            >{adminText("Open Dashboard")}<ArrowRight aria-hidden="true" className="h-4 w-4" />
            </Link>
            <Link
              to={ROUTES.bookings}
              viewTransition
              className="inline-flex items-center gap-2 rounded-full border border-[var(--hero-border)] px-5 py-2.5 text-sm font-semibold text-[var(--hero-fg)] transition-colors duration-200 hover:bg-[var(--glass)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--hero-fg)] motion-reduce:transition-none"
            >{adminText("Review bookings")}</Link>
          </div>
        </div>

        {/* Glass preview stack */}
        <div className="relative">
          <div
            aria-hidden="true"
            className="absolute inset-x-4 top-4 h-full rounded-3xl border border-[var(--glass-border)] bg-[var(--glass)]"
          />
          <div
            aria-hidden="true"
            className="absolute inset-x-2 top-2 h-full rounded-3xl border border-[var(--glass-border)] bg-[var(--glass)]"
          />

          <div className="relative space-y-3">
            <h2 className="text-xs font-medium uppercase tracking-[0.14em] text-[var(--hero-muted)]">{adminText("Up next")}</h2>

            {isLoading &&
              Array.from({ length: 3 }).map((_, index) => (
                <Skeleton key={index} className="h-[74px] rounded-2xl bg-[var(--glass-strong)]" />
              ))}

            {!isLoading && isError && (
              <div
                role="status"
                className="flex items-center gap-2 rounded-2xl border border-destructive/40 bg-destructive/10 p-4 text-sm text-destructive backdrop-blur-md"
              >
                <AlertCircle aria-hidden="true" className="h-4 w-4 shrink-0" />{adminText("Could not load the schedule.")}</div>
            )}

            {!isLoading && !isError && previews.length === 0 && (
              <div className="rounded-2xl border border-[var(--glass-border)] bg-[var(--glass)] p-4 text-sm text-[var(--hero-muted)] backdrop-blur-md">{adminText("Nothing scheduled in the next 7 days.")}</div>
            )}

            {!isLoading &&
              !isError &&
              previews.map((preview) => {
                const Icon = KIND_ICON[preview.kind]
                return (
                  <article
                    key={preview.id}
                    className="flex items-center gap-3 rounded-2xl border border-[var(--glass-border)] bg-[var(--glass)] p-4 backdrop-blur-md transition-transform duration-200 hover:-translate-y-0.5 motion-reduce:transition-none"
                  >
                    <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[var(--glass-strong)] text-[var(--hero-fg)]">
                      <Icon aria-hidden="true" className="h-5 w-5" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-[var(--hero-fg)]">
                        {preview.title}
                      </p>
                      <p className="truncate text-xs text-[var(--hero-muted)]">{preview.meta}</p>
                    </div>
                    <div className="shrink-0 text-end">
                      <p className="text-sm font-semibold tabular-nums text-[var(--hero-fg)]">
                        {preview.timeLabel}
                      </p>
                      <p className="text-[11px] text-[var(--hero-muted)]">{preview.dayLabel}</p>
                    </div>
                  </article>
                )
              })}

            {!isLoading && !isError && previews.length > 0 && (
              <p className="flex items-center gap-2 pt-1 text-xs text-[var(--hero-muted)]">
                <CalendarClock aria-hidden="true" className="h-3.5 w-3.5" />{adminText("Next 7 days of interviews and exams")}</p>
            )}
          </div>
        </div>
      </div>
    </section>
  )
}
