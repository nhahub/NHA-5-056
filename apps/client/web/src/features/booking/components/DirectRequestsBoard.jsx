'use client';

import { CalendarClock, CheckCircle2, CircleSlash, Clock3, Inbox, MapPin, MessageSquareText, Repeat2, Wallet } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { useRef, useState } from 'react';
import { toast } from 'sonner';
import { Alert } from '@/components/ui/Alert';
import { Button, buttonVariants } from '@/components/ui/Button';
import { Field } from '@/components/ui/Field';
import { Input } from '@/components/ui/Input';
import { Textarea } from '@/components/ui/Textarea';
import { tokens } from '@/components/ui/tokens';
import { EmptyState } from '@/features/provider/components/common/EmptyState';
import { QueryError } from '@/features/provider/components/common/QueryError';
import { Sheet } from '@/features/provider/components/common/Sheet';
import { ListSkeleton } from '@/features/provider/components/common/Skeletons';
import { StatusBadge } from '@/features/provider/components/common/StatusBadge';
import { governorateLabel } from '@/features/provider/constants/egypt-areas';
import { visitRoute } from '@/features/provider/constants/routes';
import { useNow } from '@/features/provider/hooks/useNow';
import { providerErrorMessage } from '@/features/provider/lib/error-message';
import { formatMoney } from '@/features/provider/lib/format';
import { cairoLocalFields, cairoLocalInstant } from '@/features/provider/lib/schedule.mjs';
import { ServiceImage } from '@/features/service-catalog/components/ServiceImage';
import { Link } from '@/i18n/navigation';
import { cn } from '@/lib/utils/cn';
import {
  useAcceptDirectRequest,
  useCounterDirectRequest,
  useDeclineDirectRequest,
  useDirectRequest,
  useDirectRequests,
  useWithdrawOffer,
} from '../hooks/useDirectRequests';
import { directProviderState, timeLeft } from '../lib/direct.mjs';
import { Appointment, Pager, ServiceLabel, cardClass } from './BookingParts';

const MIN_LEAD_MS = 2 * 60 * 60 * 1000;
const QUICK_REASONS = ['busy', 'area', 'specialty'];
const TONE = { awaiting: 'warning', countered: 'info', assigned: 'success', declined: 'neutral', declinedByPatient: 'neutral', expired: 'neutral', cancelled: 'neutral' };

function useErrorText() {
  const t = useTranslations('provider');
  return (error) => (error?.code && t.has(`schedule.offerErrors.${error.code}`) ? t(`schedule.offerErrors.${error.code}`) : providerErrorMessage(error, t));
}

function Place({ request }) {
  const locale = useLocale();
  return [request.governorate && governorateLabel(request.governorate, locale), request.city].filter(Boolean).join(' · ') || '—';
}

function Deadline({ request, className }) {
  const t = useTranslations('provider.direct');
  const locale = useLocale();
  const now = useNow();
  const left = timeLeft(request.respondBy, now, locale);
  if (!left) return null;
  return (
    <span className={cn('inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold', left.urgent ? tokens.fillWarningSoft : tokens.fillBrandSoft, left.urgent ? tokens.textWarning : tokens.textBrand, className)}>
      <Clock3 aria-hidden="true" className="size-3.5" strokeWidth={2} />
      {t('answerIn', { relative: left.text })}
    </span>
  );
}

function Fact({ icon: Icon, label, children }) {
  return (
    <div className="flex min-w-0 items-start gap-2.5">
      <Icon aria-hidden="true" className={cn('mt-0.5 size-4 shrink-0', tokens.textMuted)} strokeWidth={1.75} />
      <div className="min-w-0">
        <dt className={cn('text-xs', tokens.textMuted)}>{label}</dt>
        <dd className={cn('mt-0.5 text-sm font-medium break-words', tokens.text)}>{children}</dd>
      </div>
    </div>
  );
}

function RequestCard({ request, onOpen }) {
  const t = useTranslations('provider.direct');
  const locale = useLocale();
  const state = directProviderState(request);
  const waiting = state === 'awaiting';
  return (
    <article className={cn(cardClass, 'flex min-w-0 flex-col gap-4', waiting && tokens.attentionBorder)} data-testid="direct-request-card">
      <div className="flex gap-3">
        <ServiceImage url={request.service?.imageUrl} className="size-14 shrink-0 rounded-xl" />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge tone={TONE[state]}>{t(`state.${state}`)}</StatusBadge>
            {state === 'awaiting' || state === 'countered' ? <Deadline request={request} /> : null}
          </div>
          <h3 className={cn('mt-2 font-semibold break-words', tokens.text)}><ServiceLabel service={request.service} /></h3>
          <p className={cn('text-sm', tokens.textSecondary)}>{t('from', { name: request.patient?.firstName || t('patientFallback') })}</p>
        </div>
      </div>
      <dl className="grid gap-3 sm:grid-cols-2">
        <Fact icon={CalendarClock} label={t('appointment')}><Appointment at={request.preferredTime?.from} /></Fact>
        <Fact icon={MapPin} label={t('place')}><Place request={request} /></Fact>
        <Fact icon={Wallet} label={t('budget')}>{request.budget != null ? formatMoney(request.budget, locale, request.currency) : '—'}</Fact>
        {state === 'countered' && request.myOffer ? (
          <Fact icon={Repeat2} label={t('yourProposal')}>
            {formatMoney(request.myOffer.price, locale, request.currency)} · <Appointment at={request.myOffer.availableAt} />
          </Fact>
        ) : null}
      </dl>
      <div className="mt-auto flex justify-end">
        <Button variant={waiting ? 'ink' : 'secondary'} size="md" onClick={(event) => onOpen(request.id, event.currentTarget)}>
          {waiting ? t('review') : t('view')}
        </Button>
      </div>
    </article>
  );
}

function AcceptForm({ request, onBack, onDone }) {
  const t = useTranslations('provider.direct');
  const errorText = useErrorText();
  const locale = useLocale();
  const accept = useAcceptDirectRequest();
  const [duration, setDuration] = useState(String(request.service?.estimatedDuration || 60));
  const [message, setMessage] = useState('');
  const [problem, setProblem] = useState('');

  async function submit(event) {
    event.preventDefault();
    const minutes = Number(duration);
    if (!Number.isInteger(minutes) || minutes < 15 || minutes > 600) return setProblem(t('validation.duration'));
    setProblem('');
    try {
      const result = await accept.mutateAsync({ id: request.id, body: { durationMinutes: minutes, message: message.trim() || undefined } });
      toast.success(t('accept.done'));
      onDone({ bookingId: String(result.booking.id) });
    } catch (failure) {
      setProblem(errorText(failure));
    }
  }

  return (
    <form noValidate onSubmit={submit} className="flex flex-col gap-4" data-testid="direct-accept-form">
      <div className={cn('rounded-xl p-4', tokens.fillBrandSoft)}>
        <p className={cn('font-semibold', tokens.text)}>{t('accept.title')}</p>
        <p className={cn('mt-1 text-sm', tokens.textSecondary)}>{t('accept.body')}</p>
      </div>
      <dl className="grid gap-3 sm:grid-cols-2">
        <Fact icon={CalendarClock} label={t('appointment')}><Appointment at={request.preferredTime?.from} /></Fact>
        <Fact icon={Wallet} label={t('price')}>{formatMoney(request.budget ?? request.minPriceSnapshot, locale, request.currency)}</Fact>
      </dl>
      <Field id="direct-accept-duration" label={t('duration')}>
        {(props) => <Input {...props} type="number" inputMode="numeric" min={15} max={600} step={5} value={duration} onChange={(event) => setDuration(event.target.value)} required />}
      </Field>
      <Field id="direct-accept-message" label={t('messageOptional')}>
        {(props) => <Textarea {...props} rows={2} maxLength={2000} value={message} onChange={(event) => setMessage(event.target.value)} />}
      </Field>
      {problem ? <Alert tone="error">{problem}</Alert> : null}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" size="md" loading={accept.isPending}>{t('accept.confirm')}</Button>
        <Button type="button" size="md" variant="ghost" disabled={accept.isPending} onClick={onBack}>{t('back')}</Button>
      </div>
    </form>
  );
}

function CounterForm({ request, onBack, onDone }) {
  const t = useTranslations('provider.direct');
  const errorText = useErrorText();
  const counter = useCounterDirectRequest();
  const preferred = cairoLocalFields(request.preferredTime?.from);
  const minPrice = Number(request.minPriceSnapshot || 0);
  const [fields, setFields] = useState(() => ({
    price: String(request.budget ?? (minPrice || '')),
    date: preferred.date,
    time: preferred.time,
    duration: String(request.service?.estimatedDuration || 60),
    message: '',
  }));
  const [problem, setProblem] = useState('');
  const change = (key) => (event) => { setFields((current) => ({ ...current, [key]: event.target.value })); setProblem(''); };

  async function submit(event) {
    event.preventDefault();
    const price = Number(fields.price);
    if (!Number.isFinite(price) || price <= 0 || price < minPrice) return setProblem(minPrice > 0 ? t('validation.price', { min: minPrice }) : t('validation.pricePositive'));
    const at = cairoLocalInstant(fields.date, fields.time);
    if (!at || Date.parse(at) < Date.now() + MIN_LEAD_MS) return setProblem(t('validation.time'));
    const minutes = Number(fields.duration);
    if (!Number.isInteger(minutes) || minutes < 15 || minutes > 600) return setProblem(t('validation.duration'));
    try {
      await counter.mutateAsync({ id: request.id, body: { price, availableDate: fields.date, availableTime: fields.time, durationMinutes: minutes, message: fields.message.trim() || undefined } });
      toast.success(t('counter.sent'));
      onDone();
    } catch (failure) {
      setProblem(errorText(failure));
    }
  }

  return (
    <form noValidate onSubmit={submit} className="flex flex-col gap-4" data-testid="direct-counter-form">
      <div className={cn('rounded-xl border p-4', tokens.border, tokens.surfaceAlt)}>
        <p className={cn('font-semibold', tokens.text)}>{t('counter.title')}</p>
        <p className={cn('mt-1 text-sm', tokens.textSecondary)}>{t('counter.body')}</p>
      </div>
      <Field id="direct-counter-price" label={t('counter.price', { currency: request.currency || 'EGP' })} hint={minPrice ? t('counter.priceHint', { min: minPrice }) : undefined}>
        {(props) => <Input {...props} type="number" inputMode="decimal" min={minPrice || 1} step="1" value={fields.price} onChange={change('price')} required />}
      </Field>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field id="direct-counter-date" label={t('counter.date')}>
          {(props) => <Input {...props} type="date" value={fields.date} onChange={change('date')} required />}
        </Field>
        <Field id="direct-counter-time" label={t('counter.time')}>
          {(props) => <Input {...props} type="time" step="900" value={fields.time} onChange={change('time')} required />}
        </Field>
      </div>
      <Field id="direct-counter-duration" label={t('duration')}>
        {(props) => <Input {...props} type="number" inputMode="numeric" min={15} max={600} step={5} value={fields.duration} onChange={change('duration')} required />}
      </Field>
      <Field id="direct-counter-message" label={t('messageOptional')}>
        {(props) => <Textarea {...props} rows={2} maxLength={2000} value={fields.message} onChange={change('message')} />}
      </Field>
      {problem ? <Alert tone="error">{problem}</Alert> : null}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" size="md" loading={counter.isPending}>{t('counter.send')}</Button>
        <Button type="button" size="md" variant="ghost" disabled={counter.isPending} onClick={onBack}>{t('back')}</Button>
      </div>
    </form>
  );
}

function DeclineForm({ request, onBack, onDone }) {
  const t = useTranslations('provider.direct');
  const errorText = useErrorText();
  const decline = useDeclineDirectRequest();
  const [reason, setReason] = useState('');
  const [problem, setProblem] = useState('');

  async function submit(event) {
    event.preventDefault();
    const text = reason.trim();
    if (text.length < 5 || text.length > 500) return setProblem(t('validation.reason'));
    try {
      await decline.mutateAsync({ id: request.id, body: { reason: text } });
      toast.success(t('decline.done'));
      onDone();
    } catch (failure) {
      setProblem(errorText(failure));
    }
  }

  return (
    <form noValidate onSubmit={submit} className="flex flex-col gap-4" data-testid="direct-decline-form">
      <div className={cn('rounded-xl border p-4', tokens.border, tokens.surfaceAlt)}>
        <p className={cn('font-semibold', tokens.text)}>{t('decline.title')}</p>
        <p className={cn('mt-1 text-sm', tokens.textSecondary)}>{t('decline.body')}</p>
      </div>
      <div className="flex flex-wrap gap-2" role="group" aria-label={t('decline.quickLabel')}>
        {QUICK_REASONS.map((key) => (
          <button
            key={key}
            type="button"
            onClick={() => { setReason(t(`decline.quick.${key}`)); setProblem(''); }}
            className={cn('rounded-full border px-3 py-1.5 text-xs transition-colors', reason === t(`decline.quick.${key}`) ? tokens.chipActive : tokens.chip, tokens.focusRing)}
          >
            {t(`decline.quick.${key}`)}
          </button>
        ))}
      </div>
      <Field id="direct-decline-reason" label={t('decline.reason')} hint={t('decline.reasonHint')}>
        {(props) => <Textarea {...props} rows={3} maxLength={500} value={reason} onChange={(event) => { setReason(event.target.value); setProblem(''); }} required />}
      </Field>
      {problem ? <Alert tone="error">{problem}</Alert> : null}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" size="md" variant="ink" loading={decline.isPending}>{t('decline.confirm')}</Button>
        <Button type="button" size="md" variant="ghost" disabled={decline.isPending} onClick={onBack}>{t('back')}</Button>
      </div>
    </form>
  );
}

function Proposal({ request }) {
  const t = useTranslations('provider.direct');
  const errorText = useErrorText();
  const locale = useLocale();
  const withdraw = useWithdrawOffer();
  const offer = request.myOffer;
  async function pull() {
    try {
      await withdraw.mutateAsync({ offerId: offer.id });
      toast.success(t('proposal.withdrawn'));
    } catch (failure) {
      toast.error(errorText(failure));
    }
  }
  return (
    <section className={cn('space-y-3 rounded-xl border-2 p-4', 'border-primary')} aria-labelledby="direct-proposal">
      <h3 id="direct-proposal" className={cn('font-semibold', tokens.text)}>{t('proposal.title')}</h3>
      <dl className="grid gap-3 sm:grid-cols-3">
        <Fact icon={CalendarClock} label={t('proposal.time')}><Appointment at={offer.availableAt} /></Fact>
        <Fact icon={Wallet} label={t('price')}>{formatMoney(offer.price, locale, request.currency)}</Fact>
        <Fact icon={Clock3} label={t('duration')}>{t('minutes', { count: offer.durationMinutes ?? 0 })}</Fact>
      </dl>
      {offer.message ? <p className={cn('flex gap-2 rounded-lg p-3 text-sm', tokens.surfaceAlt)}><MessageSquareText aria-hidden="true" className="mt-0.5 size-4 shrink-0" /><span dir="auto" className="whitespace-pre-wrap break-words">{offer.message}</span></p> : null}
      <p className={cn('text-sm', tokens.textSecondary)}>{t('proposal.waiting')} <strong className={tokens.text}><Appointment at={request.respondBy} /></strong>.</p>
      <Button size="sm" variant="secondary" loading={withdraw.isPending} onClick={pull}>{t('proposal.withdraw')}</Button>
    </section>
  );
}

/** Everything about one direct request, and the three answers: accept, suggest another time/price, decline. */
function RequestDetail({ id }) {
  const t = useTranslations('provider.direct');
  const locale = useLocale();
  const query = useDirectRequest(id);
  const [mode, setMode] = useState('view');
  const [booked, setBooked] = useState(null);
  if (query.isPending) return <ListSkeleton rows={3} />;
  if (query.isError) return <QueryError error={query.error} onRetry={query.refetch} />;
  const request = query.data;
  const state = directProviderState(request);
  const bookingId = booked?.bookingId || (request.bookingId ? String(request.bookingId) : null);

  if (bookingId && (booked || state === 'assigned')) {
    return (
      <div className="flex flex-col items-center gap-3 py-6 text-center" aria-live="polite">
        <span className={cn('flex size-14 items-center justify-center rounded-full', tokens.fillSuccessSoft)}>
          <CheckCircle2 aria-hidden="true" className={cn('size-7', tokens.textSuccess)} strokeWidth={1.75} />
        </span>
        <p className={cn('text-lg font-semibold', tokens.text)}>{t('final.assigned')}</p>
        <p className={cn('max-w-sm text-sm', tokens.textSecondary)}>{t('accept.next')}</p>
        <Link href={visitRoute(bookingId)} className={buttonVariants({ variant: 'ink', size: 'md' })}>{t('accept.openVisit')}</Link>
      </div>
    );
  }
  if (mode === 'accept') return <AcceptForm request={request} onBack={() => setMode('view')} onDone={setBooked} />;
  if (mode === 'counter') return <CounterForm request={request} onBack={() => setMode('view')} onDone={() => setMode('view')} />;
  if (mode === 'decline') return <DeclineForm request={request} onBack={() => setMode('view')} onDone={() => setMode('view')} />;

  return (
    <div className="flex flex-col gap-5" data-testid="direct-request-detail">
      <div className="flex items-start gap-3">
        <ServiceImage url={request.service?.imageUrl} className="size-14 shrink-0 rounded-xl" />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <h3 className={cn('text-lg font-semibold break-words', tokens.text)}><ServiceLabel service={request.service} /></h3>
            <StatusBadge tone={TONE[state]}>{t(`state.${state}`)}</StatusBadge>
          </div>
          <p className={cn('text-sm', tokens.textSecondary)}>{t('from', { name: request.patient?.firstName || t('patientFallback') })}</p>
        </div>
      </div>
      {state === 'awaiting' ? (
        <div className={cn('flex flex-wrap items-center justify-between gap-2 rounded-xl p-3', tokens.surfaceAlt)}>
          <p className={cn('text-sm', tokens.textSecondary)}>{t('answerBy')} <strong className={tokens.text}><Appointment at={request.respondBy} /></strong></p>
          <Deadline request={request} />
        </div>
      ) : null}
      <dl className="grid gap-4 sm:grid-cols-2">
        <Fact icon={CalendarClock} label={t('appointment')}><Appointment at={request.preferredTime?.from} /></Fact>
        <Fact icon={MapPin} label={t('place')}><Place request={request} /></Fact>
        <Fact icon={Wallet} label={t('budget')}>{request.budget != null ? formatMoney(request.budget, locale, request.currency) : '—'}</Fact>
        <Fact icon={Clock3} label={t('duration')}>{request.service?.estimatedDuration ? t('minutes', { count: request.service.estimatedDuration }) : '—'}</Fact>
      </dl>
      {request.description ? (
        <div>
          <h4 className={cn('text-sm font-semibold', tokens.text)}>{t('description')}</h4>
          <p dir="auto" className={cn('mt-1 whitespace-pre-wrap break-words text-sm', tokens.textSecondary)}>{request.description}</p>
        </div>
      ) : null}
      {request.notes ? (
        <div>
          <h4 className={cn('text-sm font-semibold', tokens.text)}>{t('notes')}</h4>
          <p dir="auto" className={cn('mt-1 whitespace-pre-wrap break-words text-sm', tokens.textSecondary)}>{request.notes}</p>
        </div>
      ) : null}
      <p className={cn('text-xs', tokens.textMuted)}>{t('privacy')}</p>

      {state === 'countered' && request.myOffer ? <Proposal request={request} /> : null}

      {state === 'awaiting' || state === 'countered' ? (
        <div className={cn('flex flex-col gap-2 border-t pt-4', tokens.border)}>
          <Button size="lg" onClick={() => setMode('accept')}>
            <CheckCircle2 aria-hidden="true" className="size-4" />{state === 'countered' ? t('actions.acceptOriginal') : t('actions.accept')}
          </Button>
          {state === 'awaiting' ? (
            <Button size="lg" variant="secondary" onClick={() => setMode('counter')}>
              <Repeat2 aria-hidden="true" className="size-4" />{t('actions.counter')}
            </Button>
          ) : null}
          <Button size="md" variant="ghost" onClick={() => setMode('decline')}>
            <CircleSlash aria-hidden="true" className="size-4" />{t('actions.decline')}
          </Button>
        </div>
      ) : (
        <Alert tone="info">
          {t(`final.${state}`)}
          {state === 'declined' && request.providerResponse?.reason ? <span className="mt-1 block">{t('yourReason')}: {request.providerResponse.reason}</span> : null}
        </Alert>
      )}
    </div>
  );
}

/**
 * "Requests for you": direct requests patients sent to this provider. Waiting ones come first, ordered by the
 * answer deadline; the sheet holds the request and the three answers. `initialId` opens one from a notification.
 */
export function DirectRequestsBoard({ initialId = null, enabled = true, onBrowse }) {
  const t = useTranslations('provider.direct');
  const locale = useLocale();
  const [scope, setScope] = useState('open');
  const [page, setPage] = useState(1);
  const [openId, setOpenId] = useState(initialId);
  const opener = useRef(null);
  const filters = { scope, page, limit: 20 };
  const query = useDirectRequests(filters, enabled);
  const counts = query.data?.counts;
  const items = query.data?.requests ?? [];

  const open = (id, element) => { opener.current = element ?? null; setOpenId(String(id)); };
  const switchScope = (value) => { setScope(value); setPage(1); };

  return (
    <div className="flex flex-col gap-5" data-testid="direct-requests">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className={cn('inline-flex gap-1 rounded-xl p-1', tokens.surfaceAlt)} role="tablist" aria-label={t('tab')}>
          {['open', 'history'].map((value) => (
            <button
              key={value}
              type="button"
              role="tab"
              aria-selected={scope === value}
              onClick={() => switchScope(value)}
              className={cn('inline-flex h-9 items-center gap-2 rounded-lg px-3.5 text-sm font-semibold', scope === value ? cn(tokens.surface, tokens.text, 'shadow-xs') : tokens.textSecondary, tokens.focusRing)}
            >
              {t(`scope.${value}`)}
              {value === 'open' && counts?.awaiting ? <span className={cn('min-w-5 rounded-full px-1.5 text-xs leading-5 tabular-nums', tokens.countBadge)}>{counts.awaiting}</span> : null}
            </button>
          ))}
        </div>
        <p className={cn('text-sm', tokens.textSecondary)}>{t('autoRefresh')}</p>
      </div>

      {!enabled ? (
        <Alert tone="info">{t('notApproved')}</Alert>
      ) : query.isPending ? (
        <ListSkeleton rows={2} />
      ) : query.isError ? (
        <QueryError error={query.error} onRetry={query.refetch} />
      ) : items.length === 0 ? (
        <EmptyState
          icon={Inbox}
          title={t(scope === 'open' ? 'empty.openTitle' : 'empty.historyTitle')}
          description={t(scope === 'open' ? 'empty.openBody' : 'empty.historyBody')}
          action={scope === 'open' && onBrowse ? <Button variant="secondary" size="md" onClick={onBrowse}>{t('empty.browse')}</Button> : null}
        />
      ) : (
        <>
          <div className="grid gap-4 md:grid-cols-2 2xl:grid-cols-3">
            {items.map((request) => <RequestCard key={request.id} request={request} onOpen={open} />)}
          </div>
          <Pager page={page} setPage={setPage} pagination={query.data?.pagination} />
        </>
      )}

      <Sheet
        placement="side"
        dir={locale === 'ar' ? 'rtl' : 'ltr'}
        open={Boolean(openId)}
        onOpenChange={(value) => { if (!value) setOpenId(null); }}
        onCloseAutoFocus={(event) => { event.preventDefault(); if (opener.current?.isConnected) opener.current.focus(); }}
        title={t('detailsTitle')}
        description={t('detailsDescription')}
        closeLabel={t('close')}
      >
        {openId ? <RequestDetail key={openId} id={openId} /> : null}
      </Sheet>
    </div>
  );
}
