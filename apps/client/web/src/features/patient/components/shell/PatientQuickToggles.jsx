'use client';

import { useTranslations } from 'next-intl';
import { tokens } from '@/components/ui/tokens';
import { useMounted } from '@/hooks/useMounted';
import { cn } from '@/lib/utils/cn';
import { useSmoothTheme } from '../../hooks/useSmoothSwitch';
import { patientTokens } from '../../styles/patient-tokens';
import { LanguageSwitch } from './LanguageSwitch';

/**
 * Round dark/light button with the heart and pulse line from the admin (same shape and same 300ms motion).
 * Light: outlined heart with a pulse line. Dark: the heart fills with mint and the pulse turns dark.
 * The icon stays on screen and only its colors move; the whole screen cross-fades through a View Transition.
 */
export function ThemeButton({ className }) {
  const tc = useTranslations('common');
  const { resolvedTheme, toggle } = useSmoothTheme();
  const mounted = useMounted();
  const isDark = mounted && resolvedTheme === 'dark';

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={isDark ? tc('theme.toLight') : tc('theme.toDark')}
      className={cn(
        'pt-heart-btn inline-flex size-11 items-center justify-center rounded-full',
        patientTokens.droplet,
        tokens.focusRing,
        className,
      )}
    >
      <svg
        width="22"
        height="22"
        viewBox="0 0 24 24"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
        data-dark={isDark ? 'true' : 'false'}
        className="pt-heart"
      >
        <path
          className="pt-heart-shape"
          d="M19.8 5.1a4.6 4.6 0 0 0-6.5 0L12 6.4l-1.3-1.3a4.6 4.6 0 1 0-6.5 6.5l1.3 1.3L12 19.4l6.5-6.5 1.3-1.3a4.6 4.6 0 0 0 0-6.5z"
          strokeWidth="1.8"
        />
        <path className="pt-heart-pulse" d="M4.5 12.5h3l1.8-3 2.9 6 1.8-3h3.5" fill="none" strokeWidth="1.8" />
      </svg>
    </button>
  );
}

/** The theme button and the language switch, visible in the top row of the dashboard header. */
export function PatientQuickToggles({ className }) {
  return (
    <div className={cn('flex items-center gap-2', className)}>
      <ThemeButton />
      <LanguageSwitch />
    </div>
  );
}
