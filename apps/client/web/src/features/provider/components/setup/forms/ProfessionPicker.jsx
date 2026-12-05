'use client';

import { Check, HeartPulse, PersonStanding, Stethoscope } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { RadioGroup } from 'radix-ui';
import { tokens } from '@/components/ui/tokens';
import { cn } from '@/lib/utils/cn';

const ICONS = { nurse: HeartPulse, physio: PersonStanding, other: Stethoscope };

/** Profession as two big radio cards (the list comes from GET /profiles/professions). */
export function ProfessionPicker({ id, professions, value, onChange, invalid, describedBy }) {
  const t = useTranslations('provider.professions');
  const locale = useLocale();

  return (
    <RadioGroup.Root
      id={id}
      value={value}
      onValueChange={onChange}
      aria-invalid={invalid || undefined}
      aria-describedby={describedBy}
      className="grid gap-3 sm:grid-cols-2"
    >
      {professions.map((profession) => {
        const Icon = ICONS[profession.key] ?? Stethoscope;
        const label = (locale === 'ar' ? profession.nameAr : profession.nameEn) || profession.name || t(`${profession.key}.title`);
        return (
          <RadioGroup.Item
            key={profession.id}
            value={profession.id}
            className={cn(
              'group relative flex w-full items-center gap-3 rounded-xl border p-3.5 text-start',
              'transition-[border-color,background-color,box-shadow] duration-150 ease-out',
              tokens.surface,
              invalid ? tokens.borderError : tokens.border,
              tokens.hoverCard,
              tokens.selectedCard,
              tokens.focusRing,
            )}
          >
            <span
              aria-hidden="true"
              className={cn(
                'flex size-10 shrink-0 items-center justify-center rounded-full transition-colors',
                tokens.fillBrandSoft,
                tokens.textBrand,
                tokens.selectedIconWell,
              )}
            >
              <Icon className="size-5" strokeWidth={1.75} />
            </span>
            <span className="min-w-0 flex-1 pe-6">
              <span className={cn('block text-sm leading-5 font-semibold', tokens.text)}>{label}</span>
              {profession.key !== 'other' ? (
                <span className={cn('block text-xs leading-[18px]', tokens.textSecondary)}>{t(`${profession.key}.hint`)}</span>
              ) : null}
            </span>
            <span
              aria-hidden="true"
              className={cn(
                'absolute end-3.5 top-1/2 flex size-5 -translate-y-1/2 items-center justify-center rounded-full border',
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
      })}
    </RadioGroup.Root>
  );
}
