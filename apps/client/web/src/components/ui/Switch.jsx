'use client';

import { Switch as RadixSwitch } from 'radix-ui';
import { cn } from '@/lib/utils/cn';
import { tokens } from './tokens';

/** tone="onDark" for switches on the dark hero band. */
export function Switch({ className, tone = 'default', ...props }) {
  const onDark = tone === 'onDark';
  return (
    <RadixSwitch.Root
      className={cn(
        'relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full p-0.5',
        'transition-colors duration-200 ease-out disabled:cursor-not-allowed disabled:opacity-50',
        onDark ? tokens.switchTrackOnDark : tokens.switchTrack,
        tokens.focusRing,
        className,
      )}
      {...props}
    >
      <RadixSwitch.Thumb
        className={cn(
          'block size-5 rounded-full shadow-sm transition-transform duration-200 ease-out',
          'data-[state=checked]:translate-x-5 rtl:data-[state=checked]:-translate-x-5',
          onDark ? tokens.switchThumbOnDark : tokens.switchThumb,
        )}
      />
    </RadixSwitch.Root>
  );
}
