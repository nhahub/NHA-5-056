
import { useAdminLocale as useAdminTextLocale } from '@/features/services/i18n'
/**
 * src/components/ui/dialog.tsx
 * ------------------------------------------------------------------
 * Dialog component using Radix UI Dialog primitive.
 */

import * as React from 'react'
import * as DialogPrimitive from '@radix-ui/react-dialog'
import { cn } from '@/lib/utils'
import { X } from 'lucide-react'

const Dialog = DialogPrimitive.Root

const DialogTrigger = DialogPrimitive.Trigger

const DialogPortal = DialogPrimitive.Portal

const DialogOverlay = React.forwardRef<
  React.ElementRef<typeof DialogPrimitive.Overlay>,
  React.ComponentPropsWithoutRef<typeof DialogPrimitive.Overlay>
>(({ className, ...props }, ref) => (
  <DialogPrimitive.Overlay
    ref={ref}
    className={cn(
      'fixed inset-0 z-50 bg-slate-950/45 backdrop-blur-md transition-opacity duration-200',
      'data-[state=open]:animate-in data-[state=open]:fade-in-0',
      'data-[state=closed]:animate-out data-[state=closed]:fade-out-0',
      'motion-reduce:animate-none motion-reduce:transition-none',
      className,
    )}
    {...props}
  />
))
DialogOverlay.displayName = DialogPrimitive.Overlay.displayName

// Tailwind orders utilities of one property by their value, not by their place in the class list, so a caller's
// `max-w-3xl` or `p-0` would lose to `max-w-lg` / `p-6` here and every wide dialog would stay 32rem wide. Each default
// below therefore steps aside when the caller sets the same property (with or without a breakpoint prefix).
const DIALOG_DEFAULTS: ReadonlyArray<readonly [RegExp, string]> = [
  [/(^|\s)([\w-]+:)*max-w-/, 'max-w-lg'],
  [/(^|\s)([\w-]+:)*max-h-/, 'max-h-[90dvh]'],
  [/(^|\s)([\w-]+:)*p-/, 'p-6'],
  [/(^|\s)([\w-]+:)*overflow-/, 'overflow-y-auto'],
  [/(^|\s)(flex|block|inline-flex)(\s|$)/, 'grid'],
]

function dialogDefaults(className: string | undefined): string {
  const given = className ?? ''
  return DIALOG_DEFAULTS.filter(([taken]) => !taken.test(given)).map(([, fallback]) => fallback).join(' ')
}

const DialogContent = React.forwardRef<
  React.ElementRef<typeof DialogPrimitive.Content>,
  React.ComponentPropsWithoutRef<typeof DialogPrimitive.Content> & { showCloseButton?: boolean }
>(({ className, children, showCloseButton = true, ...props }, ref) => { const { text: adminText } = useAdminTextLocale(); return ((
  <DialogPortal>
    <DialogOverlay />
    <DialogPrimitive.Content
      ref={ref}
      className={cn(
        'fixed left-1/2 top-1/2 z-50 grid w-[calc(100vw-2rem)] translate-x-[-50%] translate-y-[-50%]',
        'gap-4 overflow-y-auto rounded-2xl border border-primary/15 bg-card text-card-foreground shadow-2xl',
        'ring-1 ring-black/5 outline-none duration-200 max-sm:w-[calc(100vw-1.5rem)]',
        'data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95',
        'data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-95',
        'motion-reduce:animate-none motion-reduce:transition-none',
        dialogDefaults(className),
        className,
      )}
      {...props}
    >
      {children}
      {showCloseButton ? (
        <DialogPrimitive.Close className="absolute end-4 top-4 z-20 rounded-full p-2 text-muted-foreground transition-colors hover:bg-primary/10 hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:opacity-50">
          <X className="h-4 w-4" />
          <span className="sr-only">{adminText("Close")}</span>
        </DialogPrimitive.Close>
      ) : null}
    </DialogPrimitive.Content>
  </DialogPortal>
)); })
DialogContent.displayName = DialogPrimitive.Content.displayName

const DialogHeader = React.forwardRef<
  HTMLDivElement,
  React.ComponentPropsWithoutRef<'div'>
>(({ className, ...props }, ref) => (
  <div
    ref={ref}
    className={cn('sticky top-0 z-10 flex flex-col space-y-2.5 border-b bg-card pb-3 last:border-b-0', className)}
    {...props}
  />
))
DialogHeader.displayName = 'DialogHeader'

const DialogFooter = React.forwardRef<
  HTMLDivElement,
  React.ComponentPropsWithoutRef<'div'>
>(({ className, ...props }, ref) => (
  <div
    ref={ref}
    className={cn('sticky bottom-0 z-10 flex flex-wrap justify-end gap-2 border-t bg-card pt-4', className)}
    {...props}
  />
))
DialogFooter.displayName = 'DialogFooter'

const DialogTitle = React.forwardRef<
  React.ElementRef<typeof DialogPrimitive.Title>,
  React.ComponentPropsWithoutRef<typeof DialogPrimitive.Title>
>(({ className, ...props }, ref) => (
  <DialogPrimitive.Title
    ref={ref}
    className={cn('text-lg font-semibold leading-none tracking-tight', className)}
    {...props}
  />
))
DialogTitle.displayName = DialogPrimitive.Title.displayName

const DialogDescription = React.forwardRef<
  React.ElementRef<typeof DialogPrimitive.Description>,
  React.ComponentPropsWithoutRef<typeof DialogPrimitive.Description>
>(({ className, ...props }, ref) => (
  <DialogPrimitive.Description
    ref={ref}
    className={cn('text-sm text-muted-foreground', className)}
    {...props}
  />
))
DialogDescription.displayName = DialogPrimitive.Description.displayName

export {
  Dialog,
  DialogTrigger,
  DialogPortal,
  DialogOverlay,
  DialogContent,
  DialogHeader,
  DialogFooter,
  DialogTitle,
  DialogDescription,
}