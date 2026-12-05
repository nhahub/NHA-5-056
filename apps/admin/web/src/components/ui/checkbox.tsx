/**
 * src/components/ui/checkbox.tsx
 * ------------------------------------------------------------------
 * Checkbox component using shadcn/ui pattern.
 */

'use client'

import * as React from 'react'
import { Check } from 'lucide-react'
import { cn } from '@/lib/utils'

type CheckboxProps = Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, 'type' | 'onChange'> & {
  checked?: boolean
  onCheckedChange?: (checked: boolean) => void
}

const Checkbox = React.forwardRef<HTMLButtonElement, CheckboxProps>(
  ({ className, checked, onCheckedChange, onClick, ...props }, ref) => {
    return (
      <button
        type="button"
        role="checkbox"
        aria-checked={checked ?? false}
        ref={ref}
        onClick={(event) => {
          onClick?.(event)
          onCheckedChange?.(!(checked ?? false))
        }}
        className={cn(
          'peer h-4 w-4 shrink-0 rounded-sm border border-input shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50',
          checked && 'bg-primary border-primary text-primary-foreground',
          className
        )}
        {...props}
      >
        {checked && <Check className="h-3 w-3 text-primary-foreground" />}
      </button>
    )
  }
)
Checkbox.displayName = 'Checkbox'

export { Checkbox, type CheckboxProps }
