'use client';

import { useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { ClipboardPlus, Search, Stethoscope } from 'lucide-react';
import { Alert } from '@/components/ui/Alert';
import { Button, buttonVariants } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { tokens } from '@/components/ui/tokens';
import { PATIENT_ROUTES } from '@/features/patient/constants/routes';
import { categoryName, serviceName, serviceShortDescription } from '@/features/provider/lib/catalog';
import { usePublicServices } from '@/features/service-catalog/hooks/usePublicCatalog';
import { Link } from '@/i18n/navigation';
import { cn } from '@/lib/utils/cn';
import { RequestSheet } from './RequestSheet';

const PAGE_SIZE = 12;

/** Select a real, published service, then reuse the platform's existing guarded request form. */
export function NewPatientRequestView() {
  const t = useTranslations('patient.newRequest');
  const tc = useTranslations('patient.catalog');
  const tr = useTranslations('patient.requests');
  const locale = useLocale();
  const [input, setInput] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState(null);
  const query = usePublicServices({ q: search || undefined, page, limit: PAGE_SIZE });
  const services = query.data?.services ?? [];
  const totalPages = Math.max(1, Math.ceil((query.data?.total ?? 0) / PAGE_SIZE));

  function searchServices(event) {
    event.preventDefault();
    setPage(1);
    setSearch(input.trim());
  }

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-2 py-5 sm:px-4 lg:py-8">
      <header className={cn('flex flex-wrap items-start justify-between gap-4 rounded-2xl border p-5 sm:p-7', tokens.border, tokens.surface)}>
        <div className="flex min-w-0 items-start gap-3">
          <span className={cn('grid size-12 shrink-0 place-items-center rounded-2xl', tokens.fillBrandSoft, tokens.textBrand)}>
            <ClipboardPlus aria-hidden="true" className="size-6" />
          </span>
          <div>
            <h1 className={cn('text-2xl font-semibold tracking-tight', tokens.text)}>{t('title')}</h1>
            <p className={cn('mt-1 text-sm leading-6', tokens.textSecondary)}>{t('subtitle')}</p>
          </div>
        </div>
        <Link href={PATIENT_ROUTES.requests} className={buttonVariants({ variant: 'secondary', size: 'md' })}>
          {tr('title')}
        </Link>
      </header>
      <section aria-labelledby="request-service-heading" className={cn('space-y-4 rounded-2xl border p-4 sm:p-6', tokens.border, tokens.surface)}>
        <h2 id="request-service-heading" className={cn('text-lg font-semibold', tokens.text)}>{t('chooseService')}</h2>
        <form onSubmit={searchServices} role="search" className="flex flex-wrap gap-2 sm:flex-nowrap">
          <div className="relative min-w-0 flex-1 basis-full sm:basis-auto">
            <Search aria-hidden="true" className={cn('pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2', tokens.textMuted)} />
            <Input type="search" value={input} onChange={(event) => setInput(event.target.value)} maxLength={80}
              aria-label={tc('searchLabel')} placeholder={tc('searchPlaceholder')} className="ps-10" />
          </div>
          <Button type="submit" size="md">{t('search')}</Button>
          {search || input ? <Button size="md" variant="secondary" onClick={() => { setInput(''); setSearch(''); setPage(1); }}>{tc('clearFilters')}</Button> : null}
        </form>
        {query.isPending ? (
          <div role="status" aria-busy="true" className="grid gap-3 sm:grid-cols-2">
            <span className="sr-only">{tc('loading')}</span>
            {Array.from({ length: 4 }, (_, i) => <div key={i} aria-hidden="true" className={cn('h-28 animate-pulse rounded-xl', tokens.surfaceAlt)} />)}
          </div>
        ) : query.isError ? (
          <Alert tone="error" action={<Button variant="secondary" size="sm" onClick={() => query.refetch()}>{tc('retry')}</Button>}>{tc('errorLoading')}</Alert>
        ) : services.length ? (
          <ul className="grid gap-3 sm:grid-cols-2">
            {services.map((service) => (
              <li key={service.id} className={cn('flex flex-col gap-3 rounded-xl border p-4', tokens.border, tokens.surface)}>
                <div className="flex min-w-0 gap-3">
                  <span className={cn('grid size-10 shrink-0 place-items-center rounded-xl', tokens.fillBrandSoft, tokens.textBrand)}><Stethoscope aria-hidden="true" className="size-5" /></span>
                  <div className="min-w-0 flex-1">
                    <h3 className={cn('break-words font-semibold', tokens.text)}>{serviceName(service, locale)}</h3>
                    {service.category ? <p className={cn('mt-1 text-xs', tokens.textMuted)}>{categoryName(service.category, locale)}</p> : null}
                    {serviceShortDescription(service, locale) ? <p className={cn('mt-2 line-clamp-2 text-sm leading-5', tokens.textSecondary)}>{serviceShortDescription(service, locale)}</p> : null}
                  </div>
                </div>
                <Button size="md" className="mt-auto self-start" onClick={() => setSelected(service)} aria-label={t('selectServiceLabel', { service: serviceName(service, locale) })}>{t('selectService')}</Button>
              </li>
            ))}
          </ul>
        ) : (
          <div className={cn('rounded-xl border p-6 text-center', tokens.border, tokens.surfaceAlt)}>
            <p className={cn('font-semibold', tokens.text)}>{tc('emptyTitle')}</p>
            <p className={cn('mt-2 text-sm', tokens.textSecondary)}>{tc('emptyBody')}</p>
            {page > 1 ? <Button className="mt-4" size="sm" variant="secondary" onClick={() => setPage(1)}>{t('firstPage')}</Button> : null}
          </div>
        )}
        {!query.isError && !query.isPending && totalPages > 1 ? (
          <nav aria-label={tc('paginationLabel')} className="flex flex-wrap items-center justify-between gap-2">
            <Button variant="secondary" size="sm" disabled={page <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))}>{tc('prevPage')}</Button>
            <span className={cn('text-sm tabular-nums', tokens.textSecondary)}>{t('page', { page, total: totalPages })}</span>
            <Button variant="secondary" size="sm" disabled={page >= totalPages} onClick={() => setPage((p) => Math.min(totalPages, p + 1))}>{tc('nextPage')}</Button>
          </nav>
        ) : null}
      </section>
      {selected ? <RequestSheet key={selected.id} open={true} onOpenChange={(open) => { if (!open) setSelected(null); }} service={selected} returnTo={PATIENT_ROUTES.newRequest} /> : null}
    </div>
  );
}
