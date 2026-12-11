/**
 * src/features/dashboard/components/home/HeroSpotlight.tsx
 * ------------------------------------------------------------------
 * The frosted card on the Home sky: how the last seven days of visits ended
 * (completed ÷ closed), with a live note underneath — visits in progress now,
 * or the ones that ran past their time.
 *
 * Two translucent sheets peek out above it so the card reads as the top of a
 * stack: the one decorative flourish of the page. Colours come from the
 * --home-glass-* tokens (ink on near-white glass in light mode, white on
 * smoked glass in dark mode) so the text always clears WCAG AA.
 */

import { Activity, AlertTriangle } from 'lucide-react'

import { useAdminLocale } from '@/features/services/i18n'
import { cn } from '@/lib/utils'

import type { SpotlightModel } from '../../hooks/useHomeData'
import { formatShare } from '../../lib/display'
import { Placeholder } from '../shared/Placeholder'

interface HeroSpotlightProps {
  spotlight: SpotlightModel | null
  isLoading: boolean
  className?: string
}

export function HeroSpotlight({ spotlight, isLoading, className }: HeroSpotlightProps) {
  const { locale } = useAdminLocale()

  if (!isLoading && !spotlight) return null

  const share = spotlight?.share ?? null
  const NoteIcon = spotlight?.note.tone === 'alert' ? AlertTriangle : Activity

  return (
    <div className={cn('relative w-full max-w-[25rem] pt-5', className)}>
      <div
        aria-hidden="true"
        className="absolute inset-x-9 top-0 h-24 rounded-[1.75rem] border border-[var(--home-glass-border)] bg-[var(--home-glass)] opacity-70 backdrop-blur-sm"
      />
      <div
        aria-hidden="true"
        className="absolute inset-x-4 top-2.5 h-24 rounded-[1.75rem] border border-[var(--home-glass-border)] bg-[var(--home-glass)] backdrop-blur-sm"
      />

      <article
        aria-labelledby="spotlight-title"
        className="relative rounded-[1.75rem] border border-[var(--home-glass-border)] bg-[var(--home-glass-strong)] p-5 text-[var(--home-glass-fg)] shadow-[0_28px_56px_-30px_rgb(7_32_39/0.7)] backdrop-blur-xl sm:p-6"
      >
        {isLoading || !spotlight ? (
          <div className="space-y-4" aria-hidden="true">
            <Placeholder className="h-4 w-32 rounded-md bg-[var(--home-glass-track)]" />
            <Placeholder className="mx-auto h-10 w-40 rounded-lg bg-[var(--home-glass-track)]" />
            <Placeholder className="h-2 w-full rounded-full bg-[var(--home-glass-track)]" />
          </div>
        ) : (
          <>
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 id="spotlight-title" className="text-sm font-semibold">
                  {spotlight.title}
                </h2>
                <p className="mt-0.5 text-xs text-[var(--home-glass-muted)]">{spotlight.period}</p>
              </div>
              <p className="text-[1.75rem] font-semibold leading-none tracking-tight tabular-nums">
                {share === null ? '—' : formatShare(share, locale)}
              </p>
            </div>

            <p className="mt-6 text-center tabular-nums">
              <span className="text-[2.5rem] font-semibold leading-none tracking-[-0.03em]">{spotlight.done}</span>
              <span className="ms-1.5 text-2xl font-medium text-[var(--home-glass-muted)]">/ {spotlight.closed}</span>
            </p>
            <p className="mt-2 text-center text-xs text-[var(--home-glass-muted)]">{spotlight.caption}</p>

            <div
              role="progressbar"
              aria-label={spotlight.title}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={share === null ? undefined : Math.round(share * 100)}
              className="mt-5 h-1.5 overflow-hidden rounded-full bg-[var(--home-glass-track)]"
            >
              <div
                className="h-full rounded-full bg-[var(--home-glass-fill)]"
                style={{ width: `${Math.round((share ?? 0) * 100)}%` }}
              />
            </div>

            <p className="mt-5 flex justify-center">
              <span
                className={cn(
                  'inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium',
                  spotlight.note.tone === 'alert'
                    ? 'bg-warning text-warning-foreground'
                    : 'bg-[var(--home-glass-chip)] text-[var(--home-glass-fg)]',
                )}
              >
                <NoteIcon aria-hidden="true" className="h-3.5 w-3.5" />
                {spotlight.note.text}
              </span>
            </p>
          </>
        )}
      </article>
    </div>
  )
}
