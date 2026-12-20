'use client';

import { CalendarClock, CheckCircle2, Clock3, MessageSquareText, Send, UserRoundSearch } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { useState } from 'react';
import { toast } from 'sonner';
import { Alert } from '@/components/ui/Alert';
import { Button, buttonVariants } from '@/components/ui/Button';
import { tokens } from '@/components/ui/tokens';
import { Appointment, cardClass } from '@/features/booking/components/BookingParts';
import { ProviderAvatar } from '@/features/provider/components/common/ProviderAvatar';
import { StatusBadge } from '@/features/provider/components/common/StatusBadge';
import { Link } from '@/i18n/navigation';
import { cn } from '@/lib/utils/cn';
import { useDeclineCounterOffer, useSelectPatientOffer } from '../hooks/usePatientRequests';
import { offerMoney } from '../lib/offer-display.mjs';
import { RequestSheet } from './RequestSheet';

/** Where a direct request stands, from the patient's side. */
export function directState(request) {
  if (request.status === 'assigned' || request.bookingId) return 'booked';
  if (request.status === 'open' && request.counter) return 'countered';
  if (request.status === 'open') return 'waiting';
  if (request.status === 'declined') return request.providerResponse?.action === 'declined' ? 'providerDeclined' : 'youDeclined';
  return request.status; // expired | cancelled
}

const TONE = { waiting: 'brand', countered: 'warning', booked: 'success', providerDeclined: 'error', youDeclined: 'neutral', expired: 'warning', cancelled: 'neutral' };

function Step({ done, current, children }) {
  return (
    <li className="flex min-w-0 flex-1 items-center gap-2">
      <span
        aria-hidden="true"
        className={cn(
          'flex size-6 shrink-0 items-center justify-center rounded-full border text-xs font-semibold',
          done ? cn(tokens.fillBrand, tokens.textOnBrand, 'border-transparent') : current ? cn(tokens.fillBrandSoft, tokens.textBrand, 'border-primary') : cn(tokens.surface, tokens.textMuted, tokens.border),
        )}
      >
        {done ? <CheckCircle2 className="size-3.5" strokeWidth={2.25} /> : null}
      </span>
      <span className={cn('truncate text-xs font-medium sm:text-sm', done || current ? tokens.text : tokens.textMuted)}>{children}</span>
    </li>
  );
}

/**
 * Direct request detail: the chosen provider, the answer so far, and the next move — accept or decline a
 * counter-proposal, open the booking, or (after a refusal or expiry) choose another provider / post it publicly.
 */
export function DirectRequestPanel({ request, service }) {
  const t = useTranslations('patient.direct');
  const te = useTranslations('patient.errors');
  const locale = useLocale();
  const state = directState(request);
  const provider = request.targetProvider;
  const select = useSelectPatientOffer(request.id);
  const decline = useDeclineCounterOffer(request.id);
  const [republish, setRepublish] = useState({ open: false, n: 0 });
  const [error, setError] = useState('');
  const busy = select.isPending || decline.isPending;
  const counter = request.counter;

  const fail = (failure) => setError(failure?.code && te.has(failure.code) ? te(failure.code) : te('fallback'));
  async function accept() {
    setError('');
    try { await select.mutateAsync(counter.id); toast.success(t('acceptedToast')); }
    catch (failure) { fail(failure); }
  }
  async function refuse() {
    setError('');
    try { await decline.mutateAsync(counter.id); toast.success(t('declinedToast')); }
    catch (failure) { fail(failure); }
  }

  const answered = ['countered', 'booked', 'providerDeclined', 'youDeclined'].includes(state);
  const next = ['providerDeclined', 'youDeclined', 'expired', 'cancelled'].includes(state);

  return (
    <section className={cn(cardClass, 'space-y-5')} aria-labelledby="direct-heading" data-testid="direct-request-panel">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <ProviderAvatar name={provider?.fullName} photoUrl={provider?.photoUrl} size={48} />
          <div className="min-w-0">
            <h2 id="direct-heading" className={cn('font-semibold', tokens.text)}>{t('title', { provider: provider?.fullName ?? '—' })}</h2>
            {provider?.id ? (
              <Link href={`/providers/${provider.id}`} className={cn('text-sm', tokens.quietLink)}>{t('viewProfile')}</Link>
            ) : null}
          </div>
        </div>
        <StatusBadge tone={TONE[state] ?? 'neutral'}>{t(`state.${state}`)}</StatusBadge>
      </div>

      <ol className="flex items-center gap-2" aria-label={t('progressLabel')}>
        <Step done>{t('steps.sent')}</Step>
        <span aria-hidden="true" className={cn('h-px w-6 shrink-0 sm:w-10', tokens.divider)} />
        <Step done={answered} current={state === 'waiting'}>{t('steps.answer')}</Step>
        <span aria-hidden="true" className={cn('h-px w-6 shrink-0 sm:w-10', tokens.divider)} />
        <Step done={state === 'booked'} current={state === 'countered'}>{t('steps.booking')}</Step>
      </ol>

      {error ? <Alert tone="error">{error}</Alert> : null}

      {state === 'waiting' ? (
        <div className={cn('flex items-start gap-3 rounded-xl p-4', tokens.fillBrandSoft)}>
          <Clock3 aria-hidden="true" className={cn('mt-0.5 size-5 shrink-0', tokens.textBrand)} strokeWidth={1.75} />
          <div className="text-sm">
            <p className={cn('font-semibold', tokens.text)}>{t('waitingTitle', { provider: provider?.fullName ?? '' })}</p>
            <p className={cn('mt-1', tokens.textSecondary)}>{t('waitingBody')} <strong className={tokens.text}><Appointment at={request.respondBy} /></strong>.</p>
            <p className={cn('mt-1', tokens.textMuted)}>{t('reminderNote')}</p>
          </div>
        </div>
      ) : null}

      {state === 'countered' && counter ? (
        <div className={cn('space-y-4 rounded-xl border-2 p-4', 'border-primary')}>
          <div>
            <p className={cn('font-semibold', tokens.text)}>{t('counterTitle', { provider: provider?.fullName ?? '' })}</p>
            <p className={cn('mt-1 text-sm', tokens.textSecondary)}>{t('counterBody')}</p>
          </div>
          <dl className="grid gap-3 text-sm sm:grid-cols-3">
            <div><dt className={tokens.textMuted}>{t('newTime')}</dt><dd className="mt-1 flex items-center gap-1.5 font-semibold"><CalendarClock aria-hidden="true" className="size-4" /><Appointment at={counter.availableAt} /></dd></div>
            <div><dt className={tokens.textMuted}>{t('newPrice')}</dt><dd className="mt-1 font-semibold tabular-nums">{offerMoney(counter.price, request.currency, locale)}</dd></div>
            <div><dt className={tokens.textMuted}>{t('duration')}</dt><dd className="mt-1 font-semibold">{t('minutes', { count: counter.durationMinutes ?? 0 })}</dd></div>
          </dl>
          {counter.message ? (
            <p className={cn('flex items-start gap-2 rounded-lg p-3 text-sm', tokens.surfaceAlt)}>
              <MessageSquareText aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
              <span dir="auto" className="whitespace-pre-wrap break-words">{counter.message}</span>
            </p>
          ) : null}
          <p className={cn('text-xs', tokens.textMuted)}>{t('counterDeadline')} <Appointment at={request.respondBy} />.</p>
          <div className="flex flex-wrap gap-2">
            <Button size="md" loading={select.isPending} disabled={busy} onClick={accept}>{t('acceptCounter')}</Button>
            <Button size="md" variant="secondary" loading={decline.isPending} disabled={busy} onClick={refuse}>{t('declineCounter')}</Button>
          </div>
        </div>
      ) : null}

      {state === 'booked' ? (
        <div className={cn('flex flex-wrap items-center justify-between gap-3 rounded-xl p-4', tokens.fillSuccessSoft)}>
          <div className="flex items-start gap-3 text-sm">
            <CheckCircle2 aria-hidden="true" className={cn('mt-0.5 size-5 shrink-0', tokens.textSuccess)} strokeWidth={1.75} />
            <div>
              <p className={cn('font-semibold', tokens.text)}>{t('bookedTitle')}</p>
              <p className={cn('mt-1', tokens.textSecondary)}>{t('bookedBody')}</p>
            </div>
          </div>
          {request.bookingId ? <Link href={`/patient/bookings/${request.bookingId}`} className={buttonVariants({ variant: 'ink', size: 'md' })}>{t('openBooking')}</Link> : null}
        </div>
      ) : null}

      {next ? (
        <div className={cn('space-y-3 rounded-xl border p-4', tokens.border, tokens.surfaceAlt)}>
          <p className={cn('font-semibold', tokens.text)}>{t(`end.${state}`, { provider: provider?.fullName ?? '' })}</p>
          {state === 'providerDeclined' && request.providerResponse?.reason ? (
            <p className={cn('text-sm', tokens.textSecondary)}>{t('reason')}: <span dir="auto" className={tokens.text}>{request.providerResponse.reason}</span></p>
          ) : null}
          {state !== 'cancelled' ? (
            <div className="flex flex-wrap gap-2">
              {service?.id ? (
                <Link href={`/services/${service.id}`} className={buttonVariants({ variant: 'ink', size: 'md' })}>
                  <UserRoundSearch aria-hidden="true" className="size-4" />{t('chooseAnother')}
                </Link>
              ) : null}
              <Button size="md" variant="secondary" onClick={() => setRepublish((current) => ({ open: true, n: current.n + 1 }))}>
                <Send aria-hidden="true" className="size-4" />{t('postPublicly')}
              </Button>
            </div>
          ) : null}
        </div>
      ) : null}

      {service ? (
        <RequestSheet
          key={republish.n}
          open={republish.open}
          onOpenChange={(open) => setRepublish((current) => ({ ...current, open }))}
          service={service}
          initial={{ budget: request.budget, description: request.description, notes: request.notes, address: request.address }}
        />
      ) : null}
    </section>
  );
}
