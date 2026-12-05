'use client';

import { X } from 'lucide-react';
import { Dialog } from 'radix-ui';
import { Button } from '@/components/ui/Button';
import { tokens } from '@/components/ui/tokens';
import { cn } from '@/lib/utils/cn';

/** Bottom sheet on phones, centered dialog from `sm`. Focus trap, Escape and scroll lock come from Radix. */
export function Sheet({ open, onOpenChange, title, description, closeLabel, children, footer, placement = "center", dir, onCloseAutoFocus }) {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className={cn('pv-overlay fixed inset-0 z-50', tokens.scrim)} />
        <Dialog.Content
          dir={dir}
          onCloseAutoFocus={onCloseAutoFocus}
          className={cn(
            'pv-sheet fixed inset-x-0 bottom-0 z-50 flex max-h-[90dvh] flex-col rounded-t-2xl border-t outline-none',
            placement === 'side' ? 'sm:inset-y-0 sm:start-auto sm:end-0 sm:h-dvh sm:max-h-dvh sm:w-[min(100%,38rem)] sm:rounded-none sm:border' : 'sm:inset-0 sm:m-auto sm:h-fit sm:max-h-[85dvh] sm:w-[calc(100%-2rem)] sm:max-w-md sm:rounded-2xl sm:border',
            tokens.overlaySurface,
            tokens.border,
          )}
        >
          <div aria-hidden="true" className={cn('mx-auto mt-2.5 h-1 w-10 rounded-full sm:hidden', tokens.divider)} />
          <div className="flex items-start justify-between gap-4 px-5 pt-4 sm:pt-5">
            <div className="min-w-0">
              <Dialog.Title className={cn('text-lg leading-7 font-semibold', tokens.text)}>{title}</Dialog.Title>
              {description ? (
                <Dialog.Description className={cn('mt-1 text-sm leading-5', tokens.textSecondary)}>
                  {description}
                </Dialog.Description>
              ) : null}
            </div>
            <Dialog.Close asChild>
              <Button variant="ghost" size="icon" aria-label={closeLabel} className="-me-2 -mt-1 shrink-0">
                <X aria-hidden="true" className="size-5" strokeWidth={1.75} />
              </Button>
            </Dialog.Close>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">{children}</div>
          {footer ? (
            <div className="flex flex-col-reverse gap-2 px-5 pt-1 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:flex-row sm:justify-end">
              {footer}
            </div>
          ) : null}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
