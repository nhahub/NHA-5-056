'use client';

import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Search,
  Stethoscope,
} from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { useRouter, usePathname } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { Select } from '@/components/ui/Select';
import { tokens } from '@/components/ui/tokens';
import { useMe } from '@/features/auth/hooks/useMe';
import { ROLES } from '@/features/auth/constants';
import { EmptyState } from '@/features/provider/components/common/EmptyState';
import { GOVERNORATES, governorateLabel } from '@/features/provider/constants/egypt-areas';
import { SiteHeader } from '@/features/site/components/SiteHeader';
import { PageHero } from '@/features/site/components/PageHero';
import { cn } from '@/lib/utils/cn';
import { usePatientProfileQuery, useRankedDirectory } from '@/features/patient-profile/hooks/usePatientProfile';
import { useProviders } from '../hooks/useProviders';
import { DEFAULT_RANKED_FILTERS, activeFilterCount, cleanRankedFilters, rankedQuery } from '../lib/ranked-filters.mjs';
import { FollowScope } from '@/features/providers/components/FollowControl';
import { ProviderCard, ProviderCardSkeleton } from './ProviderCard';
import { RankedFilters } from './RankedFilters';

const PAGE_SIZE = 12;
const DEBOUNCE_MS = 350;
const PUBLIC_SORTS = ['rating', 'experience', 'reviews'];

function useDebounce(value, delay) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);
  return debounced;
}

/** Loading placeholder the size of a provider card (theme colors, so it works in dark mode too) */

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
  initialSort = '',
} = {}) {
  const t = useTranslations('patient.serviceDetail');
  const td = useTranslations('patient.discovery');
  const locale = useLocale();
  const router = useRouter();
  const pathname = usePathname();
  const me = useMe();
  const isPatientSignedIn = me.data?.role === ROLES.PATIENT;
  // Signed-in patients get the directory ranked for them (best match, nearest...); visitors get the public search.
  const meReady = !me.isPending;
  const rankedMode = meReady && isPatientSignedIn;
  const searchRef = useRef(null);

  const [searchText, setSearchText] = useState(initialQ);
  const [governorate, setGovernorate] = useState(initialGovernorate);
  const [minRating, setMinRating] = useState(initialMinRating);
  const [sort, setSort] = useState(PUBLIC_SORTS.includes(initialSort) ? initialSort : 'rating');
  const [rankedFilters, setRankedFilters] = useState(() =>
    cleanRankedFilters({ sort: initialSort || 'best_match', governorate: initialGovernorate, minRating: initialMinRating }),
  );
  const [page, setPage] = useState(1);

  const debouncedSearch = useDebounce(searchText, DEBOUNCE_MS);

  // Reset page when filters change
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { setPage(1); }, [debouncedSearch, governorate, minRating, sort, rankedFilters]);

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

  const urlGovernorate = rankedMode ? rankedFilters.governorate : governorate;
  const urlMinRating = rankedMode ? rankedFilters.minRating : minRating;
  const urlSort = rankedMode ? (rankedFilters.sort === 'best_match' ? '' : rankedFilters.sort) : sort;
  useEffect(() => {
    if (!meReady) return;
    syncUrl({ q: debouncedSearch, governorate: urlGovernorate, minRating: urlMinRating, sort: urlSort });
  }, [meReady, debouncedSearch, urlGovernorate, urlMinRating, urlSort, syncUrl]);

  const publicQuery = useProviders(
    {
      q: debouncedSearch.trim() || undefined,
      governorate: governorate || undefined,
      minRating: minRating ? parseInt(minRating, 10) : undefined,
      sort: sort || undefined,
      page,
      limit: PAGE_SIZE,
    },
    { enabled: meReady && !rankedMode },
  );
  const rankedResult = useRankedDirectory(
    rankedQuery(rankedFilters, { q: debouncedSearch.trim() || undefined, page, limit: PAGE_SIZE }),
    { enabled: rankedMode },
  );
  const profileQuery = usePatientProfileQuery({ enabled: rankedMode });
  const hasLocation = Boolean(profileQuery.data?.profile?.location?.governorate);
  const providersQuery = rankedMode ? rankedResult : publicQuery;

  const providers = providersQuery.data?.providers ?? [];
  const total = providersQuery.data?.total ?? 0;
  const totalPages = Math.ceil(total / PAGE_SIZE);

  const hasActiveFilter = rankedMode
    ? Boolean(activeFilterCount(rankedFilters) || debouncedSearch.trim())
    : Boolean(governorate || minRating || debouncedSearch.trim());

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
    setRankedFilters(DEFAULT_RANKED_FILTERS);
    setPage(1);
    searchRef.current?.focus();
  }

  return (
    <>
      <SiteHeader />
      <main
        id="main"
        className="mx-auto flex w-full max-w-[1120px] flex-1 flex-col gap-8 px-4 py-8 sm:px-6 lg:py-12"
      >
        <PageHero
          eyebrow={td('directoryEyebrow')}
          title={td('directoryTitle')}
          subtitle={td('directoryDescription')}
          links={[
            { href: '/services', label: td('browseServices'), icon: Stethoscope, solid: true },
            { href: '/', label: td('backHome'), icon: ArrowLeft, flip: true },
          ]}
        />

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

          {/* Filter row: ranked for a signed-in patient, public otherwise */}
          {rankedMode ? (
            <RankedFilters idPrefix="directory" value={rankedFilters} onChange={setRankedFilters} hasLocation={hasLocation} />
          ) : <div className="grid gap-3 sm:grid-cols-3">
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
          </div>}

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
        {!meReady || providersQuery.isLoading ? (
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
