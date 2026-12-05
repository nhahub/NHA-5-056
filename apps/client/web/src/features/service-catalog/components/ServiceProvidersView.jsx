'use client';

import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  ListFilter,
  MapPin,
  Users,
} from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { useState } from 'react';
import { toast } from 'sonner';
import { Alert } from '@/components/ui/Alert';
import { Button, buttonVariants } from '@/components/ui/Button';
import { Field } from '@/components/ui/Field';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Textarea } from '@/components/ui/Textarea';
import { tokens } from '@/components/ui/tokens';
import { AUTH_ROUTES, ROLES } from '@/features/auth/constants';
import { useMe } from '@/features/auth/hooks/useMe';
import { EmptyState } from '@/features/provider/components/common/EmptyState';
import { Sheet } from '@/features/provider/components/common/Sheet';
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
import { publicProfilePath } from '@/features/provider/lib/slug';
import {
  useCreateDirectRequest,
  useCreatePublicRequest,
} from '@/features/service-requests/hooks/usePatientRequests';
import { SiteHeader } from '@/features/site/components/SiteHeader';
import { Link, usePathname } from '@/i18n/navigation';
import { cn } from '@/lib/utils/cn';
import { FollowScope } from '@/features/providers/components/FollowControl';
import { ProviderCard } from '@/features/providers/components/ProviderCard';
import { ServiceImage } from './ServiceImage';
import { usePublicService, useServiceApprovedProviders } from '../hooks/usePublicCatalog';

const PROVIDER_PAGE_SIZE = 10;

const normalizeAreaKey = (value) =>
  String(value || '').trim().toLowerCase().replace(/[\s_-]+/g, '');

function defaultTomorrowDate() {
  const dt = new Date(Date.now() + 24 * 60 * 60 * 1000);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
}

/** Provider card skeleton */
function ProviderSkeleton() {
  return (
    <div
      aria-hidden="true"
      className={cn(
        'h-44 animate-pulse rounded-2xl border',
        tokens.surfaceAlt,
        tokens.border,
      )}
    />
  );
}

/** Provider list with pagination */
function ProviderList({ providers, total, page, onPage, onRequest, locale, t }) {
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
  const tf = useTranslations('patient.requestForm');
  const to = useTranslations('patient.offers');
  const te = useTranslations('patient.errors');
  const locale = useLocale();
  const pathname = usePathname();
  const me = useMe();
  const isPatientSignedIn = me.data?.role === ROLES.PATIENT;
  const BackArrow = locale === 'ar' ? ArrowRight : ArrowLeft;

  // Provider filters
  const [governorateFilter, setGovernorateFilter] = useState('');
  const [sort, setSort] = useState('rating');
  const [providerPage, setProviderPage] = useState(1);

  // Request sheet state
  const [sheetOpen, setSheetOpen] = useState(false);
  const [targetProvider, setTargetProvider] = useState(null);
  const [submittedRequest, setSubmittedRequest] = useState(false);
  const [budget, setBudget] = useState('');
  const [preferredDate, setPreferredDate] = useState('');
  const [preferredTime, setPreferredTime] = useState('14:00');
  const [addressGovernorate, setAddressGovernorate] = useState('');
  const [city, setCity] = useState('');
  const [street, setStreet] = useState('');
  const [buildingNumber, setBuildingNumber] = useState('');
  const [apartmentNumber, setApartmentNumber] = useState('');
  const [description, setDescription] = useState('');
  const [notes, setNotes] = useState('');
  const [formError, setFormError] = useState('');

  const serviceQuery = usePublicService(serviceId);
  const providersQuery = useServiceApprovedProviders(serviceId, {
    governorate: governorateFilter || undefined,
    sort,
    page: providerPage,
    limit: PROVIDER_PAGE_SIZE,
  });

  const createDirect = useCreateDirectRequest();
  const createPublic = useCreatePublicRequest();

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

  const openRequestSheet = (provider = null) => {
    setTargetProvider(provider);
    setSubmittedRequest(false);
    setFormError('');
    setBudget(service?.minPrice != null ? String(service.minPrice) : '');
    setPreferredDate((prev) => prev || defaultTomorrowDate());
    setPreferredTime((prev) => prev || '14:00');

    const providerCov = (provider?.coverage ?? service?.coverageGovernorates ?? []).map(normalizeAreaKey);
    const matchingGov = GOVERNORATES.find((g) => providerCov.includes(normalizeAreaKey(g.value)));
    setAddressGovernorate((prev) => {
      if (prev && (!providerCov.length || providerCov.includes(normalizeAreaKey(prev)))) return prev;
      return governorateFilter || matchingGov?.value || GOVERNORATES[0].value;
    });
    setSheetOpen(true);
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setFormError('');

    const minPrice = Number(service?.minPrice ?? 0);
    const parsedBudget = Number(budget);
    if (!Number.isFinite(parsedBudget) || parsedBudget < minPrice) {
      setFormError(tf('validationBudget', { min: minPrice }));
      return;
    }
    if (!addressGovernorate || city.trim().length < 2 || street.trim().length < 2 || !preferredDate || !preferredTime) {
      setFormError(tf('validationRequired'));
      return;
    }
    if (description.trim().length < 10) {
      setFormError(tf('validationDescription'));
      return;
    }

    if (targetProvider) {
      setFormError(tf('directUnavailable'));
      return;
    }

    const payload = {
      ...(targetProvider ? { providerId: targetProvider.id } : {}),
      catalogId: service.id,
      budget: parsedBudget,
      preferredDate,
      preferredTime,
      description: description.trim(),
      notes: notes.trim() || undefined,
      address: {
        governorate: addressGovernorate,
        city: city.trim(),
        street: street.trim(),
        buildingNumber: buildingNumber.trim() || undefined,
        apartmentNumber: apartmentNumber.trim() || undefined,
      },
    };

    try {
      if (targetProvider) {
        await createDirect.mutateAsync(payload);
        toast.success(tf('successDirect'));
      } else {
        const created = await createPublic.mutateAsync(payload);
        setSubmittedRequest(String(created._id || created.id));
        toast.success(tf('successOpen'));
      }
      // Public creation records the server-returned request reference above.
    } catch (error) {
      const code = error?.code;
      const localized = code && te.has(code) ? te(code) : null;
      setFormError(localized || error?.message || te('fallback'));
    }
  };

  const filterGovernorateOptions = [
    { value: '', label: tc('allGovernorates') },
    ...GOVERNORATES.map((item) => ({
      value: item.value,
      label: governorateLabel(item.value, locale),
    })),
  ];

  const allowedCoverageNorm = (
    targetProvider?.coverage?.length
      ? targetProvider.coverage
      : service?.coverageGovernorates?.length
        ? service.coverageGovernorates
        : []
  ).map(normalizeAreaKey);

  const allowedFormGovs = allowedCoverageNorm.length
    ? GOVERNORATES.filter((g) => allowedCoverageNorm.includes(normalizeAreaKey(g.value)))
    : GOVERNORATES;

  const formGovernorateOptions = (allowedFormGovs.length ? allowedFormGovs : GOVERNORATES).map((item) => ({
    value: item.value,
    label: governorateLabel(item.value, locale),
  }));

  const sortOptions = [
    { value: 'rating', label: t('sortRating') },
    { value: 'experience', label: t('sortExperience') },
    { value: 'reviews', label: t('sortReviews') },
  ];

  const saving = createDirect.isPending || createPublic.isPending;

  return (
    <>
      <SiteHeader signedIn={isPatientSignedIn} />
      <main
        id="main"
        className="mx-auto flex w-full max-w-[1120px] flex-1 flex-col gap-8 px-4 py-8 sm:px-6 lg:py-12"
      >
        {/* Breadcrumb back */}
        <div>
          <Link
            href="/services"
            className={cn('inline-flex items-center gap-1.5 text-sm font-medium', tokens.quietLink)}
          >
            <BackArrow aria-hidden="true" className="size-4" strokeWidth={1.75} />
            <span>{t('backToCatalog')}</span>
          </Link>
        </div>

        {serviceQuery.isPending ? (
          <div
            aria-busy="true"
            className={cn('h-52 animate-pulse rounded-2xl border', tokens.surfaceAlt, tokens.border)}
          />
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
              className={cn('rounded-2xl border p-6 sm:p-8', tokens.surface, tokens.border)}
            >
              <ServiceImage url={service.imageUrl} priority className="mb-6 aspect-[16/7] max-h-80 rounded-xl"/>
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="max-w-[68ch] space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    {service.category ? (
                      <StatusBadge tone="brand" dot={false}>
                        {pickLocalized(service.category.nameAr, service.category.nameEn, locale)}
                      </StatusBadge>
                    ) : null}
                    {service.providersCount != null ? (
                      <StatusBadge tone="success">
                        {t('approvedCount', { count: service.providersCount })}
                      </StatusBadge>
                    ) : null}
                  </div>
                  <h1
                    id="service-heading"
                    className={cn('text-[28px] leading-9 font-semibold sm:text-[32px]', tokens.text)}
                  >
                    {serviceName(service, locale)}
                  </h1>
                  {serviceDescription(service, locale) ||
                  service.shortDescriptionEn ||
                  service.shortDescriptionAr ? (
                    <p className={cn('text-base leading-7', tokens.textSecondary)}>
                      {serviceDescription(service, locale) ||
                        pickLocalized(service.shortDescriptionAr, service.shortDescriptionEn, locale)}
                    </p>
                  ) : null}
                </div>

                <Button variant="ink" size="md" onClick={() => openRequestSheet(null)}>
                  {t('requestOpenCta')}
                </Button>
              </div>

              {/* Service meta */}
              <dl className="mt-6 grid gap-4 border-t pt-5 sm:grid-cols-2 lg:grid-cols-4">
                {service.minPrice!=null && <div>
                  <dt className={cn('text-xs font-medium', tokens.textMuted)}>{t('minPrice')}</dt>
                  <dd className={cn('mt-1 text-base font-semibold tabular-nums', tokens.text)}>
                    {service.minPrice} {service.currency} <span className="text-sm font-normal text-content-secondary">{td(pricingUnitKey(service.pricingUnit))}</span>
                  </dd>
                </div>}
                {service.estimatedDurationMinutes ? (
                  <div>
                    <dt className={cn('text-xs font-medium', tokens.textMuted)}>{t('estimatedDuration')}</dt>
                    <dd className={cn('mt-1 flex items-center gap-1.5 text-base font-semibold', tokens.text)}>
                      <Clock aria-hidden="true" className="size-4" strokeWidth={1.75} />
                      {tc('duration', { count: service.estimatedDurationMinutes })}
                    </dd>
                  </div>
                ) : null}
                <div>
                  <dt className={cn('text-xs font-medium', tokens.textMuted)}>{t('deliveryType')}</dt>
                  <dd className={cn('mt-1 text-base font-semibold', tokens.text)}>
                    {tc(`delivery.${deliveryTypeKey(service.deliveryType)}`)}
                  </dd>
                </div>
                {service.coverageGovernorates?.length ? (
                  <div>
                    <dt className={cn('text-xs font-medium', tokens.textMuted)}>{t('coverage')}</dt>
                    <dd className={cn('mt-1 text-sm font-medium', tokens.text)}>
                      {coverageText(service.coverageGovernorates, locale)}
                    </dd>
                  </div>
                ) : null}
              </dl>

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

                <div className="flex flex-wrap items-center gap-2">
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
                </div>
              </div>

              {/* Provider results */}
              {providersQuery.isPending ? (
                <div
                  aria-busy="true"
                  aria-label={t('loading')}
                  className="grid gap-4 md:grid-cols-2"
                >
                  {Array.from({ length: 4 }, (_, i) => (
                    <ProviderSkeleton key={i} />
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
                    <Button variant="ink" onClick={() => openRequestSheet(null)}>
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
                  onRequest={openRequestSheet}
                  locale={locale}
                  t={t}
                />
              )}
            </section>
          </>
        )}
      </main>

      {/* ── Service Request Sheet ── */}
      <Sheet
        open={sheetOpen}
        onOpenChange={setSheetOpen}
        title={
          targetProvider
            ? tf('directTitle', { provider: targetProvider.fullName })
            : tf('openTitle')
        }
        description={
          service
            ? `${tf('serviceLabel')}: ${serviceName(service, locale)}`
            : undefined
        }
        closeLabel={tf('cancel')}
        footer={
          submittedRequest ? (
            <>
              <Button variant="secondary" onClick={() => setSheetOpen(false)}>
                {tf('cancel')}
              </Button>
              <Link
                href={`/patient/requests/${submittedRequest}`}
                className={buttonVariants({ variant: 'ink', size: 'md' })}
              >
                {to('viewRequest')}
              </Link>
            </>
          ) : !isPatientSignedIn ? (
            <>
              <Button variant="secondary" onClick={() => setSheetOpen(false)}>
                {tf('cancel')}
              </Button>
              <Link
                href={{ pathname: AUTH_ROUTES.login, query: { returnTo: pathname } }}
                className={buttonVariants({ variant: 'ink', size: 'md' })}
              >
                {tf('signInToSubmit')}
              </Link>
            </>
          ) : (
            <>
              <Button
                variant="secondary"
                onClick={() => setSheetOpen(false)}
                disabled={saving}
              >
                {tf('cancel')}
              </Button>
              <Button
                type="submit"
                form="patient-service-request-form"
                loading={saving}
              >
                {targetProvider ? tf('submitDirect') : tf('submitOpen')}
              </Button>
            </>
          )
        }
      >
        {submittedRequest ? (
          <Alert tone="success">
            <div className="flex items-start gap-2">
              <CheckCircle2 aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
              <p>{targetProvider ? tf('successDirect') : tf('successOpen')}</p>
            </div>
          </Alert>
        ) : !isPatientSignedIn ? (
          <Alert tone="info">
            <p className="font-semibold">{t('loginRequiredTitle')}</p>
            <p className="mt-1">{t('loginRequiredBody')}</p>
          </Alert>
        ) : (
          <form
            id="patient-service-request-form"
            onSubmit={handleSubmit}
            className="flex flex-col gap-3.5"
          >
            {formError ? <Alert tone="error">{formError}</Alert> : null}

            <Field
              id="req-budget"
              label={tf('budget')}
              hint={tf('budgetHint', {
                min: service?.minPrice ?? 0,
                currency: service?.currency || 'EGP',
              })}
            >
              {(props) => (
                <Input
                  {...props}
                  type="number"
                  min={service?.minPrice ?? 0}
                  step="1"
                  value={budget}
                  onChange={(e) => setBudget(e.target.value)}
                  required
                />
              )}
            </Field>

            <div className="grid gap-3 sm:grid-cols-2">
              <Field id="req-date" label={tf('preferredDate')}>
                {(props) => (
                  <Input
                    {...props}
                    type="date"
                    value={preferredDate}
                    onChange={(e) => setPreferredDate(e.target.value)}
                    required
                  />
                )}
              </Field>
              <Field id="req-time" label={tf('preferredTime')}>
                {(props) => (
                  <Input
                    {...props}
                    type="time"
                    value={preferredTime}
                    onChange={(e) => setPreferredTime(e.target.value)}
                    required
                  />
                )}
              </Field>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <Field id="req-gov" label={tf('governorate')}>
                {(props) => (
                  <Select
                    {...props}
                    value={addressGovernorate}
                    onChange={(e) => setAddressGovernorate(e.target.value)}
                    options={formGovernorateOptions}
                    placeholder={tf('selectGovernorate')}
                    required
                  />
                )}
              </Field>
              <Field id="req-city" label={tf('city')}>
                {(props) => (
                  <Input
                    {...props}
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    placeholder={tf('cityPlaceholder')}
                    required
                  />
                )}
              </Field>
            </div>

            <Field id="req-street" label={tf('street')}>
              {(props) => (
                <Input
                  {...props}
                  value={street}
                  onChange={(e) => setStreet(e.target.value)}
                  placeholder={tf('streetPlaceholder')}
                  required
                />
              )}
            </Field>

            <div className="grid gap-3 sm:grid-cols-2">
              <Field id="req-building" label={tf('buildingNumber')}>
                {(props) => (
                  <Input
                    {...props}
                    value={buildingNumber}
                    onChange={(e) => setBuildingNumber(e.target.value)}
                  />
                )}
              </Field>
              <Field id="req-apartment" label={tf('apartmentNumber')}>
                {(props) => (
                  <Input
                    {...props}
                    value={apartmentNumber}
                    onChange={(e) => setApartmentNumber(e.target.value)}
                  />
                )}
              </Field>
            </div>

            <Field id="req-description" label={tf('description')}>
              {(props) => (
                <Textarea
                  {...props}
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder={tf('descriptionPlaceholder')}
                  required
                />
              )}
            </Field>

            <Field id="req-notes" label={tf('notes')}>
              {(props) => (
                <Input
                  {...props}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder={tf('notesPlaceholder')}
                />
              )}
            </Field>
          </form>
        )}
      </Sheet>
    </>
  );
}
