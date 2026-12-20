/**
 * src/lib/alert-variants.ts
 * ------------------------------------------------------------------
 * Alert variants for shadcn/ui pattern.
 */

import { cva } from 'class-variance-authority'

export const alertVariants = cva(
  'relative w-full rounded-lg border bg-background p-4 text-sm [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0',
  {
    variants: {
      variant: {
        default: 'bg-muted/50 border-border',
        destructive: 'border-destructive/50 text-destructive bg-destructive/10',
        secondary: 'border-secondary bg-secondary text-secondary-foreground',
        outline: 'border bg-background',
      },
    },
    defaultVariants: {
      variant: 'default',
    },
  }
)
