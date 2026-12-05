'use client';

import {
  ArrowLeft,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Clock,
  MapPin,
  Search,
  Stethoscope,
  Users,
} from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { useRouter, usePathname } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert } from '@/components/ui/Alert';
import { Button, buttonVariants } from '@/components/ui/Button';
import { Select } from '@/components/ui/Select';
import { tokens } from '@/components/ui/tokens';
import { useMe } from '@/features/auth/hooks/useMe';
import { ROLES } from '@/features/auth/constants';
import { EmptyState } from '@/features/provider/components/common/EmptyState';
import { StatusBadge } from '@/features/provider/components/common/StatusBadge';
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
import { SiteHeader } from '@/features/site/components/SiteHeader';
import { Link } from '@/i18n/navigation';
import { cn } from '@/lib/utils/cn';
import { ServiceImage } from './ServiceImage';
import { usePublicCategories, usePublicServices } from '../hooks/usePublicCatalog';

/** Category color palette - stable by ID for consistent styling */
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

/** Skeleton card for the loading state */
function ServiceCardSkeleton() {
  return (
    <div
      aria-hidden="true"
      className={cn(
        'flex h-56 animate-pulse flex-col gap-3 rounded-2xl border p-5',
        tokens.surfaceAlt,
        tokens.border,
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="size-10 rounded-xl bg-line/60" />
        <div className="h-5 w-20 rounded-full bg-line/60" />
      </div>
      <div className="h-4 w-1/2 rounded bg-line/60" />
      <div className="h-5 w-3/4 rounded bg-line/60" />
      <div className="h-3 w-full rounded bg-line/60" />
      <div className="mt-auto h-9 rounded-lg bg-line/60" />
    </div>
  );
}

/** Individual service card — separated for reuse */
export function ServiceCard({ service, locale }) {
  const t = useTranslations('patient.catalog');
  const td = useTranslations('patient.discovery');
  const ArrowIcon = locale === 'ar' ? ArrowLeft : ArrowRight;

  const title = serviceName(service, locale);
  const shortDesc = serviceShortDescription(service, locale);
  const catLabel = service.category
    ? pickLocalized(service.category.nameAr, service.category.nameEn, locale)
    : null;
  const cov = service.coverageGovernorates?.length
    ? coverageText(service.coverageGovernorates, locale)
    : null;

  return (
    <article
      className={cn(
        'group flex h-full flex-col justify-between gap-4 rounded-2xl border p-4 transition-shadow duration-200 hover:shadow-md',
        tokens.surface,
        tokens.border,
      )}
    >
      <div className="flex flex-col gap-3">
        <ServiceImage url={service.imageUrl} className="aspect-[16/9] rounded-xl"/>
        {/* Top row: icon + delivery type badge */}
        <div className="flex items-start justify-between gap-2">
          <StatusBadge tone="neutral" dot={false}>
            {t(`delivery.${deliveryTypeKey(service.deliveryType)}`)}
          </StatusBadge>
        </div>

        {/* Category + name + description */}
        <div>
          {catLabel ? (
            <p className={cn('text-xs font-semibold tracking-wide', tokens.textBrand)}>{catLabel}</p>
          ) : null}
          <h2 className={cn('mt-0.5 text-lg leading-6 font-semibold', tokens.text)}>{title}</h2>
          {shortDesc ? (
            <p className={cn('mt-1.5 line-clamp-2 text-sm leading-6', tokens.textSecondary)}>{shortDesc}</p>
          ) : null}
        </div>

        {/* Meta: price + duration */}
        <div className={cn('flex flex-wrap gap-x-4 gap-y-1 text-xs', tokens.textSecondary)}>
          {service.minPrice != null ? (
            <span className={cn('font-semibold tabular-nums', tokens.text)}>
              {t('fromPrice', { price: service.minPrice, currency: service.currency })} {td(pricingUnitKey(service.pricingUnit))}
            </span>
          ) : null}
          {service.estimatedDurationMinutes ? (
            <span className="inline-flex items-center gap-1">
              <Clock aria-hidden="true" className="size-3.5" strokeWidth={1.75} />
              {t('duration', { count: service.estimatedDurationMinutes })}
            </span>
          ) : null}
        </div>

        {/* Provider count — real data from providersCount field */}
        {service.providersCount != null && service.providersCount > 0 ? (
          <span className={cn('inline-flex items-center gap-1 text-xs', tokens.textMuted)}>
            <Users aria-hidden="true" className="size-3.5" strokeWidth={1.75} />
            {t('providersCount', { count: service.providersCount })}
          </span>
        ) : null}

        {/* Coverage */}
        {cov ? (
          <p className={cn('flex items-start gap-1.5 text-xs', tokens.textMuted)}>
            <MapPin aria-hidden="true" className="mt-0.5 size-3.5 shrink-0" strokeWidth={1.75} />
            <span className="line-clamp-1">{cov}</span>
          </p>
        ) : null}
      </div>

      <Link
        href={`/services/${service.id}`}
        aria-label={t('viewProvidersAriaLabel', { service: title })}
        className={cn(buttonVariants({ variant: 'ink', size: 'md' }), 'w-full justify-between')}
      >
        <span>{td('details')}</span>
        <ArrowIcon aria-hidden="true" className="size-4" strokeWidth={1.75} />
      </Link>
    </article>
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
  const td = useTranslations('patient.discovery');
  const locale = useLocale();
  const router = useRouter();
  const pathname = usePathname();
  const me = useMe();
  const isPatientSignedIn = me.data?.role === ROLES.PATIENT;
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
    <>
      <SiteHeader signedIn={isPatientSignedIn} />
      <main
        id="main"
        className="mx-auto flex w-full max-w-[1120px] flex-1 flex-col gap-8 px-4 py-8 sm:px-6 lg:py-12"
      >
        {/* Page heading */}
        <header className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className={cn('text-sm font-semibold tracking-wide', tokens.textBrand)}>{t('eyebrow')}</p>
            <Link href="/" className={cn('text-sm font-medium', tokens.quietLink)}>
              {t('backHome')}
            </Link>
            <Link href="/providers" className="text-sm font-medium text-primary">{td('directoryTitle')}</Link>
          </div>
          <h1 className={cn('text-[28px] leading-9 font-semibold sm:text-[34px] sm:leading-10', tokens.text)}>
            {t('title')}
          </h1>
          <p className={cn('max-w-[60ch] text-base leading-7', tokens.textSecondary)}>{t('subtitle')}</p>
        </header>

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
                  {categoryName(cat, locale)}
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
              {services.map((service) => (
                <li key={service.id}>
                  <ServiceCard service={service} locale={locale} />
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
    </>
  );
}
