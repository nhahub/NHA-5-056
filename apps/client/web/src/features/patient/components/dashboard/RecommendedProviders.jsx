'use client';

import { Info } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { tokens } from '@/components/ui/tokens';
import { FollowScope } from '@/features/providers/components/FollowControl';
import { ProviderCard, ProviderCardSkeleton } from '@/features/providers/components/ProviderCard';
import { Link } from '@/i18n/navigation';
import { cn } from '@/lib/utils/cn';
import { PATIENT_ROUTES } from '../../constants/routes';
import { patientTokens } from '../../styles/patient-tokens';
import { ErrorNote } from '../common/states';

/**
 * Providers who fit the patient: they cover the patient's area, their type delivers the care needed, they are
 * approved for a fitting service, and they are rated well. Each card says why; none of it is a diagnosis.
 */
export function RecommendedProviders({ query }) {
  const t = useTranslations('patient.recommended');
  const tm = useTranslations('patient.match');
  const locale = useLocale();
  const providers = query.data?.providers ?? [];
  const hasLocation = query.data?.context.hasLocation;

  return (
    <section aria-labelledby="recommended-providers" className={cn('rounded-2xl p-4 sm:p-5', patientTokens.panel)}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 id="recommended-providers" className={cn('text-base leading-6 font-semibold', tokens.text)}>{t('providers.title')}</h2>
          <p className={cn('text-sm', tokens.textMuted)}>{t('providers.hint')}</p>
        </div>
        <Link href={PATIENT_ROUTES.providers} className={cn('text-sm font-semibold', tokens.inkLink)}>
          {t('providers.all')}
        </Link>
      </div>

      <div className="mt-4">
        {query.isPending ? (
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {[0, 1, 2].map((key) => <ProviderCardSkeleton key={key} />)}
          </div>
        ) : query.isError ? (
          <ErrorNote onRetry={query.refetch} />
        ) : !providers.length ? (
          <p className={cn('text-sm', tokens.textMuted)}>
            {hasLocation ? t('providers.emptyArea') : t('providers.empty')}{' '}
            {!hasLocation ? (
              <Link href={`${PATIENT_ROUTES.profile}#profile-address`} className={cn('font-semibold underline-offset-4 hover:underline', tokens.textBrand)}>
                {t('providers.addAddress')}
              </Link>
            ) : null}
          </p>
        ) : (
          <FollowScope providers={providers}>
            <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {providers.map((provider, index) => (
                <li key={provider.id}>
                  <ProviderCard provider={provider} locale={locale} index={index} />
                </li>
              ))}
            </ul>
          </FollowScope>
        )}
      </div>

      <p className={cn('mt-4 flex items-start gap-2 text-xs', tokens.textMuted)}>
        <Info aria-hidden="true" className="mt-px size-3.5 shrink-0" strokeWidth={1.75} />
        {tm('disclaimer')}
      </p>
    </section>
  );
}
