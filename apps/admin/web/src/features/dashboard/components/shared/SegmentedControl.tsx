/**
 * src/features/dashboard/components/shared/SegmentedControl.tsx
 * ------------------------------------------------------------------
 * A compact single-choice switch (radio group semantics): one Tab stop,
 * arrow keys move the choice, the active segment is raised on the track.
 */

import { useRef, type KeyboardEvent } from 'react'

import { useAdminLocale } from '@/features/services/i18n'
import { cn } from '@/lib/utils'

interface Option<T extends string> {
  value: T
  label: string
}

interface SegmentedControlProps<T extends string> {
  label: string
  value: T
  options: Option<T>[]
  onChange: (value: T) => void
  size?: 'sm' | 'md'
  className?: string
}

export function SegmentedControl<T extends string>({
  label,
  value,
  options,
  onChange,
  size = 'sm',
  className,
}: SegmentedControlProps<T>) {
  const { isRtl } = useAdminLocale()
  const refs = useRef<Array<HTMLButtonElement | null>>([])

  const targetFor = (key: string, index: number): number | null => {
    const next = isRtl ? 'ArrowLeft' : 'ArrowRight'
    const previous = isRtl ? 'ArrowRight' : 'ArrowLeft'
    if (key === next || key === 'ArrowDown') return (index + 1) % options.length
    if (key === previous || key === 'ArrowUp') return (index - 1 + options.length) % options.length
    if (key === 'Home') return 0
    if (key === 'End') return options.length - 1
    return null
  }

  const move = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    const target = targetFor(event.key, index)
    if (target === null) return
    event.preventDefault()
    onChange(options[target].value)
    refs.current[target]?.focus()
  }

  return (
    <div
      role="radiogroup"
      aria-label={label}
      className={cn('inline-flex items-center rounded-full bg-muted p-1 dark:bg-secondary', className)}
    >
      {options.map((option, index) => {
        const selected = option.value === value
        return (
          <button
            key={option.value}
            ref={(node) => {
              refs.current[index] = node
            }}
            type="button"
            role="radio"
            aria-checked={selected}
            tabIndex={selected ? 0 : -1}
            onClick={() => onChange(option.value)}
            onKeyDown={(event) => move(event, index)}
            className={cn(
              'whitespace-nowrap rounded-full font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
              size === 'sm' ? 'px-3 py-1 text-xs' : 'px-3.5 py-1.5 text-sm',
              selected
                ? 'bg-card text-foreground shadow-[0_1px_2px_rgb(7_32_39/0.12)] dark:bg-accent'
                : 'text-muted-foreground hover:text-foreground',
            )}
          >
            {option.label}
          </button>
        )
      })}
    </div>
  )
}
