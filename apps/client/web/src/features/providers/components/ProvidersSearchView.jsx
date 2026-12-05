'use client';

import {
  ArrowLeft,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  MapPin,
  Search,
  Star,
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
import { GOVERNORATES, governorateLabel } from '@/features/provider/constants/egypt-areas';
import { pickLocalized } from '@/features/provider/lib/catalog';
import { SiteHeader } from '@/features/site/components/SiteHeader';
import { Link } from '@/i18n/navigation';
import { cn } from '@/lib/utils/cn';
import { useProviders, useProviderReviews } from '../hooks/useProviders';
import { FollowScope } from '@/features/providers/components/FollowControl';
import { ProviderCard } from './ProviderCard';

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

/** Skeleton card for the loading state - matches compact horizontal card design */
function ProviderCardSkeleton() {
  return (
    <div
      aria-hidden="true"
      style={{
        maxWidth: '400px',
        padding: '16px',
        borderRadius: '20px',
        border: '1px solid #E5EEF0',
        background: '#FFFFFF',
        boxShadow: '0 4px 16px rgba(20, 65, 75, 0.08)',
      }}
      className="animate-pulse flex items-center gap-3"
    >
      {/* Left: circular image skeleton (76px like the card) */}
      <div
        className="shrink-0 rounded-full"
        style={{
          width: '76px',
          height: '76px',
          background: 'linear-gradient(135deg, #D4F5F0, #BEEEE9)',
        }}
      />

      {/* Right: content skeleton */}
      <div className="flex-1 min-w-0 flex flex-col gap-2">
        {/* Top: name + rating */}
        <div className="flex items-start justify-between gap-2">
          <div className="h-5 w-36 rounded bg-gray-200" />
          <div className="h-7 w-14 rounded-full bg-gray-200" />
        </div>

        {/* Specialty */}
        <div className="h-4 w-32 rounded bg-gray-200" />

        {/* Bottom: experience + location */}
        <div className="flex items-center gap-3">
          <div className="h-4 w-20 rounded bg-gray-200" />
          <div className="h-4 w-16 rounded bg-gray-200" />
        </div>
      </div>

      {/* Arrow */}
      <div className="h-9 w-9 shrink-0 rounded-full bg-gray-200" />
    </div>
  );
}

/** Page number pills */
function Pagination({ page, totalPages, onPage, locale }) {
  const t = useTranslations('patient.serviceDetail');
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

export function ProvidersSearchView({
  initialQ = '',
  initialGovernorate = '',
  initialMinRating = '',
  initialSort = 'rating',
} = {}) {
  const t = useTranslations('patient.serviceDetail');
  const td = useTranslations('patient.discovery');
  const locale = useLocale();
  const router = useRouter();
  const pathname = usePathname();
  const me = useMe();
  const isPatientSignedIn = me.data?.role === ROLES.PATIENT;
  const searchRef = useRef(null);

  const [searchText, setSearchText] = useState(initialQ);
  const [governorate, setGovernorate] = useState(initialGovernorate);
  const [minRating, setMinRating] = useState(initialMinRating);
  const [sort, setSort] = useState(initialSort);
  const [page, setPage] = useState(1);

  const debouncedSearch = useDebounce(searchText, DEBOUNCE_MS);

  // Reset page when filters change
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { setPage(1); }, [debouncedSearch, governorate, minRating, sort]);

  // Sync URL parameters
  const syncUrl = useCallback(
    (params) => {
      const qs = new URLSearchParams();
      if (params.q) qs.set('q', params.q);
      if (params.governorate) qs.set('governorate', params.governorate);
      if (params.minRating) qs.set('minRating', params.minRating);
      if (params.sort) qs.set('sort', params.sort);
      const str = qs.toString();
      router.replace(str ? `${pathname}?${str}` : pathname, { scroll: false });
    },
    [pathname, router],
  );

  useEffect(() => {
    syncUrl({ q: debouncedSearch, governorate, minRating, sort });
  }, [debouncedSearch, governorate, minRating, sort, syncUrl]);

  const providersQuery = useProviders({
    q: debouncedSearch.trim() || undefined,
    governorate: governorate || undefined,
    minRating: minRating ? parseInt(minRating, 10) : undefined,
    sort: sort || undefined,
    page,
    limit: PAGE_SIZE,
  });

  const providers = providersQuery.data?.providers ?? [];
  const total = providersQuery.data?.total ?? 0;
  const totalPages = Math.ceil(total / PAGE_SIZE);

  const hasActiveFilter = !!(governorate || minRating || debouncedSearch.trim());

  const governorateOptions = [
    { value: '', label: t('filterGovernorate') },
    ...GOVERNORATES.map((item) => ({
      value: item.value,
      label: governorateLabel(item.value, locale),
    })),
  ];

  const ratingOptions = [
    { value: '', label: td('allRatings') },
    { value: '5', label: td('minimumStars',{count:5}) },
    { value: '4', label: td('minimumStars',{count:4}) },
    { value: '3', label: td('minimumStars',{count:3}) },
  ];

  const sortOptions = [
    { value: 'rating', label: t('sortRating') },
    { value: 'experience', label: t('sortExperience') },
    { value: 'reviews', label: t('sortReviews') },
  ];

  function resetFilters() {
    setSearchText('');
    setGovernorate('');
    setMinRating('');
    setSort('rating');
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
            <p className={cn('text-sm font-semibold tracking-wide', tokens.textBrand)}>
              {td('directoryEyebrow')}
            </p>
            <Link href="/" className={cn('text-sm font-medium', tokens.quietLink)}>
              {td('backHome')}
            </Link>
          </div>
          <h1 className={cn('text-[28px] leading-9 font-semibold sm:text-[34px] sm:leading-10', tokens.text)}>
            {td('directoryTitle')}
          </h1>
          <p className={cn('max-w-[60ch] text-base leading-7', tokens.textSecondary)}>
            {td('directoryDescription')}
          </p>
        </header>

        {/* Search + Filters panel */}
        <section
          aria-label={td('filters')}
          className={cn('flex flex-col gap-4 rounded-2xl border p-4 sm:p-5', tokens.surface, tokens.border)}
        >
          <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_auto]">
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
                placeholder={td('searchProviders')}
                aria-label={td('searchProviders')}
                className={cn(
                  'h-10 w-full rounded-lg border ps-10 pe-4 text-sm outline-none transition-colors',
                  tokens.border,
                  tokens.surface,
                  tokens.text,
                  tokens.fieldFocus,
                  tokens.placeholder,
                  'bg-transparent',
                )}
              />
            </div>
          </div>

          {/* Filter row */}
          <div className="grid gap-3 sm:grid-cols-3">
            <Select
              aria-label={t('filterGovernorate')}
              value={governorate}
              onChange={(e) => setGovernorate(e.target.value)}
              options={governorateOptions}
            />
            <Select
              aria-label={td('allRatings')}
              value={minRating}
              onChange={(e) => setMinRating(e.target.value)}
              options={ratingOptions}
            />
            <Select
              aria-label={t('sortLabel')}
              value={sort}
              onChange={(e) => setSort(e.target.value)}
              options={sortOptions}
            />
          </div>

          {/* Clear filters button */}
          {hasActiveFilter ? (
            <div className="flex items-center gap-2">
              <Button variant="ghost" size="sm" onClick={resetFilters}>
                {t('clearFilters')}
              </Button>
              <span className={cn('text-xs', tokens.textMuted)}>
                {td('results',{count:total})}
              </span>
            </div>
          ) : null}
        </section>

        {/* Results */}
        {providersQuery.isLoading ? (
          <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: PAGE_SIZE }).map((_, i) => (
              <ProviderCardSkeleton key={i} />
            ))}
          </section>
        ) : providersQuery.isError ? (
          <Alert tone="error" title={t('errorLoading')}>
            <Button variant="secondary" size="sm" onClick={() => providersQuery.refetch()}>
              {td('retry')}
            </Button>
          </Alert>
        ) : providers.length === 0 ? (
          <EmptyState
            title={t('noProvidersTitle')}
            description={t('noProvidersBody')}
            action={
              hasActiveFilter ? (
                <Button variant="secondary" onClick={resetFilters}>
                  {t('clearFilters')}
                </Button>
              ) : null
            }
          />
        ) : (
          <section>
            <FollowScope providers={providers}><div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {providers.map((provider, index) => (
                <ProviderCard key={provider.id} provider={provider} locale={locale} index={index} />
              ))}
            </div></FollowScope>

            {/* Pagination */}
            {totalPages > 1 ? <Pagination page={page} totalPages={totalPages} onPage={setPage} locale={locale} /> : null}

            {/* Results summary */}
            {total > 0 ? (
              <p className={cn('mt-6 text-center text-sm', tokens.textMuted)}>
                {td('showing',{shown:providers.length,total})}
              </p>
            ) : null}
          </section>
        )}
      </main>
    </>
  );
}
