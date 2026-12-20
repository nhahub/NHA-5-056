'use client';

import { CalendarClock, CheckCircle2, IdCard, LogIn, MapPin, ReceiptText, UserRoundPen } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Alert } from '@/components/ui/Alert';
import { Button, buttonVariants } from '@/components/ui/Button';
import { Field } from '@/components/ui/Field';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Textarea } from '@/components/ui/Textarea';
import { tokens } from '@/components/ui/tokens';
import { AUTH_ROUTES, ROLES } from '@/features/auth/constants';
import { useMe } from '@/features/auth/hooks/useMe';
import { PATIENT_ROUTES } from '@/features/patient/constants/routes';
import { patientProfileApi } from '@/features/patient-profile/api/patient-profile-api';
import { patientProfileQueryKeys } from '@/features/patient-profile/api/query-keys';
import { Sheet } from '@/features/provider/components/common/Sheet';
import { GOVERNORATES, governorateLabel } from '@/features/provider/constants/egypt-areas';
import { serviceName } from '@/features/provider/lib/catalog';
import { formatClock, formatMoney } from '@/features/provider/lib/format';
import { addDays, cairoLocalInstant, dayKey } from '@/features/provider/lib/schedule.mjs';
import { Link, usePathname } from '@/i18n/navigation';
import { cn } from '@/lib/utils/cn';
import { useCreateDirectRequest, useCreatePublicRequest } from '../hooks/usePatientRequests';
import { MIN_LEAD_MS, allowedGovernorates, bookableDays, slotsFor } from '../lib/request-slots.mjs';

const EMPTY = { budget: '', date: '', time: '', governorate: '', city: '', street: '', buildingNumber: '', apartmentNumber: '', description: '', notes: '' };
const MISSING_ORDER = ['fullName', 'dateOfBirth', 'gender', 'governorate', 'city'];
const minPriceText = (service) => (Number(service?.minPrice) > 0 ? String(service.minPrice) : '');

function Section({ icon: Icon, title, children }) {
  return (
    <section className="flex flex-col gap-3">
      <h3 className={cn('flex items-center gap-2 text-sm font-semibold', tokens.text)}>
        <Icon aria-hidden="true" className={cn('size-4', tokens.textBrand)} strokeWidth={1.75} />
        {title}
      </h3>
      {children}
    </section>
  );
}

function Chip({ checked, onSelect, children, label }) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={checked}
      aria-label={label}
      onClick={onSelect}
      className={cn(
        'shrink-0 rounded-xl border px-3 py-2 text-sm transition-colors',
        checked ? tokens.chipActive : tokens.chip,
        tokens.focusRing,
      )}
    >
      {children}
    </button>
  );
}

function DayChip({ dateKey, checked, onSelect, locale }) {
  const date = new Date(`${dateKey}T12:00:00Z`);
  const weekday = new Intl.DateTimeFormat(locale, { weekday: 'short', timeZone: 'UTC' }).format(date);
  const day = new Intl.DateTimeFormat(locale, { day: 'numeric', timeZone: 'UTC' }).format(date);
  const month = new Intl.DateTimeFormat(locale, { month: 'short', timeZone: 'UTC' }).format(date);
  const full = new Intl.DateTimeFormat(locale, { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' }).format(date);
  return (
    <Chip checked={checked} onSelect={onSelect} label={full}>
      <span className="flex min-w-12 flex-col items-center leading-tight">
        <span className="text-xs">{weekday}</span>
        <span className="text-lg font-semibold tabular-nums">{day}</span>
        <span className="text-xs">{month}</span>
      </span>
    </Chip>
  );
}

/** What stops this patient from sending a request (sign-in, profile, identity), with the way forward. */
function Gate({ state, missing, returnTo, tf }) {
  if (state === 'signIn') {
    return (
      <div className={cn('flex flex-col gap-3 rounded-2xl border p-4', tokens.border, tokens.surfaceAlt)}>
        <div className="flex items-start gap-3">
          <LogIn aria-hidden="true" className={cn('mt-0.5 size-5 shrink-0', tokens.textBrand)} strokeWidth={1.75} />
          <div>
            <p className={cn('font-semibold', tokens.text)}>{tf('gate.signInTitle')}</p>
            <p className={cn('mt-1 text-sm', tokens.textSecondary)}>{tf('gate.signInBody')}</p>
          </div>
        </div>
        <Link href={{ pathname: AUTH_ROUTES.login, query: { returnTo } }} className={cn(buttonVariants({ variant: 'ink', size: 'md' }), 'self-start')}>{tf('gate.signInCta')}</Link>
      </div>
    );
  }
  if (state === 'notPatient') return <Alert tone="info">{tf('gate.patientsOnly')}</Alert>;
  if (state === 'incomplete') {
    return (
      <div className={cn('flex flex-col gap-3 rounded-2xl border p-4', tokens.border, tokens.surfaceAlt)}>
        <div className="flex items-start gap-3">
          <UserRoundPen aria-hidden="true" className={cn('mt-0.5 size-5 shrink-0', tokens.textBrand)} strokeWidth={1.75} />
          <div>
            <p className={cn('font-semibold', tokens.text)}>{tf('gate.incompleteTitle')}</p>
            <p className={cn('mt-1 text-sm', tokens.textSecondary)}>{tf('gate.incompleteBody')}</p>
          </div>
        </div>
        {missing.length ? (
          <ul className="flex flex-wrap gap-2">
            {missing.map((field) => (
              <li key={field} className={cn('rounded-full border px-2.5 py-1 text-xs', tokens.border, tokens.surface, tokens.textSecondary)}>
                {tf(`gate.fields.${field}`)}
              </li>
            ))}
          </ul>
        ) : null}
        <Link href={PATIENT_ROUTES.profile} className={cn(buttonVariants({ variant: 'ink', size: 'md' }), 'self-start')}>{tf('gate.completeCta')}</Link>
      </div>
    );
  }
  const key = state === 'pending' ? 'pending' : state === 'rejected' ? 'rejected' : 'verify';
  const cta = key === 'pending' ? tf('gate.viewVerificationCta') : key === 'rejected' ? tf('gate.retryVerifyCta') : tf('gate.verifyCta');
  return (
    <div className={cn('flex flex-col gap-3 rounded-2xl border p-4', tokens.border, tokens.surfaceAlt)}>
      <div className="flex items-start gap-3">
        <IdCard aria-hidden="true" className={cn('mt-0.5 size-5 shrink-0', tokens.textBrand)} strokeWidth={1.75} />
        <div>
          <p className={cn('font-semibold', tokens.text)}>{tf(`gate.${key}Title`)}</p>
          <p className={cn('mt-1 text-sm', tokens.textSecondary)}>{tf(`gate.${key}Body`)}</p>
        </div>
      </div>
      <Link href={PATIENT_ROUTES.verification} className={cn(buttonVariants({ variant: key === 'pending' ? 'secondary' : 'ink', size: 'md' }), 'self-start')}>
        {cta}
      </Link>
    </div>
  );
}

// Profiles and older requests may hold a key ("kafr_el_sheikh"), an English or an Arabic name: map any of them to the list value.
const arabicKey = (value) => String(value ?? '').trim().replace(/[\u064B-\u0652]/g, '').replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي').replace(/^محافظه\s+/, '');
function governorateValue(value) {
  if (!value) return '';
  const english = governorateLabel(value, 'en');
  return GOVERNORATES.find((item) => item.value === english || arabicKey(item.ar) === arabicKey(value))?.value ?? '';
}

/**
 * The one request form: a PUBLIC request from a service page (providers send offers), or a DIRECT request to one
 * provider from their profile (only their approved service, their governorates and their working hours).
 * Signed-out visitors, incomplete profiles and unverified identities see what to do first instead of the form.
 * Parents give it a new `key` each time it opens, so every opening starts from a fresh form.
 */
export function RequestSheet({ open, onOpenChange, service, provider = null, initial = null, returnTo = null }) {
  const tf = useTranslations('patient.requestForm');
  const te = useTranslations('patient.errors');
  const locale = useLocale();
  const pathname = usePathname();
  const direct = Boolean(provider);
  const me = useMe();
  const role = me.data?.role;
  const signedIn = role === ROLES.PATIENT;
  const profileQuery = useQuery({
    queryKey: patientProfileQueryKeys.profile(),
    queryFn: ({ signal }) => patientProfileApi.getProfile({ signal }),
    enabled: open && signedIn,
    staleTime: 30_000,
    retry: 1,
  });
  const createDirect = useCreateDirectRequest();
  const createPublic = useCreatePublicRequest();
  const saving = createDirect.isPending || createPublic.isPending;

  const [touched, setTouched] = useState({});
  const [error, setError] = useState('');
  const [created, setCreated] = useState(null);
  const [now] = useState(() => Date.now());
  const days = useMemo(() => (direct ? bookableDays(provider.availability, { now }) : []), [direct, provider, now]);
  const governorates = useMemo(() => {
    const allowed = allowedGovernorates(GOVERNORATES, { service, provider });
    return (allowed.length ? allowed : direct ? [] : GOVERNORATES).map((item) => ({ value: item.value, label: governorateLabel(item.value, locale) }));
  }, [service, provider, direct, locale]);

  // Untouched fields show a sensible start: the earlier request (when re-posting one), else the patient's own
  // address from the profile, the service minimum price, and the first free day.
  const home = profileQuery.data?.profile?.location;
  const pick = (value) => { const wanted = governorateValue(value); return governorates.some((item) => item.value === wanted) ? wanted : ''; };
  const homeGovernorate = pick(home?.governorate);
  const defaults = {
    ...EMPTY,
    budget: initial?.budget != null ? String(initial.budget) : minPriceText(service),
    date: direct ? days[0] ?? '' : addDays(dayKey(new Date(now)), 1),
    time: direct ? '' : '14:00',
    governorate: initial?.address ? pick(initial.address.governorate) : homeGovernorate || (governorates.length === 1 ? governorates[0].value : ''),
    city: initial?.address?.city ?? (homeGovernorate ? home?.city ?? '' : ''),
    street: initial?.address?.street ?? '',
    buildingNumber: initial?.address?.buildingNumber ?? '',
    apartmentNumber: initial?.address?.apartmentNumber ?? '',
    description: initial?.description ?? '',
    notes: initial?.notes ?? '',
  };
  const fields = { ...defaults, ...touched };
  const slots = useMemo(() => (direct && fields.date ? slotsFor(fields.date, provider.availability, { now }) : []), [direct, provider, fields.date, now]);

  const change = (key) => (event) => {
    const value = typeof event === 'string' ? event : event.target.value;
    setTouched((current) => ({ ...current, [key]: value, ...(key === 'date' && direct ? { time: '' } : {}) }));
    setError('');
  };

  let gate = null;
  if (!me.isPending && !signedIn) gate = role ? 'notPatient' : 'signIn';
  else if (signedIn && profileQuery.data && !profileQuery.data.bookingEligible) {
    const missing = profileQuery.data.completeness?.missingFields ?? [];
    gate = missing.length ? 'incomplete' : profileQuery.data.identityStatus === 'pending' ? 'pending' : profileQuery.data.identityStatus === 'rejected' ? 'rejected' : 'verify';
  }
  const missing = MISSING_ORDER.filter((field) => (profileQuery.data?.completeness?.missingFields ?? []).includes(field));
  const loadingGate = me.isPending || (signedIn && profileQuery.isPending);
  const profileFailed = signedIn && profileQuery.isError && !profileQuery.data;
  const paused = direct && provider.isAvailable === false;
  const noSlots = direct && !days.length;

  const minPrice = Number(service?.minPrice ?? 0);
  const currency = service?.currency || 'EGP';

  async function submit(event) {
    event.preventDefault();
    if (saving) return;
    const budget = Number(fields.budget);
    if (!Number.isFinite(budget) || budget <= 0 || budget < minPrice) return setError(minPrice > 0 ? tf('validationBudget', { min: minPrice }) : tf('validationBudgetPositive'));
    if (!fields.date || !fields.time) return setError(tf(direct ? 'validationSlot' : 'validationRequired'));
    const at = cairoLocalInstant(fields.date, fields.time);
    if (!at || Date.parse(at) < Date.now() + MIN_LEAD_MS) return setError(te('TIME_TOO_SOON'));
    if (!fields.governorate || fields.city.trim().length < 2 || fields.street.trim().length < 2) return setError(tf('validationRequired'));
    if (fields.description.trim().length < 10) return setError(tf('validationDescription'));
    const payload = {
      catalogId: service.id,
      budget,
      preferredDate: fields.date,
      preferredTime: fields.time,
      description: fields.description.trim(),
      notes: fields.notes.trim() || undefined,
      address: {
        governorate: fields.governorate,
        city: fields.city.trim(),
        street: fields.street.trim(),
        buildingNumber: fields.buildingNumber.trim() || undefined,
        apartmentNumber: fields.apartmentNumber.trim() || undefined,
      },
    };
    try {
      const request = direct
        ? await createDirect.mutateAsync({ ...payload, providerId: provider.id })
        : await createPublic.mutateAsync(payload);
      setCreated(String(request._id || request.id)); // the sheet itself shows the confirmation
    } catch (failure) {
      const code = failure?.code;
      setError(code && te.has(code) ? te(code) : te('fallback'));
    }
  }

  const title = direct ? tf('directTitle', { provider: provider.fullName }) : tf('openTitle');
  const description = service ? `${tf('serviceLabel')}: ${serviceName(service, locale)}` : undefined;
  const canSubmit = !gate && !loadingGate && !profileFailed && !paused && !noSlots && !created;

  return (
    <Sheet
      open={open}
      onOpenChange={(value) => { if (!saving) onOpenChange(value); }}
      title={title}
      description={description}
      closeLabel={tf('cancel')}
      dir={locale === 'ar' ? 'rtl' : 'ltr'}
      footer={
        created ? (
          <>
            <Button variant="secondary" size="md" onClick={() => onOpenChange(false)}>{tf('close')}</Button>
            <Link href={`${PATIENT_ROUTES.requests}/${created}`} className={buttonVariants({ variant: 'ink', size: 'md' })}>{tf('viewRequest')}</Link>
          </>
        ) : canSubmit ? (
          <>
            <Button variant="secondary" size="md" onClick={() => onOpenChange(false)} disabled={saving}>{tf('cancel')}</Button>
            <Button type="submit" form="service-request-form" size="md" loading={saving}>{direct ? tf('submitDirect') : tf('submitOpen')}</Button>
          </>
        ) : null
      }
    >
      {created ? (
        <div className="flex flex-col items-center gap-3 py-6 text-center" aria-live="polite">
          <span className={cn('flex size-14 items-center justify-center rounded-full', tokens.fillBrandSoft)}>
            <CheckCircle2 aria-hidden="true" className={cn('size-7', tokens.textBrand)} strokeWidth={1.75} />
          </span>
          <p className={cn('text-lg font-semibold', tokens.text)}>{direct ? tf('doneDirectTitle', { provider: provider.fullName }) : tf('doneOpenTitle')}</p>
          <p className={cn('max-w-sm text-sm', tokens.textSecondary)}>{direct ? tf('doneDirectBody') : tf('doneOpenBody')}</p>
        </div>
      ) : loadingGate ? (
        <div aria-busy="true" className="flex flex-col gap-3">
          {[0, 1, 2].map((row) => <div key={row} className={cn('h-14 animate-pulse rounded-xl', tokens.surfaceAlt)} />)}
        </div>
      ) : profileFailed ? (
        <Alert tone="error" action={<Button size="sm" variant="secondary" onClick={() => profileQuery.refetch()}>{te('retry')}</Button>}>{te('load')}</Alert>
      ) : gate ? (
        <Gate state={gate} missing={missing} returnTo={returnTo || pathname} tf={tf} />
      ) : paused ? (
        <Alert tone="info">{te('PROVIDER_UNAVAILABLE')}</Alert>
      ) : noSlots ? (
        <Alert tone="info">
          <p className="font-semibold">{tf('noSlotsTitle')}</p>
          <p className="mt-1">{tf('noSlotsBody')}</p>
        </Alert>
      ) : (
        <form id="service-request-form" noValidate onSubmit={submit} className="flex flex-col gap-6">
          {error ? <Alert tone="error">{error}</Alert> : null}

          <Section icon={CalendarClock} title={tf('whenTitle')}>
            {direct ? (
              <>
                <div role="radiogroup" aria-label={tf('chooseDay')} className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
                  {days.map((key) => <DayChip key={key} dateKey={key} locale={locale} checked={fields.date === key} onSelect={() => change('date')(key)} />)}
                </div>
                <div role="radiogroup" aria-label={tf('chooseTime')} className="grid grid-cols-3 gap-2 sm:grid-cols-4">
                  {slots.map((slot) => (
                    <Chip key={slot.time} checked={fields.time === slot.time} onSelect={() => change('time')(slot.time)}>
                      <span className="tabular-nums">{formatClock(slot.time, locale)}</span>
                    </Chip>
                  ))}
                </div>
                <p className={cn('text-xs', tokens.textMuted)}>{tf('slotsNote')}</p>
              </>
            ) : (
              <div className="grid gap-3 sm:grid-cols-2">
                <Field id="req-date" label={tf('preferredDate')}>
                  {(props) => <Input {...props} type="date" min={dayKey(new Date(now))} value={fields.date} onChange={change('date')} required />}
                </Field>
                <Field id="req-time" label={tf('preferredTime')} hint={tf('egyptTime')}>
                  {(props) => <Input {...props} type="time" step="900" value={fields.time} onChange={change('time')} required />}
                </Field>
              </div>
            )}
          </Section>

          <Section icon={MapPin} title={tf('whereTitle')}>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field id="req-gov" label={tf('governorate')} hint={direct && governorates.length ? tf('governorateDirectHint') : undefined}>
                {(props) => <Select {...props} value={fields.governorate} onChange={change('governorate')} options={governorates} placeholder={tf('selectGovernorate')} required />}
              </Field>
              <Field id="req-city" label={tf('city')}>
                {(props) => <Input {...props} value={fields.city} onChange={change('city')} placeholder={tf('cityPlaceholder')} autoComplete="address-level2" required />}
              </Field>
            </div>
            <Field id="req-street" label={tf('street')}>
              {(props) => <Input {...props} value={fields.street} onChange={change('street')} placeholder={tf('streetPlaceholder')} autoComplete="address-line1" required />}
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field id="req-building" label={tf('buildingNumber')}>
                {(props) => <Input {...props} value={fields.buildingNumber} onChange={change('buildingNumber')} />}
              </Field>
              <Field id="req-apartment" label={tf('apartmentNumber')}>
                {(props) => <Input {...props} value={fields.apartmentNumber} onChange={change('apartmentNumber')} />}
              </Field>
            </div>
          </Section>

          <Section icon={ReceiptText} title={tf('detailsTitle')}>
            <Field id="req-description" label={tf('description')}>
              {(props) => <Textarea {...props} rows={3} maxLength={2000} value={fields.description} onChange={change('description')} placeholder={tf('descriptionPlaceholder')} required />}
            </Field>
            <Field id="req-notes" label={tf('notes')}>
              {(props) => <Input {...props} maxLength={1000} value={fields.notes} onChange={change('notes')} placeholder={tf('notesPlaceholder')} />}
            </Field>
            <Field
              id="req-budget"
              label={tf('budget')}
              hint={[minPrice > 0 ? tf('budgetMin', { amount: formatMoney(minPrice, locale, currency) }) : null, direct ? tf('budgetDirectHint') : null].filter(Boolean).join(' · ') || undefined}
            >
              {(props) => <Input {...props} type="number" inputMode="numeric" min={minPrice} step="1" value={fields.budget} onChange={change('budget')} required />}
            </Field>
          </Section>
        </form>
      )}
    </Sheet>
  );
}
