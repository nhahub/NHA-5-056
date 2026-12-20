'use client';

import { ArrowUpRight, Sparkles, Users } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { tokens } from '@/components/ui/tokens';
import { pickLocalized } from '@/features/provider/lib/catalog';
import { useReasonText } from '@/features/providers/components/MatchIndicators';
import { ServiceImage } from '@/features/service-catalog/components/ServiceImage';
import { Link } from '@/i18n/navigation';
import { cn } from '@/lib/utils/cn';
import { PATIENT_ROUTES, serviceRoute } from '../../constants/routes';
import { patientTokens } from '../../styles/patient-tokens';
import { ErrorNote, Skeleton } from '../common/states';

// The provider count is shown on its own line, so it is not repeated as the headline reason
const COUNT_REASONS = new Set(['providers_nearby', 'providers_available']);

/** Services that fit the patient's care needs and area, each with the reason it is suggested */
export function RecommendedServices({ query }) {
  const t = useTranslations('patient.recommended');
  const locale = useLocale();
  const reasonText = useReasonText();
  const services = query.data?.services ?? [];
  const needsMissing = query.data && !query.data.context.careNeeds.length;

  return (
    <section aria-labelledby="recommended-services" className={cn('rounded-2xl p-4 sm:p-5', patientTokens.panel)}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 id="recommended-services" className={cn('text-base leading-6 font-semibold', tokens.text)}>{t('services.title')}</h2>
          <p className={cn('text-sm', tokens.textMuted)}>{t('services.hint')}</p>
        </div>
        <Link href={PATIENT_ROUTES.browse} className={cn('text-sm font-semibold', tokens.inkLink)}>
          {t('services.all')}
        </Link>
      </div>

      {needsMissing ? (
        <p className={cn('mt-3 flex items-start gap-2 rounded-xl p-3 text-sm', tokens.fillBrandSoft, tokens.text)}>
          <Sparkles aria-hidden="true" className={cn('mt-0.5 size-4 shrink-0', tokens.textBrand)} strokeWidth={1.75} />
          <span>
            {t('services.addNeeds')}{' '}
            <Link href={`${PATIENT_ROUTES.profile}#profile-medical`} className={cn('font-semibold underline-offset-4 hover:underline', tokens.textBrand)}>
              {t('services.addNeedsCta')}
            </Link>
          </span>
        </p>
      ) : null}

      <div className="mt-4">
        {query.isPending ? (
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {[0, 1, 2].map((key) => <Skeleton key={key} className="h-40 rounded-xl" />)}
          </div>
        ) : query.isError ? (
          <ErrorNote onRetry={query.refetch} />
        ) : !services.length ? (
          <p className={cn('text-sm', tokens.textMuted)}>{query.data?.context.hasLocation ? t('services.emptyArea') : t('services.empty')}</p>
        ) : (
          <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {services.map((service) => {
              const first =
                service.match.reasons.find((reason) => reason.code === 'matches_need') ||
                service.match.reasons.find((reason) => !COUNT_REASONS.has(reason.code));
              return (
                <li key={service.id}>
                  <Link
                    href={serviceRoute(service.id)}
                    className={cn('group flex h-full flex-col gap-3 rounded-xl border p-3.5 transition-colors', tokens.border, tokens.hoverCard, tokens.focusRing)}
                  >
                    <div className="flex items-start gap-3">
                      <ServiceImage url={service.imageUrl || service.category?.imageUrl} className="size-14 shrink-0 rounded-xl [&_svg]:size-7" />
                      <div className="min-w-0 flex-1">
                        <p className={cn('line-clamp-2 font-semibold', tokens.text)}>{pickLocalized(service.nameAr, service.nameEn, locale)}</p>
                        {service.category ? (
                          <p className={cn('text-xs', tokens.textMuted)}>{pickLocalized(service.category.nameAr, service.category.nameEn, locale)}</p>
                        ) : null}
                      </div>
                      <ArrowUpRight aria-hidden="true" className={cn('size-4 shrink-0 rtl:-scale-x-100', tokens.textMuted, 'group-hover:text-primary')} />
                    </div>
                    {pickLocalized(service.shortDescriptionAr, service.shortDescriptionEn, locale) ? (
                      <p className={cn('line-clamp-2 text-sm', tokens.textSecondary)}>{pickLocalized(service.shortDescriptionAr, service.shortDescriptionEn, locale)}</p>
                    ) : null}
                    <div className="mt-auto flex flex-wrap items-center gap-2 text-xs">
                      {first ? (
                        <span className={cn('inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-medium', tokens.fillBrandSoft, tokens.textBrand)}>
                          <Sparkles aria-hidden="true" className="size-3.5" strokeWidth={2} />
                          {reasonText(first)}
                        </span>
                      ) : null}
                      {service.providersCount ? (
                        <span className={cn('inline-flex items-center gap-1', tokens.textMuted)}>
                          <Users aria-hidden="true" className="size-3.5" strokeWidth={1.75} />
                          {t(query.data.context.hasLocation ? 'services.providers' : 'services.providersAll', { count: service.providersCount })}
                        </span>
                      ) : null}
                    </div>
                    <span className={cn('text-sm font-semibold', tokens.textBrand)}>{t('services.view')}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </section>
  );
}
