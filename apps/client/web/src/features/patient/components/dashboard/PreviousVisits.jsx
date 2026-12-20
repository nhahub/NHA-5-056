'use client';

import { useLocale, useTranslations } from 'next-intl';
import { tokens } from '@/components/ui/tokens';
import { ProviderAvatar } from '@/features/provider/components/common/ProviderAvatar';
import { pickLocalized } from '@/features/provider/lib/catalog';
import { formatDate } from '@/features/provider/lib/format';
import { Link } from '@/i18n/navigation';
import { cn } from '@/lib/utils/cn';
import { bookingRoute, serviceRoute } from '../../constants/routes';
import { useMyBookings } from '../../hooks/usePatientData';
import { previousVisits } from '../../lib/dashboard';
import { patientTokens } from '../../styles/patient-tokens';
import { ErrorNote, PanelHeader, Skeleton } from '../common/states';

/** Right panel: completed visits, newest first. Each row links to the booking detail. */
export function PreviousVisits({ className }) {
  const t = useTranslations('patient.visits');
  const locale = useLocale();
  const bookings = useMyBookings();
  const visits = previousVisits(bookings.data);

  return (
    <section
      aria-label={t('title')}
      className={cn('flex flex-col gap-3 rounded-2xl p-5', patientTokens.panel, className)}
    >
      <PanelHeader title={t('title')} hint={t('hint')} />

      {bookings.isPending ? (
        <ul className="flex flex-col gap-4" aria-hidden="true">
          {[0, 1, 2].map((row) => (
            <li key={row} className="flex items-center gap-3">
              <Skeleton className="size-11 rounded-full" />
              <span className="flex flex-1 flex-col gap-2">
                <Skeleton className="h-4 w-1/2" />
                <Skeleton className="h-3 w-2/3" />
              </span>
            </li>
          ))}
        </ul>
      ) : bookings.isError ? (
        <ErrorNote onRetry={() => bookings.refetch()} />
      ) : visits.length === 0 ? (
        <p className={cn('text-sm leading-5', tokens.textMuted)}>{t('empty')}</p>
      ) : (
        <ul className="flex flex-col">
          {visits.map((visit) => {
            const providerName = visit.provider?.fullName || t('providerFallback');
            // Resolve service title: v3 bookings have nameAr/nameEn, legacy have title
            const serviceTitle =
              pickLocalized(visit.service?.nameAr, visit.service?.nameEn, locale) ||
              visit.service?.title ||
              t('serviceFallback');
            const serviceId = visit.service?.id || visit.catalogId || null;

            return (
              <li
                key={visit.id}
                className="pt-row -mx-2 flex flex-wrap items-center justify-between gap-3 rounded-xl px-2 py-2.5"
              >
                <span className="flex min-w-0 items-center gap-3">
                  <ProviderAvatar name={providerName} photoUrl={visit.provider?.photoUrl} size={36} />
                  <span className="min-w-0">
                    <span className="block text-sm leading-5 font-semibold">{serviceTitle}</span>
                    <span className={cn('mt-0.5 block font-mono text-xs leading-4', tokens.textMuted)}>
                      {providerName} ·{' '}
                      {formatDate(visit.scheduledAt, locale, {
                        day: 'numeric',
                        month: 'short',
                        year: 'numeric',
                      })}
                    </span>
                  </span>
                </span>

                <span className="flex shrink-0 items-center gap-2">
                  <Link
                    href={bookingRoute(visit.id)}
                    className={cn(
                      'pt-link inline-flex min-h-9 items-center rounded-full px-3 text-[13px] font-medium',
                      tokens.textBrand,
                      tokens.focusRing,
                    )}
                  >
                    {t('viewDetails')}
                  </Link>
                  {serviceId ? (
                    <Link
                      href={serviceRoute(serviceId)}
                      className={cn(
                        'inline-flex min-h-9 items-center rounded-full px-4 text-[13px] font-semibold transition-colors',
                        patientTokens.primaryButton,
                        tokens.focusRing,
                      )}
                    >
                      {t('bookAgain')}
                    </Link>
                  ) : null}
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
