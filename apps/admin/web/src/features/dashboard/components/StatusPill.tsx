/**
 * src/features/dashboard/components/StatusPill.tsx
 * ------------------------------------------------------------------
 * Gradient-free status pill driven by the single `statusTone()` vocabulary in
 * src/types/enums.ts, so a lifecycle value always renders the same tone.
 *
 * Colour note: colors.css has no `--info` token (see the final report), so the
 * `info` tone borrows `--accent` and the `progress` tone borrows `--primary`.
 * Every class below is a token utility — no literal colour anywhere.
 */

import { useAdminLocale } from '@/features/services/i18n'
import { cn } from '@/lib/utils'
import { formatEnumLabel } from '@/lib/format'
import type { StatusTone } from '@/types/enums'
import { statusTone } from '@/types/enums'

/** tone → token utilities. Text always pairs a label with the colour (never colour alone). */
const TONE_CLASSES: Record<StatusTone, string> = {
  neutral: 'border-border bg-muted text-muted-foreground',
  info: 'border-accent/50 bg-accent/20 text-secondary-foreground',
  progress: 'border-primary/30 bg-primary/15 text-secondary-foreground',
  success: 'border-success bg-success text-success-foreground',
  warning: 'border-warning bg-warning text-warning-foreground',
  danger: 'border-destructive/30 bg-destructive/10 text-destructive',
}

interface StatusPillProps {
  /** The raw lifecycle value, e.g. `under_review`. */
  value: string
  /** Override the derived label. */
  label?: string
  /** Override the derived tone (for values outside the shared vocabulary). */
  tone?: StatusTone
  className?: string
}

export function StatusPill({ value, label, tone, className }: StatusPillProps) {
  const {text}=useAdminLocale()
  const resolved = tone ?? statusTone(value)

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-0.5 text-xs font-semibold',
        TONE_CLASSES[resolved],
        className,
      )}
    >
      <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-current opacity-70" />
      {label ? text(label) : formatEnumLabel(value)}
    </span>
  )
}
