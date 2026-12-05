'use client';

import { Tabs as RadixTabs } from 'radix-ui';
import { tokens } from '@/components/ui/tokens';
import { cn } from '@/lib/utils/cn';

/** Segmented tabs (Radix: arrow keys, RTL, ARIA). */
export const TabsRoot = RadixTabs.Root;
export const TabsContent = RadixTabs.Content;

export function TabsList({ label, children, className }) {
  return (
    <RadixTabs.List
      aria-label={label}
      className={cn('mb-5 inline-flex max-w-full gap-1 overflow-x-auto rounded-xl p-1', tokens.surfaceAlt, className)}
    >
      {children}
    </RadixTabs.List>
  );
}

export function TabsTrigger({ value, count, children }) {
  return (
    <RadixTabs.Trigger
      value={value}
      className={cn(
        'inline-flex h-9 shrink-0 items-center gap-2 rounded-lg px-3.5 text-sm font-semibold whitespace-nowrap transition-colors',
        tokens.textSecondary,
        'data-[state=active]:shadow-xs',
        tokens.tabActive,
        tokens.focusRing,
      )}
    >
      {children}
      {count ? (
        <span className={cn('min-w-5 rounded-full px-1.5 text-xs leading-5 tabular-nums', tokens.countBadge)}>{count}</span>
      ) : null}
    </RadixTabs.Trigger>
  );
}
