'use client';

import { useId } from 'react';
import { useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { Switch } from '@/components/ui/Switch';
import { tokens } from '@/components/ui/tokens';
import { cn } from '@/lib/utils/cn';
import { useAvailabilityToggle } from '../../hooks/useProviderProfile';
import { providerErrorMessage } from '../../lib/error-message';

/**
 * "متاح لطلبات جديدة". Shown only when the API returns `isAvailable` on the profile
 * (BACKEND_CONTRACT.md, gap 3); until then it stays hidden instead of pretending to work.
 * variant="hero" restyles it for the dark band on the home page.
 */
/** Approved, and the API already returns the field. */
export function canToggleAvailability(profile) {
  return Boolean(profile?.isApproved) && typeof profile.isAvailable === 'boolean';
}

export function AvailabilitySwitch({ profile, variant = 'default', className }) {
  const t = useTranslations('provider.availability.switch');
  const tp = useTranslations('provider');
  const toggle = useAvailabilityToggle();
  const id = useId();
  if (!canToggleAvailability(profile)) return null;

  const on = profile.isAvailable;
  const hero = variant === 'hero';

  return (
    <div
      className={cn(
        'flex items-center gap-3 rounded-xl border px-3.5 py-2.5',
        hero ? 'pv-hero-panel' : cn(tokens.surface, tokens.border),
        className,
      )}
    >
      <span
        aria-hidden="true"
        className={cn('size-2 shrink-0 rounded-full', on ? tokens.dotSuccess : tokens.dotNeutral)}
      />
      <label htmlFor={id} className="min-w-0 cursor-pointer">
        <span className={cn('block text-sm leading-5 font-semibold', !hero && tokens.text)}>{t(on ? 'on' : 'off')}</span>
        <span className={cn('block text-xs leading-[18px]', hero ? 'pv-hero-muted' : tokens.textMuted)}>
          {t(on ? 'onHint' : 'offHint')}
        </span>
      </label>
      <Switch
        id={id}
        tone={hero ? 'onDark' : 'default'}
        checked={on}
        disabled={toggle.isPending}
        onCheckedChange={(value) => toggle.mutate(value, { onError: (error) => toast.error(providerErrorMessage(error, tp)) })}
        className="ms-auto"
      />
    </div>
  );
}
