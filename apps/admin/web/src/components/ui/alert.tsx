/**
 * src/components/ui/alert.tsx
 * ------------------------------------------------------------------
 * Alert component for displaying messages (shading, errors, warnings).
 */

import * as React from 'react'
import { type VariantProps } from 'class-variance-authority'
import { cn } from '@/lib/utils'
import { alertVariants } from '@/lib/alert-variants'

export interface AlertProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof alertVariants> {
  icon?: React.ReactNode
}

export const Alert = React.forwardRef<HTMLDivElement, AlertProps>(
  ({ className, variant, icon, children, ...props }, ref) => (
    <div
      ref={ref}
      role={icon ? 'alert' : undefined}
      className={cn(alertVariants({ variant, className }), icon && 'flex items-start gap-3')}
      {...props}
    >
      {icon && <span className="flex-shrink-0 mt-0.5">{icon}</span>}
      <div className={cn(icon && 'flex-1')}>
        {children}
      </div>
    </div>
  )
)
Alert.displayName = 'Alert'

export const AlertDescription = React.forwardRef<
  HTMLParagraphElement,
  React.HTMLAttributes<HTMLParagraphElement>
>(({ className, children, ...props }, ref) => (
  <div
    ref={ref}
    className={cn('text-sm leading-none [&:not(:first-child)]:mt-2', className)}
    {...props}
  >
    {children}
  </div>
))
AlertDescription.displayName = 'AlertDescription'