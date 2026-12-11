'use client';

import '@/features/providers/styles/provider-card.css';
import {
  ArrowDown,
  Building2,
  ChevronLeft,
  ChevronRight,
  Clock,
  House,
  ListFilter,
  MapPin,
  Send,
  Stethoscope,
  Users,
  Video,
  Wallet,
} from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { Suspense, useState } from 'react';
import { Alert } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { Select } from '@/components/ui/Select';
import { tokens } from '@/components/ui/tokens';
import { ROLES } from '@/features/auth/constants';
import { useMe } from '@/features/auth/hooks/useMe';
import { EmptyState } from '@/features/provider/components/common/EmptyState';
import { StatusBadge } from '@/features/provider/components/common/StatusBadge';
import { GOVERNORATES, governorateLabel } from '@/features/provider/constants/egypt-areas';
import {
  coverageText,
  deliveryTypeKey,
  pricingUnitKey,
  pickLocalized,
  serviceDescription,
  serviceName,
} from '@/features/provider/lib/catalog';
import { RequestOnArrival } from '@/features/service-requests/components/RequestOnArrival';
import { RequestSheet } from '@/features/service-requests/components/RequestSheet';
import { SiteHeader } from '@/features/site/components/SiteHeader';
import { usePathname } from '@/i18n/navigation';
import { cn } from '@/lib/utils/cn';
import { FollowScope } from '@/features/providers/components/FollowControl';
import { ProviderCard, ProviderCardSkeleton } from '@/features/providers/components/ProviderCard';
import { BackButton } from '@/features/providers/components/BackButton';
import { paletteOf } from '@/features/providers/lib/card-palette.mjs';
import { photoSrc } from '@/features/provider/lib/photo';
import { RankedFilters } from '@/features/providers/components/RankedFilters';
import { DEFAULT_RANKED_FILTERS, rankedQuery } from '@/features/providers/lib/ranked-filters.mjs';
import { usePatientProfileQuery, useRankedServiceProviders } from '@/features/patient-profile/hooks/usePatientProfile';
import { ServiceImage } from './ServiceImage';
import { usePublicService, useServiceApprovedProviders } from '../hooks/usePublicCatalog';

const PROVIDER_PAGE_SIZE = 10;
const DELIVERY_ICON = { home_visit: House, home: House, clinic: Building2, online: Video };

/** Provider list with pagination */
function ProviderList({ providers, total, page, onPage, locale, t }) {
  const totalPages = Math.ceil(total / PROVIDER_PAGE_SIZE);
  const PrevIcon = locale === 'ar' ? ChevronRight : ChevronLeft;
  const NextIcon = locale === 'ar' ? ChevronLeft : ChevronRight;

  if (providers.length === 0) return null;

  return (
    <div className="flex flex-col gap-4">
      <FollowScope providers={providers}><ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {providers.map((provider, index) => (
          <li key={provider.id}>
            <ProviderCard provider={provider} locale={locale} index={index} />
          </li>
        ))}
      </ul></FollowScope>

      {totalPages > 1 ? (
        <nav aria-label={t('paginationLabel')} className="flex items-center justify-between gap-3">
          <p className={cn('text-sm', tokens.textMuted)}>
            {t('providerPage', { page, totalPages })}
          </p>
          <div className="flex items-center gap-1">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => onPage(page - 1)}
              aria-label={t('prevPage')}
              className={cn(
                'inline-flex size-9 items-center justify-center rounded-lg transition-colors',
                tokens.ghostButton,
                tokens.focusRing,
                'disabled:opacity-40',
              )}
            >
              <PrevIcon aria-hidden="true" className="size-4" strokeWidth={1.75} />
            </button>
            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => onPage(page + 1)}
              aria-label={t('nextPage')}
              className={cn(
                'inline-flex size-9 items-center justify-center rounded-lg transition-colors',
                tokens.ghostButton,
                tokens.focusRing,
                'disabled:opacity-40',
              )}
            >
              <NextIcon aria-hidden="true" className="size-4" strokeWidth={1.75} />
            </button>
          </div>
        </nav>
      ) : null}
    </div>
  );
}

export function ServiceProvidersView({ serviceId }) {
  const t = useTranslations('patient.serviceDetail');
  const tc = useTranslations('patient.catalog');
  const td = useTranslations('patient.discovery');
  const locale = useLocale();
  const pathname = usePathname();
  const me = useMe();
  const isPatientSignedIn = me.data?.role === ROLES.PATIENT;
  // Signed-in patients get the list ranked for them (best match, nearest...); everyone else the public list.
  // Nothing loads until we know which one it is, so the list never switches under the reader.
  const meReady = !me.isPending;
  const rankedMode = meReady && isPatientSignedIn;

  // Provider filters
  const [governorateFilter, setGovernorateFilter] = useState('');
  const [sort, setSort] = useState('rating');
  const [rankedFilters, setRankedFilters] = useState(DEFAULT_RANKED_FILTERS);
  const [providerPage, setProviderPage] = useState(1);

  // Request sheet (a new key per opening gives a fresh form)
  const [sheet, setSheet] = useState({ open: false, n: 0 });

  const serviceQuery = usePublicService(serviceId);
  const publicQuery = useServiceApprovedProviders(meReady && !rankedMode ? serviceId : null, {
    governorate: governorateFilter || undefined,
    sort,
    page: providerPage,
    limit: PROVIDER_PAGE_SIZE,
  });
  const rankedQueryResult = useRankedServiceProviders(
    serviceId,
    rankedQuery(rankedFilters, { page: providerPage, limit: PROVIDER_PAGE_SIZE }),
    { enabled: rankedMode },
  );
  const profileQuery = usePatientProfileQuery({ enabled: rankedMode });
  const hasLocation = Boolean(profileQuery.data?.profile?.location?.governorate);
  const providersQuery = rankedMode ? rankedQueryResult : publicQuery;

  const service = serviceQuery.data;
  const providers = providersQuery.data?.providers ?? [];
  const providersTotal = providersQuery.data?.total ?? 0;

  // Reset provider page when filter changes
  const handleGovernorateChange = (val) => {
    setGovernorateFilter(val);
    setProviderPage(1);
  };
  const handleSortChange = (val) => {
    setSort(val);
    setProviderPage(1);
  };
  const handleRankedChange = (next) => {
    setRankedFilters(next);
    setProviderPage(1);
  };

  const openRequestSheet = () => setSheet((current) => ({ open: true, n: current.n + 1 }));

  const filterGovernorateOptions = [
    { value: '', label: tc('allGovernorates') },
    ...GOVERNORATES.map((item) => ({
      value: item.value,
      label: governorateLabel(item.value, locale),
    })),
  ];

  const number = new Intl.NumberFormat(locale === 'ar' ? 'ar-EG' : 'en-US');
  const DeliveryIcon = DELIVERY_ICON[deliveryTypeKey(service?.deliveryType)] || House;
  const heroStats = [];
  if (service?.minPrice != null) {
    let price;
    try {
      price = new Intl.NumberFormat(locale === 'ar' ? 'ar-EG' : 'en-US', { style: 'currency', currency: service.currency || 'EGP', maximumFractionDigits: 0 }).format(service.minPrice);
    } catch {
      price = `${number.format(service.minPrice)} ${service.currency || ''}`.trim();
    }
    heroStats.push({ key: 'price', icon: Wallet, iconClass: 'text-accent-orange', label: t('minPrice'), value: price, hint: service.pricingUnit ? td(pricingUnitKey(service.pricingUnit)) : null });
  }
  if (service?.estimatedDurationMinutes) {
    heroStats.push({ key: 'duration', icon: Clock, iconClass: 'text-primary', label: t('estimatedDuration'), value: tc('duration', { count: number.format(service.estimatedDurationMinutes) }) });
  }
  if (service?.providersCount != null) {
    heroStats.push({ key: 'providers', icon: Users, iconClass: 'text-secondary', label: tc('statProviders'), value: number.format(service.providersCount) });
  }

  const sortOptions = [
    { value: 'rating', label: t('sortRating') },
    { value: 'experience', label: t('sortExperience') },
    { value: 'reviews', label: t('sortReviews') },
  ];

  return (
    <>
      <SiteHeader />
      <main
        id="main"
        className="mx-auto flex w-full max-w-[1120px] flex-1 flex-col gap-8 px-4 py-8 sm:px-6 lg:py-12"
      >
        <div>
          <BackButton fallback="/services" />
        </div>

        {serviceQuery.isPending ? (
          <div aria-busy="true" className="tg-pc animate-pulse rounded-[32px]">
            <div className="h-56 rounded-[26px] bg-surface-secondary sm:h-72" />
            <div className="flex flex-col gap-3 p-6">
              <div className="h-8 w-1/2 rounded-md bg-surface-secondary" />
              <div className="h-4 w-3/4 rounded-md bg-surface-secondary" />
              <div className="h-20 rounded-[18px] bg-surface-secondary" />
            </div>
          </div>
        ) : serviceQuery.isError || !service ? (
          <Alert
            tone="error"
            action={
              <Button size="sm" variant="secondary" onClick={() => serviceQuery.refetch()}>
                {tc('retry')}
              </Button>
            }
          >
            {tc('errorLoading')}
          </Alert>
        ) : (
          <>
            {/* ── Service Overview ── */}
            <section
              aria-labelledby="service-heading"
              className={cn('tg-pc tg-pc--static rounded-[32px] p-2.5', `tg-pc--${paletteOf(service.category?.id || service.id)}`)}
            >
              <div className="tg-sc-media aspect-auto h-56 rounded-[26px] sm:h-72">
                {photoSrc(service.imageUrl) ? (
                  <div className="tg-sc-media-img">
                    <ServiceImage url={service.imageUrl} priority className="size-full" />
                  </div>
                ) : (
                  <>
                    <div className="tg-pc-banner" aria-hidden="true" />
                    <span className="tg-sc-icon" aria-hidden="true">
                      <Stethoscope className="size-20" strokeWidth={1.3} />
                    </span>
                  </>
                )}
                {service.category ? (
                  <span className="tg-sc-chip text-xs">{pickLocalized(service.category.nameAr, service.category.nameEn, locale)}</span>
                ) : null}
              </div>

              <div className="tg-sc-head -mt-5 px-5 sm:px-7">
                <span className="tg-pc-pill">
                  <span className="tg-pc-pill-icon">
                    <DeliveryIcon aria-hidden="true" className="size-3.5" strokeWidth={2.2} />
                  </span>
                  {tc(`delivery.${deliveryTypeKey(service.deliveryType)}`)}
                </span>
              </div>

              <div className="px-4 pb-5 sm:px-6 sm:pb-6">
                <div className="max-w-[68ch] space-y-2">
                  {service.providersCount != null ? (
                    <StatusBadge tone={service.providersCount > 0 ? 'success' : 'neutral'}>
                      {t('approvedCount', { count: service.providersCount })}
                    </StatusBadge>
                  ) : null}
                  <h1 id="service-heading" className={cn('text-[28px] leading-9 font-semibold sm:text-[34px] sm:leading-[42px]', tokens.text)}>
                    {serviceName(service, locale)}
                  </h1>
                  {serviceDescription(service, locale) || service.shortDescriptionEn || service.shortDescriptionAr ? (
                    <p className={cn('text-base leading-7', tokens.textSecondary)}>
                      {serviceDescription(service, locale) || pickLocalized(service.shortDescriptionAr, service.shortDescriptionEn, locale)}
                    </p>
                  ) : null}
                </div>

                {heroStats.length ? (
                  <div className="tg-pc-stats mt-6 max-w-2xl" style={{ gridTemplateColumns: `repeat(${heroStats.length}, minmax(0, 1fr))` }}>
                    {heroStats.map(({ key, icon: Icon, iconClass, label, value, hint }) => (
                      <div key={key} className="tg-pc-stat py-1">
                        <span className="inline-flex items-center gap-1 text-xs font-medium text-content-secondary">
                          <Icon aria-hidden="true" className={cn('size-4', iconClass)} strokeWidth={2.2} />
                          {label}
                        </span>
                        <span className="text-lg font-semibold text-content [font-variant-numeric:tabular-nums]">{value}</span>
                        {hint ? <span className="text-xs text-content-muted">{hint}</span> : null}
                      </div>
                    ))}
                  </div>
                ) : null}

                {service.coverageGovernorates?.length ? (
                  <p className="mt-4 flex items-start gap-1.5 text-sm text-content-secondary">
                    <MapPin aria-hidden="true" className="mt-0.5 size-4 shrink-0" strokeWidth={1.75} />
                    <span>
                      <span className="font-medium text-content">{t('coverage')}: </span>
                      {coverageText(service.coverageGovernorates, locale)}
                    </span>
                  </p>
                ) : null}

                <div className="mt-6 flex flex-wrap items-center gap-3">
                  <button type="button" onClick={() => openRequestSheet()} className={cn('tg-pc-cta flex-none px-6', tokens.focusRing)}>
                    <Send aria-hidden="true" className="size-4 rtl:-scale-x-100" strokeWidth={2} />
                    {t('requestOpenCta')}
                  </button>
                  <a href="#providers-heading" className={cn('tg-pc-ghost', tokens.focusRing)}>
                    {t('seeProviders')}
                    <ArrowDown aria-hidden="true" className="size-4" strokeWidth={2} />
                  </a>
                </div>

              {/* Requirements */}
              {(service.requirements?.qualifications?.length ||
                service.requirements?.skills?.length ||
                service.requirements?.certificates?.length) ? (
                <div className={cn('mt-5 grid gap-4 border-t pt-5 md:grid-cols-3', tokens.border)}>
                  {service.requirements.qualifications?.length ? (
                    <div>
                      <p className={cn('text-xs font-semibold', tokens.text)}>{t('qualifications')}</p>
                      <ul className={cn('mt-1.5 list-disc space-y-1 ps-4 text-xs leading-5', tokens.textSecondary)}>
                        {service.requirements.qualifications.map((item, idx) => (
                          <li key={idx}>{item}</li>
                        ))}
                      </ul>
                    </div>
                  ) : null}
                  {service.requirements.skills?.length ? (
                    <div>
                      <p className={cn('text-xs font-semibold', tokens.text)}>{t('skills')}</p>
                      <ul className={cn('mt-1.5 list-disc space-y-1 ps-4 text-xs leading-5', tokens.textSecondary)}>
                        {service.requirements.skills.map((item, idx) => (
                          <li key={idx}>{item}</li>
                        ))}
                      </ul>
                    </div>
                  ) : null}
                  {service.requirements.certificates?.length ? (
                    <div>
                      <p className={cn('text-xs font-semibold', tokens.text)}>{t('certificates')}</p>
                      <ul className={cn('mt-1.5 list-disc space-y-1 ps-4 text-xs leading-5', tokens.textSecondary)}>
                        {service.requirements.certificates.map((item, idx) => (
                          <li key={idx}>{item}</li>
                        ))}
                      </ul>
                    </div>
                  ) : null}
                </div>
              ) : null}

              {service.requirements?.experienceYears != null && <p className="mt-5 text-sm text-content-secondary">{td('experienceRequirement',{count:service.requirements.experienceYears})}</p>}
              {service.requirements?.additional?.length>0 && <section className="mt-5"><h2 className="font-semibold">{td('additionalRequirements')}</h2><ul className="list-disc ps-5">{service.requirements.additional.map((item,index)=><li key={index}>{pickLocalized(item.nameAr,item.nameEn,locale)}</li>)}</ul></section>}
              {pickLocalized(service.coverageNotesAr,service.coverageNotesEn,locale)&&<p className="mt-4 text-sm text-content-secondary">{pickLocalized(service.coverageNotesAr,service.coverageNotesEn,locale)}</p>}
              {/* Booking notes */}
              {pickLocalized(service.bookingInstructionsAr, service.bookingInstructionsEn, locale) ? (
                <Alert tone="info" className="mt-5">
                  <p className="font-semibold">{t('bookingNotes')}</p>
                  <p className="mt-0.5 text-sm">
                    {pickLocalized(service.bookingInstructionsAr, service.bookingInstructionsEn, locale)}
                  </p>
                </Alert>
              ) : null}
              </div>
            </section>

            {/* ── Provider Discovery ── */}
            <section aria-labelledby="providers-heading" className="flex flex-col gap-5">
              {/* Section header + controls */}
              <div className="flex flex-wrap items-end justify-between gap-4">
                <div>
                  <h2
                    id="providers-heading"
                    className={cn('text-xl font-semibold', tokens.text)}
                  >
                    {t('providersHeading')}
                  </h2>
                  <p className={cn('mt-1 text-sm', tokens.textSecondary)}>{t('providersSubtitle')}</p>
                </div>

                {rankedMode ? null : <div className="flex flex-wrap items-center gap-2">
                  <ListFilter
                    aria-hidden="true"
                    className={cn('size-4 shrink-0', tokens.textMuted)}
                  />
                  <Select
                    aria-label={t('filterGovernorate')}
                    value={governorateFilter}
                    onChange={(e) => handleGovernorateChange(e.target.value)}
                    options={filterGovernorateOptions}
                    className="min-w-[180px]"
                  />
                  <Select
                    aria-label={t('sortLabel')}
                    value={sort}
                    onChange={(e) => handleSortChange(e.target.value)}
                    options={sortOptions}
                    className="min-w-[160px]"
                  />
                </div>}
              </div>

              {rankedMode ? (
                <div className={cn('rounded-2xl border p-4', tokens.surface, tokens.border)}>
                  <RankedFilters
                    idPrefix="service-providers"
                    value={rankedFilters}
                    onChange={handleRankedChange}
                    providerTypes={service.providerTypes ?? []}
                    hasLocation={hasLocation}
                  />
                </div>
              ) : null}

              {/* Provider results */}
              {!meReady || providersQuery.isPending ? (
                <div aria-busy="true" aria-label={t('loading')} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {Array.from({ length: 3 }, (_, i) => (
                    <ProviderCardSkeleton key={i} />
                  ))}
                </div>
              ) : providersQuery.isError ? (
                <Alert
                  tone="error"
                  action={
                    <Button size="sm" variant="secondary" onClick={() => providersQuery.refetch()}>
                      {tc('retry')}
                    </Button>
                  }
                >
                  {tc('errorLoading')}
                </Alert>
              ) : providers.length === 0 ? (
                <EmptyState
                  icon={Users}
                  title={t('noProvidersTitle')}
                  description={t('noProvidersBody')}
                  action={
                    <Button variant="ink" onClick={() => openRequestSheet()}>
                      {t('requestOpenCta')}
                    </Button>
                  }
                />
              ) : (
                <ProviderList
                  providers={providers}
                  total={providersTotal}
                  page={providerPage}
                  onPage={setProviderPage}
                  locale={locale}
                  t={t}
                />
              )}
            </section>
          </>
        )}
      </main>

      {/* ── Public request sheet (eligibility gate inside) ── */}
      {service ? (
        <RequestSheet
          key={sheet.n}
          open={sheet.open}
          onOpenChange={(open) => setSheet((current) => ({ ...current, open }))}
          service={service}
          returnTo={`${pathname}?request=open`}
        />
      ) : null}
      {service ? (
        <Suspense fallback={null}>
          <RequestOnArrival services={[service]} />
        </Suspense>
      ) : null}
    </>
  );
}
