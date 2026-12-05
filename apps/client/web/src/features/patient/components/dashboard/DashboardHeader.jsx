'use client';

import { Plus, Search } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useEffect, useRef, useState } from 'react';
import { tokens } from '@/components/ui/tokens';
import { Link, useRouter } from '@/i18n/navigation';
import { cn } from '@/lib/utils/cn';
import { PATIENT_ROUTES } from '../../constants/routes';
import { patientTokens } from '../../styles/patient-tokens';
import { NotificationBell } from '../shell/NotificationBell';
import { PatientAccountMenu } from '../shell/PatientAccountMenu';
import { PatientQuickToggles } from '../shell/PatientQuickToggles';

/**
 * Top row: search, "Post a care request", and (desktop only) theme, notifications and account.
 * On phones the theme and account live in the top bar and the account menu.
 */
export function DashboardHeader() {
  const t = useTranslations('patient.topbar');
  const router = useRouter();
  const [query, setQuery] = useState('');
  const inputRef = useRef(null);

  // Ctrl+K (or Cmd+K) jumps to the search box.
  useEffect(() => {
    function onKey(event) {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        inputRef.current?.focus();
      }
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // The search sends the patient to the services page with the words in the URL.
  function onSubmit(event) {
    event.preventDefault();
    const text = query.trim();
    router.push(text ? { pathname: PATIENT_ROUTES.browse, query: { q: text } } : PATIENT_ROUTES.browse);
  }

  return (
    <header className="flex flex-wrap items-center justify-between gap-3">
      <form onSubmit={onSubmit} role="search" className="relative min-w-[240px] max-w-2xl flex-1 basis-full lg:basis-auto">
        <Search
          aria-hidden="true"
          className={cn('pointer-events-none absolute start-4 top-1/2 size-4 -translate-y-1/2', tokens.textMuted)}
        />
        <input
          ref={inputRef}
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          aria-label={t('searchLabel')}
          placeholder={t('searchPlaceholder')}
          className={cn(
            'min-h-10 w-full rounded-full ps-11 pe-16 text-sm outline-none transition-colors',
            patientTokens.glass,
            tokens.text,
            patientTokens.placeholder,
            patientTokens.fieldFocus,
          )}
        />
        <kbd
          aria-hidden="true"
          className={cn(
            'pointer-events-none absolute end-3 top-1/2 hidden -translate-y-1/2 rounded-full px-2 py-0.5 font-mono text-xs font-semibold lg:block',
            patientTokens.droplet,
            tokens.textMuted,
          )}
        >
          ⌘K
        </kbd>
      </form>

      <div className="flex w-full items-center gap-2 lg:w-auto">
        <Link
          href={PATIENT_ROUTES.newRequest}
          className={cn(
            'inline-flex min-h-10 flex-1 items-center justify-center gap-2 rounded-full px-4 text-sm font-semibold transition-colors lg:flex-none',
            patientTokens.glass,
            tokens.textBrand,
            tokens.focusRing,
          )}
        >
          <Plus aria-hidden="true" className="size-4" strokeWidth={1.75} />
          {t('postRequest')}
        </Link>

        <PatientQuickToggles className="hidden lg:flex" />

        <NotificationBell className="hidden lg:inline-flex" />
        <div className="hidden lg:block">
          <PatientAccountMenu />
        </div>
      </div>
    </header>
  );
}
