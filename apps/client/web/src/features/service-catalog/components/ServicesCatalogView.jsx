'use client';

import '@/features/providers/styles/provider-card.css';
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  ChevronLeft,
  ChevronRight,
  Clock,
  House,
  MapPin,
  Search,
  Stethoscope,
  Users,
  Video,
  Wallet,
} from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { useRouter, usePathname } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { Select } from '@/components/ui/Select';
import { tokens } from '@/components/ui/tokens';
import { EmptyState } from '@/features/provider/components/common/EmptyState';
import { GOVERNORATES, governorateLabel } from '@/features/provider/constants/egypt-areas';
import {
  categoryName,
  coverageText,
  deliveryTypeKey,
  pricingUnitKey,
  pickLocalized,
  serviceName,
  serviceShortDescription,
} from '@/features/provider/lib/catalog';
import { PageHero } from '@/features/site/components/PageHero';
import { paletteOf } from '@/features/providers/lib/card-palette.mjs';
import { photoSrc } from '@/features/provider/lib/photo';
import { Link } from '@/i18n/navigation';
import { cn } from '@/lib/utils/cn';
import { ServiceImage } from './ServiceImage';
import { usePublicCategories, usePublicServices } from '../hooks/usePublicCatalog';

const PAGE_SIZE = 12;
const DEBOUNCE_MS = 350;

function useDebounce(value, delay) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);
  return debounced;
}

/** Skeleton card for the loading state (same shape as the card) */
function ServiceCardSkeleton() {
  return (
    <div aria-hidden="true" className="tg-pc animate-pulse">
      <div className="aspect-[16/10] rounded-[21px] bg-surface-secondary" />
      <div className="flex flex-col gap-3 px-3.5 pb-1.5 pt-5">
        <div className="h-5 w-3/4 rounded-md bg-surface-secondary" />
        <div className="h-4 w-full rounded-md bg-surface-secondary" />
        <div className="h-16 rounded-[18px] bg-surface-secondary" />
        <div className="h-12 rounded-full bg-surface-secondary" />
      </div>
    </div>
  );
}

const DELIVERY_ICON = { home_visit: House, home: House, clinic: Building2, online: Video };

/** Individual service card: picture (or brand banner), what it is, three numbers, and the way in */
export function ServiceCard({ service, locale, index = 0 }) {
  const t = useTranslations('patient.catalog');
  const td = useTranslations('patient.discovery');
  const ArrowIcon = locale === 'ar' ? ArrowLeft : ArrowRight;

  const title = serviceName(service, locale);
  const shortDesc = serviceShortDescription(service, locale);
  const catLabel = service.category ? pickLocalized(service.category.nameAr, service.category.nameEn, locale) : null;
  const cov = service.coverageGovernorates?.length ? coverageText(service.coverageGovernorates, locale) : null;
  const deliveryKey = deliveryTypeKey(service.deliveryType);
  const DeliveryIcon = DELIVERY_ICON[deliveryKey] || House;
  const number = new Intl.NumberFormat(locale === 'ar' ? 'ar-EG' : 'en-US');
  const money = (value) => {
    try {
      return new Intl.NumberFormat(locale === 'ar' ? 'ar-EG' : 'en-US', { style: 'currency', currency: service.currency || 'EGP', maximumFractionDigits: 0 }).format(value);
    } catch {
      return `${number.format(value)} ${service.currency || ''}`.trim();
    }
  };

  const stats = [];
  if (service.minPrice != null) stats.push({ key: 'price', icon: Wallet, iconClass: 'text-accent-orange', label: t('statPrice'), value: money(service.minPrice), hint: service.pricingUnit ? td(pricingUnitKey(service.pricingUnit)) : null });
  if (service.estimatedDurationMinutes) stats.push({ key: 'duration', icon: Clock, iconClass: 'text-primary', label: t('statDuration'), value: t('duration', { count: number.format(service.estimatedDurationMinutes) }) });
  if (service.providersCount != null) stats.push({ key: 'providers', icon: Users, iconClass: 'text-secondary', label: t('statProviders'), value: number.format(service.providersCount) });

  return (
    <div className="tg-pc-enter h-full" style={{ '--tg-pc-i': Math.min(index, 8) }}>
      <article className={cn('tg-pc', `tg-pc--${paletteOf(service.category?.id || service.id)}`)}>
        <div className="tg-sc-media">
          {photoSrc(service.imageUrl || service.category?.imageUrl) ? (
            <div className="tg-sc-media-img">
              <ServiceImage url={service.imageUrl || service.category?.imageUrl} className="size-full" />
            </div>
          ) : (
            <>
              <div className="tg-pc-banner" aria-hidden="true" />
              <span className="tg-sc-icon" aria-hidden="true">
                <Stethoscope className="size-14" strokeWidth={1.4} />
              </span>
            </>
          )}
          {catLabel ? <span className="tg-sc-chip">{catLabel}</span> : null}
        </div>

        <div className="tg-sc-head">
          <span className="tg-pc-pill">
            <span className="tg-pc-pill-icon">
              <DeliveryIcon aria-hidden="true" className="size-3.5" strokeWidth={2.2} />
            </span>
            {t(`delivery.${deliveryKey}`)}
          </span>
        </div>

        <div className="flex flex-1 flex-col gap-3 px-3.5 pb-1.5 pt-2">
          <div>
            <h2 className="text-lg leading-6 font-semibold text-content">{title}</h2>
            {shortDesc ? <p className="mt-1.5 line-clamp-2 text-sm leading-6 text-content-secondary">{shortDesc}</p> : null}
          </div>

          {cov ? (
            <p className="flex min-w-0 items-center gap-1 text-xs text-content-muted">
              <MapPin aria-hidden="true" className="size-3.5 shrink-0" strokeWidth={1.75} />
              <span className="truncate">{cov}</span>
            </p>
          ) : null}

          {stats.length ? (
            <div className="tg-pc-stats mt-auto" style={{ gridTemplateColumns: `repeat(${stats.length}, minmax(0, 1fr))` }}>
              {stats.map(({ key, icon: Icon, iconClass, label, value, hint }) => (
                <div key={key} className="tg-pc-stat">
                  <span className="inline-flex items-center gap-1 text-[11px] font-medium text-content-secondary">
                    <Icon aria-hidden="true" className={cn('size-3.5', iconClass)} strokeWidth={2.2} />
                    {label}
                  </span>
                  <span className="text-[15px] font-semibold text-content [font-variant-numeric:tabular-nums]">{value}</span>
                  {hint ? <span className="text-[11px] leading-4 text-content-muted">{hint}</span> : null}
                </div>
              ))}
            </div>
          ) : null}

          <div className={cn('pt-1', !stats.length && 'mt-auto')}>
            <Link
              href={`/services/${service.id}`}
              aria-label={t('viewProvidersAriaLabel', { service: title })}
              className={cn('tg-pc-cta w-full', tokens.focusRing)}
            >
              {td('details')}
              <ArrowIcon aria-hidden="true" className="tg-pc-cta-arrow size-4" strokeWidth={2} />
            </Link>
          </div>
        </div>
      </article>
    </div>
  );
}

/** Page number pills */
function Pagination({ page, totalPages, onPage, locale }) {
  const t = useTranslations('patient.catalog');
  const PrevIcon = locale === 'ar' ? ChevronRight : ChevronLeft;
  const NextIcon = locale === 'ar' ? ChevronLeft : ChevronRight;
  if (totalPages <= 1) return null;

  const pages = [];
  const delta = 2;
  for (let i = 1; i <= totalPages; i++) {
    if (i === 1 || i === totalPages || Math.abs(i - page) <= delta) {
      pages.push(i);
    } else if (pages[pages.length - 1] !== '…') {
      pages.push('…');
    }
  }

  return (
    <nav aria-label={t('paginationLabel')} className="flex items-center justify-center gap-1 pt-4">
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

      {pages.map((item, idx) =>
        item === '…' ? (
          <span key={`ellipsis-${idx}`} className={cn('px-2 text-sm', tokens.textMuted)}>
            …
          </span>
        ) : (
          <button
            key={item}
            type="button"
            onClick={() => onPage(item)}
            aria-current={item === page ? 'page' : undefined}
            className={cn(
              'inline-flex size-9 items-center justify-center rounded-lg text-sm font-medium transition-colors',
              tokens.focusRing,
              item === page ? tokens.inkButton : cn(tokens.ghostButton),
            )}
          >
            {item}
          </button>
        ),
      )}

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
    </nav>
  );
}

export function ServicesCatalogView({ initialCategoryId = '', initialGovernorate = '', initialQ = '' } = {}) {
  const t = useTranslations('patient.catalog');
  const locale = useLocale();
  const router = useRouter();
  const pathname = usePathname();
  const searchRef = useRef(null);

  const [categoryId, setCategoryId] = useState(initialCategoryId);
  const [governorate, setGovernorate] = useState(initialGovernorate);
  const [searchText, setSearchText] = useState(initialQ);
  const [page, setPage] = useState(1);

  const debouncedSearch = useDebounce(searchText, DEBOUNCE_MS);

  // Reset page when filters change
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { setPage(1); }, [debouncedSearch, categoryId, governorate]);

  // Sync URL parameters
  const syncUrl = useCallback(
    (params) => {
      const qs = new URLSearchParams();
      if (params.q) qs.set('q', params.q);
      if (params.categoryId) qs.set('category', params.categoryId);
      if (params.governorate) qs.set('governorate', params.governorate);
      const str = qs.toString();
      router.replace(str ? `${pathname}?${str}` : pathname, { scroll: false });
    },
    [pathname, router],
  );

  useEffect(() => {
    syncUrl({ q: debouncedSearch, categoryId, governorate });
  }, [debouncedSearch, categoryId, governorate, syncUrl]);

  const categoriesQuery = usePublicCategories();
  const servicesQuery = usePublicServices({
    categoryId: categoryId || undefined,
    governorate: governorate || undefined,
    q: debouncedSearch.trim() || undefined,
    page,
    limit: PAGE_SIZE,
  });

  const categories = categoriesQuery.data ?? [];
  const services = servicesQuery.data?.services ?? [];
  const total = servicesQuery.data?.total ?? 0;
  const totalPages = Math.ceil(total / PAGE_SIZE);

  const hasActiveFilter = !!(categoryId || governorate || debouncedSearch.trim());

  const governorateOptions = [
    { value: '', label: t('allGovernorates') },
    ...GOVERNORATES.map((item) => ({
      value: item.value,
      label: governorateLabel(item.value, locale),
    })),
  ];

  function resetFilters() {
    setCategoryId('');
    setGovernorate('');
    setSearchText('');
    setPage(1);
    searchRef.current?.focus();
  }

  return (
      <main
        id="main"
        className="mx-auto flex w-full max-w-[1120px] flex-1 flex-col gap-8 px-4 py-8 sm:px-6 lg:py-12"
      >
        <PageHero
          eyebrow={t('eyebrow')}
          title={t('title')}
          subtitle={t('subtitle')}
          links={[
            { href: '/providers', label: t('providersLink'), icon: Users, solid: true },
            { href: '/', label: t('backHome'), icon: ArrowLeft, flip: true },
          ]}
        />

        {/* Search + Filters panel - Calm healthcare search interface */}
        <section
          aria-label={t('filtersLabel')}
          className={cn(
            'flex flex-col gap-4 rounded-2xl border p-4 sm:p-5',
            tokens.surfaceAlt,
            tokens.border,
          )}
        >
          <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_240px]">
            {/* Search */}
            <div className="relative">
              <Search
                aria-hidden="true"
                className={cn(
                  'pointer-events-none absolute inset-y-0 start-3.5 my-auto size-4',
                  tokens.textMuted,
                )}
              />
              <input
                ref={searchRef}
                type="search"
                value={searchText}
                onChange={(e) => setSearchText(e.target.value)}
                placeholder={t('searchPlaceholder')}
                aria-label={t('searchLabel')}
                className={cn(
                  'h-10 w-full rounded-lg border ps-10 pe-4 text-sm outline-none transition-colors',
                  tokens.border,
                  tokens.surface,
                  tokens.text,
                  tokens.fieldFocus,
                  tokens.placeholder,

                )}
              />
            </div>

            {/* Governorate */}
            <Select
              aria-label={t('allGovernorates')}
              value={governorate}
              onChange={(e) => setGovernorate(e.target.value)}
              options={governorateOptions}
            />
          </div>

          {categoriesQuery.isError && <Alert tone="error"><Button variant="secondary" onClick={()=>categoriesQuery.refetch()}>{t('retry')}</Button>{t('errorLoading')}</Alert>}
          {/* Category chips */}
          {categories.length > 0 ? (
            <div className="flex flex-wrap gap-2" role="group" aria-label={t('categoriesLabel')}>
              <button
                type="button"
                onClick={() => setCategoryId('')}
                aria-pressed={categoryId === ''}
                className={cn(
                  'rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors',
                  categoryId === ''
                    ? cn(tokens.inkButton, 'border-transparent')
                    : cn(tokens.surfaceAlt, tokens.textSecondary, tokens.border, tokens.hoverFill),
                )}
              >
                {t('allCategories')}
              </button>
              {categories.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setCategoryId(cat.id)}
                  aria-pressed={categoryId === cat.id}
                  className={cn(
                    'rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors',
                    categoryId === cat.id
                      ? cn(tokens.inkButton, 'border-transparent')
                      : cn(tokens.surfaceAlt, tokens.textSecondary, tokens.border, tokens.hoverFill),
                  )}
                >
                  <span className="inline-flex items-center gap-1.5">{cat.imageUrl && <ServiceImage url={cat.imageUrl} className="size-5 rounded-md"/>}{categoryName(cat, locale)}</span>
                  {cat.servicesCount != null ? (
                    <span className={cn('ms-1.5 tabular-nums', tokens.textMuted)}>
                      ({cat.servicesCount})
                    </span>
                  ) : null}
                </button>
              ))}
            </div>
          ) : null}

          {/* Active filter indicator + reset */}
          {hasActiveFilter ? (
            <div className="flex items-center gap-3">
              <p className={cn('text-xs', tokens.textMuted)}>
                {t('resultsCount', { count: total })}
              </p>
              <button
                type="button"
                onClick={resetFilters}
                className={cn('text-xs font-medium underline-offset-2 hover:underline', tokens.textBrand)}
              >
                {t('clearFilters')}
              </button>
            </div>
          ) : null}
        </section>

        {/* Services grid */}
        {servicesQuery.isPending ? (
          <div
            aria-busy="true"
            aria-label={t('loading')}
            className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3"
          >
            {Array.from({ length: PAGE_SIZE }, (_, i) => (
              <ServiceCardSkeleton key={i} />
            ))}
          </div>
        ) : servicesQuery.isError ? (
          <Alert
            tone="error"
            action={
              <Button size="sm" variant="secondary" onClick={() => servicesQuery.refetch()}>
                {t('retry')}
              </Button>
            }
          >
            {t('errorLoading')}
          </Alert>
        ) : services.length === 0 ? (
          <EmptyState
            icon={Stethoscope}
            title={t('emptyTitle')}
            description={hasActiveFilter ? t('emptyFilterBody') : t('emptyBody')}
            action={
              hasActiveFilter ? (
                <Button variant="secondary" size="md" onClick={resetFilters}>
                  {t('clearFilters')}
                </Button>
              ) : null
            }
          />
        ) : (
          <>
            <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {services.map((service, index) => (
                <li key={service.id}>
                  <ServiceCard service={service} locale={locale} index={index} />
                </li>
              ))}
            </ul>

            {/* Results summary */}
            {total > PAGE_SIZE ? (
              <p className={cn('text-center text-sm', tokens.textMuted)}>
                {t('showingOf', { shown: (page - 1) * PAGE_SIZE + services.length, total })}
              </p>
            ) : null}

            <Pagination page={page} totalPages={totalPages} onPage={setPage} locale={locale} />
          </>
        )}
      </main>
  );
}
