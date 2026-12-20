/**
 * src/features/dashboard/components/shared/Placeholder.tsx
 * ------------------------------------------------------------------
 * Loading shapes and the retry action for the Home and Dashboard blocks.
 *
 * Written without the shared Skeleton / Button bases on purpose: `cn` here is
 * plain clsx (no tailwind-merge), so a caller's `rounded-full` or background
 * could lose to the base class depending on CSS order. These carry exactly
 * the classes they are given.
 */

import type { CSSProperties } from 'react'
import { RotateCw } from 'lucide-react'

import { cn } from '@/lib/utils'

export function Placeholder({ className, style }: { className?: string; style?: CSSProperties }) {
  return <div aria-hidden="true" className={cn('animate-pulse', className)} style={style} />
}

export function RetryButton({ label, onClick, className }: { label: string; onClick: () => void; className?: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        'inline-flex h-8 items-center gap-1.5 rounded-full border border-border bg-card px-3.5 text-xs font-medium transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
        className,
      )}
    >
      <RotateCw aria-hidden="true" className="h-3.5 w-3.5" />
      {label}
    </button>
  )
}
