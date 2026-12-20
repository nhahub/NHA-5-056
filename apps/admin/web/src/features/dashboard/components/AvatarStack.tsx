/**
 * src/features/dashboard/components/AvatarStack.tsx
 * ------------------------------------------------------------------
 * Overlapping initials avatars with a "+N" overflow chip. Names are the only
 * input the real API gives us (assessments / audit actors), so initials are
 * derived here rather than inventing avatar images.
 */

import { cn } from '@/lib/utils'

interface AvatarStackProps {
  names: string[]
  /** How many avatars to show before the +N chip (default 3). */
  max?: number
  size?: 'sm' | 'md'
  className?: string
}

function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return '?'
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase()
}

export function AvatarStack({ names, max = 3, size = 'sm', className }: AvatarStackProps) {
  if (names.length === 0) return null

  const shown = names.slice(0, max)
  const overflow = names.length - shown.length
  const dimension = size === 'sm' ? 'h-7 w-7 text-[10px]' : 'h-8 w-8 text-xs'

  return (
    <div className={cn('flex items-center', className)}>
      <ul className="flex items-center -space-x-2">
        {shown.map((name, index) => (
          <li key={`${name}-${index}`}>
            <span
              title={name}
              className={cn(
                'grid place-items-center rounded-full border-2 border-card bg-secondary font-semibold text-secondary-foreground',
                dimension,
              )}
            >
              <span aria-hidden="true">{initialsOf(name)}</span>
              <span className="sr-only">{name}</span>
            </span>
          </li>
        ))}
      </ul>
      {overflow > 0 && (
        <span
          className={cn(
            'ms-1 grid place-items-center rounded-full border border-border bg-muted font-semibold text-muted-foreground',
            dimension,
          )}
        >
          +{overflow}
        </span>
      )}
    </div>
  )
}
