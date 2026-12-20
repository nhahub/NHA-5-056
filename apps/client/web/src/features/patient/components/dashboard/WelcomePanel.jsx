'use client';

import { CalendarDays, ClipboardList, MessageSquare, Search, Star, Stethoscope } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { tokens } from '@/components/ui/tokens';
import { ProviderAvatar } from '@/features/provider/components/common/ProviderAvatar';
import { usePatientProfileQuery } from '@/features/patient-profile/hooks/usePatientProfile';
import { Link } from '@/i18n/navigation';
import { cn } from '@/lib/utils/cn';
import { PATIENT_ROUTES } from '../../constants/routes';
import { useUnreadMessages } from '../../hooks/usePatientData';
import { patientTokens } from '../../styles/patient-tokens';
import { usePatientSession } from '../shell/session-context';
import { Skeleton } from '../common/states';

const ACTIONS = [
  { key: 'browseServices', href: PATIENT_ROUTES.browse, icon: Search },
  { key: 'findProviders', href: PATIENT_ROUTES.providers, icon: Stethoscope },
  { key: 'myRequests', href: PATIENT_ROUTES.requests, icon: ClipboardList },
  { key: 'myBookings', href: PATIENT_ROUTES.bookings, icon: CalendarDays },
  { key: 'myMessages', href: PATIENT_ROUTES.messages, icon: MessageSquare },
  { key: 'myReviews', href: PATIENT_ROUTES.reviews, icon: Star },
];

/**
 * The top of the dashboard: the patient's photo and name, a short line about what to do next (finish the profile,
 * verify identity, or nothing), how complete the profile is, and quick links to everything they use.
 */
export function WelcomePanel() {
  const t = useTranslations('patient.welcome');
  const user = usePatientSession();
  const query = usePatientProfileQuery();
  const unread = useUnreadMessages();
  const data = query.data;
  const profile = data?.profile;
  const name = profile?.displayName || profile?.fullName || user?.fullName || '';
  const firstName = name.split(/\s+/)[0] || '';
  const percent = data?.completion?.percent ?? 0;
  const status = data?.identityStatus ?? 'none';

  const nextStep = !data
    ? null
    : percent < 100
      ? { text: t('nextStep.profile', { count: data.completion.missing.length }), href: PATIENT_ROUTES.profile, cta: t('nextStep.profileCta') }
      : status !== 'verified'
        ? { text: t(status === 'pending' ? 'nextStep.pending' : 'nextStep.verify'), href: PATIENT_ROUTES.verification, cta: t(status === 'pending' ? 'nextStep.pendingCta' : 'nextStep.verifyCta') }
        : { text: t('nextStep.ready'), href: PATIENT_ROUTES.browse, cta: t('nextStep.readyCta') };

  return (
    <section aria-labelledby="dashboard-welcome" className={cn('rounded-2xl p-4 sm:p-5', patientTokens.panel)}>
      <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex min-w-0 items-center gap-4">
          <ProviderAvatar name={name} photoUrl={profile?.photoUrl ?? null} size={56} priority />
          <div className="min-w-0">
            <h1 id="dashboard-welcome" className={cn('truncate text-xl leading-7 font-semibold', tokens.text)}>
              {firstName ? t('title', { name: firstName }) : t('titleNoName')}
            </h1>
            {query.isPending ? (
              <Skeleton className="mt-1 h-4 w-56" />
            ) : nextStep ? (
              <p className={cn('text-sm', tokens.textSecondary)}>
                {nextStep.text}{' '}
                <Link href={nextStep.href} className={cn('font-semibold underline-offset-4 hover:underline', tokens.textBrand)}>
                  {nextStep.cta}
                </Link>
              </p>
            ) : null}
          </div>
        </div>
        {data ? (
          <Link
            href={PATIENT_ROUTES.profile}
            className={cn('flex w-full min-w-0 items-center gap-3 rounded-xl sm:w-auto border px-3.5 py-2.5', tokens.border, tokens.hoverCard, tokens.focusRing)}
            aria-label={t('completionLabel', { percent })}
          >
            <span className="min-w-0 flex-1">
              <span className={cn('flex items-baseline justify-between gap-2 text-sm font-medium', tokens.text)}>
                {t('completion')}
                <span className="tabular-nums">{percent}%</span>
              </span>
              <span className={cn('mt-1.5 block h-1.5 overflow-hidden rounded-full', tokens.progressTrack)}>
                <span className={cn('block h-full rounded-full transition-[width] duration-700 motion-reduce:transition-none', tokens.progressValue)} style={{ width: `${percent}%` }} />
              </span>
            </span>
          </Link>
        ) : null}
      </div>

      <nav aria-label={t('actionsLabel')} className="mt-5">
        <ul className="grid grid-cols-3 gap-2 sm:grid-cols-6">
          {ACTIONS.map(({ key, href, icon: Icon }) => (
            <li key={key}>
              <Link
                href={href}
                className={cn('flex h-full flex-col items-center gap-1.5 rounded-xl border px-2 py-3 text-center text-xs font-medium transition-colors', tokens.border, tokens.hoverCard, tokens.text, tokens.focusRing)}
              >
                <span className={cn('relative flex size-9 items-center justify-center rounded-lg', patientTokens.toneBrand)}>
                  <Icon aria-hidden="true" className="size-[18px]" strokeWidth={1.75} />
                  {key === 'myMessages' && unread.data > 0 ? (
                    <span className={cn('absolute -end-1.5 -top-1.5 min-w-5 rounded-full px-1 text-[11px] leading-5 font-semibold tabular-nums', tokens.countBadge)}>
                      {unread.data > 99 ? '99+' : unread.data}
                    </span>
                  ) : null}
                </span>
                {t(`actions.${key}`)}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </section>
  );
}
