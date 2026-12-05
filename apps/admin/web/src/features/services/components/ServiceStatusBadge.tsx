/**
 * src/features/services/components/ServiceStatusBadge.tsx
 * ------------------------------------------------------------------
 * Reusable status indicator for service catalog, cards, accesses and exams.
 * Combines a leading icon + label + tooltip so a status is readable without
 * relying on color alone. Icon mapping lives in `serviceStatusIcons.ts`.
 */

import type { LucideIcon } from 'lucide-react'

import { Badge, type BadgeVariant } from '@/components/ui/badge'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { cn } from '@/lib/utils'

interface ServiceStatusBadgeProps {
  label: string
  className?: string
  icon?: LucideIcon
  variant?: BadgeVariant
  /** Full status description shown in the tooltip. Defaults to the label. */
  hint?: string
}

/**
 * Badge that shows an optional leading icon and reveals the full status label
 * (or a custom hint) on hover/focus. The badge is focusable so the tooltip is
 * reachable by keyboard.
 */
export function ServiceStatusBadge({
  label,
  className,
  icon: Icon,
  variant = 'default',
  hint,
}: ServiceStatusBadgeProps) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Badge variant={variant} className={cn('gap-1', className)} tabIndex={0}>
          {Icon ? <Icon aria-hidden="true" /> : null}
          {label}
        </Badge>
      </TooltipTrigger>
      <TooltipContent>{hint ?? label}</TooltipContent>
    </Tooltip>
  )
}
