/**
 * src/features/dashboard/components/shared/Panel.tsx
 * ------------------------------------------------------------------
 * The surface every Home and Dashboard block sits on: a soft, generously
 * rounded card with a quiet ink-tinted shadow (none in dark mode, where the
 * border carries the edge).
 */

import { forwardRef, type HTMLAttributes, type ReactNode } from 'react'

import { cn } from '@/lib/utils'

export const Panel = forwardRef<HTMLElement, HTMLAttributes<HTMLElement> & { as?: 'section' | 'article' | 'div' }>(
  function Panel({ as: Component = 'section', className, ...props }, ref) {
    return (
      <Component
        ref={ref as never}
        className={cn(
          'rounded-[1.4rem] border border-border/70 bg-card text-card-foreground',
          'shadow-[0_1px_2px_rgb(7_32_39/0.04),0_14px_32px_-18px_rgb(7_32_39/0.22)] dark:shadow-none',
          className,
        )}
        {...props}
      />
    )
  },
)

interface PanelHeaderProps {
  title: ReactNode
  /** Heading id, so the surrounding landmark can be labelled by it. */
  titleId?: string
  description?: ReactNode
  actions?: ReactNode
  className?: string
}

export function PanelHeader({ title, titleId, description, actions, className }: PanelHeaderProps) {
  return (
    <div className={cn('flex flex-wrap items-start justify-between gap-x-4 gap-y-2', className)}>
      <div className="min-w-0">
        <h2 id={titleId} className="text-[15px] font-semibold leading-snug tracking-tight">
          {title}
        </h2>
        {description && <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{description}</p>}
      </div>
      {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
    </div>
  )
}
