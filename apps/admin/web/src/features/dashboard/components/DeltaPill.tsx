/**
 * src/features/dashboard/components/DeltaPill.tsx
 * ------------------------------------------------------------------
 * The solid dark "+2.7%" pill from the reference. Inverted tokens
 * (`--foreground` background, `--background` text) so it stays a dark chip in
 * the light theme and a light chip in the dark theme.
 */

import { ArrowDownRight, ArrowUpRight, Minus } from 'lucide-react'

import { cn } from '@/lib/utils'

interface DeltaPillProps {
  /** Fractional change, e.g. `0.027` for +2.7%. `null` renders a neutral pill. */
  delta: number | null
  /** How many decimals to show (default 1). */
  decimals?: number
  /** Optional context for screen readers, e.g. "vs previous 30 days". */
  context?: string
  className?: string
}

export function DeltaPill({ delta, decimals = 1, context, className }: DeltaPillProps) {
  const isFlat = delta === null || Math.abs(delta) < 0.0005
  const isUp = !isFlat && (delta as number) > 0
  const Icon = isFlat ? Minus : isUp ? ArrowUpRight : ArrowDownRight
  const text = isFlat ? '0%' : `${isUp ? '+' : '−'}${(Math.abs(delta as number) * 100).toFixed(decimals)}%`

  return (
    <span
      className={cn(
        'inline-flex items-center gap-0.5 rounded-full bg-foreground px-2 py-0.5 text-[11px] font-semibold leading-none text-background tabular-nums',
        className,
      )}
    >
      <Icon aria-hidden="true" className="h-3 w-3" />
      <span>
        {text}
        {context && <span className="sr-only"> {context}</span>}
      </span>
    </span>
  )
}
