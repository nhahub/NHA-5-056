'use client';

import { Check } from 'lucide-react';
import { RadioGroup } from 'radix-ui';
import { tokens } from '@/components/ui/tokens';
import { cn } from '@/lib/utils/cn';

export function RoleCard({ value, title, description, icon: Icon }) {
  return (
    <RadioGroup.Item
      value={value}
      className={cn(
        'group relative flex w-full items-start gap-4 rounded-xl border p-4 text-start',
        'transition-[border-color,background-color,box-shadow] duration-150 ease-out',
        tokens.surface,
        tokens.border,
        tokens.hoverCard,
        tokens.selectedCard,
        tokens.focusRing,
      )}
    >
      <span
        aria-hidden="true"
        className={cn(
          'flex size-10 shrink-0 items-center justify-center rounded-full transition-colors duration-150',
          tokens.fillBrandSoft,
          tokens.textBrand,
          tokens.selectedIconWell,
        )}
      >
        <Icon className="size-5" strokeWidth={1.75} />
      </span>

      <span className="flex min-w-0 flex-1 flex-col gap-0.5 pe-7">
        <span className={cn('text-base leading-6 font-semibold', tokens.text)}>{title}</span>
        <span className={cn('text-sm leading-5', tokens.textSecondary)}>{description}</span>
      </span>

      <span
        aria-hidden="true"
        className={cn(
          'absolute end-4 top-4 flex size-5 items-center justify-center rounded-full border transition-colors',
          tokens.borderInput,
          'group-data-[state=checked]:border-transparent',
        )}
      >
        <RadioGroup.Indicator
          className={cn('flex size-5 items-center justify-center rounded-full', tokens.fillBrand, tokens.textOnBrand)}
        >
          <Check className="size-3.5" strokeWidth={3} />
        </RadioGroup.Indicator>
      </span>
    </RadioGroup.Item>
  );
}
