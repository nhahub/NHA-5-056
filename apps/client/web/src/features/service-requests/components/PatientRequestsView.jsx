'use client';

import { useState } from 'react';
import { CalendarClock, ClipboardList, MapPin, UserRound } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { Alert } from '@/components/ui/Alert';
import { Button, buttonVariants } from '@/components/ui/Button';
import { tokens } from '@/components/ui/tokens';
import { EmptyState } from '@/features/provider/components/common/EmptyState';
import { StatusBadge } from '@/features/provider/components/common/StatusBadge';
import { governorateLabel } from '@/features/provider/constants/egypt-areas';
import { pickLocalized } from '@/features/provider/lib/catalog';
import { Link } from '@/i18n/navigation';
import { Sheet } from '@/features/provider/components/common/Sheet';
import { Textarea } from '@/components/ui/Textarea';
import { Appointment } from '@/features/booking/components/BookingParts';
import { offerMoney } from '../lib/offer-display.mjs';
import { cn } from '@/lib/utils/cn';
import { useCancelPatientRequest, useMyPatientRequests } from '../hooks/usePatientRequests';
import { directState } from './DirectRequestPanel';

const STATUS_TONE = {
  declined: 'warning',
  open: 'brand',
  assigned: 'success',
  completed: 'success',
  cancelled: 'neutral',
  expired: 'warning',
  rejected: 'error',
};

export function PatientRequestsView() {
  const t = useTranslations('patient.requests');
  const to = useTranslations('patient.offers');
  const te = useTranslations('patient.errors');
  const td = useTranslations('patient.direct');
  const locale = useLocale();
  const [statusFilter, setStatusFilter] = useState('all');
  const [cancelId, setCancelId] = useState(null);
  const [reason, setReason] = useState('');
  const [page, setPage] = useState(1);

  const query = useMyPatientRequests({ status: statusFilter, page });
  const cancelMutation = useCancelPatientRequest();
  const items = query.data?.requests ?? [];

  const handleCancel = async (id) => {
    try {
      await cancelMutation.mutateAsync({ id, reason: reason.trim() });
      setCancelId(null);
      setReason('');
      toast.success(t('cancelledToast'));
    } catch (error) {
      toast.error(error?.code && te.has(error.code) ? te(error.code) : te('fallback'));
    }
  };

  return (
    <div className="mx-auto flex w-full max-w-[920px] flex-col gap-6 px-4 py-8 sm:px-6 lg:py-12">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className={cn('text-[28px] leading-9 font-semibold', tokens.text)}>{t('title')}</h1>
          <p className={cn('mt-1 text-sm leading-6', tokens.textSecondary)}>{t('subtitle')}</p>
        </div>
        <Link href="/services" className={buttonVariants({ variant: 'ink', size: 'md' })}>
          {t('browseCta')}
        </Link>
      </div>

      <div className="flex flex-wrap gap-2">
        {['all', 'open', 'closed'].map((tab) => (
          <button
            key={tab}
            type="button"
            onClick={() => { setStatusFilter(tab); setPage(1); }}
            className={cn(
              'rounded-full border px-4 py-1.5 text-xs font-medium transition-colors',
              statusFilter === tab
                ? cn(tokens.inkButton, 'border-transparent')
                : cn(tokens.surfaceAlt, tokens.textSecondary, tokens.border, tokens.hoverFill),
            )}
          >
            {t(tab)}
          </button>
        ))}
      </div>

      {query.isPending ? (
        <div className="flex flex-col gap-3">
          {[1, 2].map((idx) => (
            <div key={idx} className={cn('h-32 animate-pulse rounded-2xl border', tokens.surfaceAlt, tokens.border)} />
          ))}
        </div>
      ) : query.isError ? (
        <Alert tone="error" action={<Button size="sm" variant="secondary" onClick={() => query.refetch()}>{to('retry')}</Button>}>{te('fallback')}</Alert>
      ) : items.length === 0 ? (
        <EmptyState
          icon={ClipboardList}
          title={t('emptyTitle')}
          description={t('emptyBody')}
          action={
            <Link href="/services" className={buttonVariants({ variant: 'ink', size: 'md' })}>
              {t('browseCta')}
            </Link>
          }
        />
      ) : (
        <ul className="flex flex-col gap-4">
          {items.map((req) => {
            const serviceTitle = req.service ? pickLocalized(req.service.nameAr, req.service.nameEn, locale) : '—';

            return (
              <li
                key={req.id}
                className={cn('flex flex-col gap-4 rounded-2xl border p-5', tokens.surface, tokens.border)}
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <StatusBadge tone={req.type === 'direct' ? 'info' : 'neutral'} dot={false}>
                        {req.type === 'direct' ? t('directBadge') : t('publicBadge')}
                      </StatusBadge>
                      <StatusBadge tone={STATUS_TONE[req.status] ?? 'neutral'}>
                        {t(`status.${req.status}`)}
                      </StatusBadge>
                    </div>
                    <h2 className={cn('mt-2 text-lg font-semibold', tokens.text)}>{serviceTitle}</h2>
                  </div>

                  {req.status === 'open' ? (
                    <Button
                      variant="secondary"
                      size="sm"
                      loading={cancelMutation.isPending}
                      onClick={() => { setCancelId(req.id); setReason(''); }}
                    >
                      {t('cancelAction')}
                    </Button>
                  ) : null}
                </div>

                <dl className={cn('flex flex-wrap gap-x-6 gap-y-2 text-sm', tokens.textSecondary)}>
                  <div className="flex items-center gap-1.5">
                    <CalendarClock aria-hidden="true" className="size-4" />
                    <dt className="sr-only">{t('preferredAt')}</dt>
                    <dd><Appointment at={req.preferredAt}/></dd>
                  </div>
                  {req.governorate ? (
                    <div className="flex items-center gap-1.5">
                      <MapPin aria-hidden="true" className="size-4" />
                      <dd>{governorateLabel(req.governorate, locale)}</dd>
                    </div>
                  ) : null}
                  {req.targetProvider ? (
                    <div className="flex items-center gap-1.5">
                      <UserRound aria-hidden="true" className="size-4" />
                      <dd>
                        {t('targetProvider')}: <strong className={tokens.text}>{req.targetProvider.fullName}</strong>
                      </dd>
                    </div>
                  ) : null}
                  <div>
                    <span>{t('budget')}: </span>
                    <strong className={cn('tabular-nums', tokens.text)}>{offerMoney(req.budget, req.currency, locale)}</strong>
                  </div>
                  {req.type !== 'direct' ? (
                    <div>{t('offersCount', { count: req.offersCount ?? 0 })} · {to('availableOffers', { count: req.availableOffersCount ?? 0 })}</div>
                  ) : null}
                </dl>
                <div className="space-y-2">
                  <p className="text-sm text-content-muted">{to('submittedAt')}: <Appointment at={req.createdAt}/></p>
                  {req.description && <p className="line-clamp-2 whitespace-pre-wrap break-words text-sm">{req.description}</p>}
                  {req.type !== 'direct' && <p className="text-sm text-content-muted">{req.acceptingOffers ? to('acceptingOffers') : to('notAcceptingOffers')}</p>}
                  {req.type === 'direct' && (
                    <p className={cn('text-sm', directState(req) === 'countered' ? cn('font-semibold', tokens.textBrand) : tokens.textMuted)}>
                      {td(`list.${directState(req)}`, { provider: req.targetProvider?.fullName ?? '' })}
                    </p>
                  )}
                  {req.selectedProvider && <p className="text-sm font-semibold">{to('selectedProvider')}: {req.selectedProvider.fullName}</p>}
                  <Link href={`/patient/requests/${req.id}`} className={buttonVariants({ variant: 'secondary', size: 'md' })}>{req.type === 'direct' ? td('viewRequest') : to('viewRequest')}</Link>
                </div>
                {req.bookingId && <Link href={`/patient/bookings/${req.bookingId}`} className={buttonVariants({ variant: 'secondary', size: 'sm' })}>{t('viewBooking')}</Link>}
              </li>
            );
          })}
        </ul>
      )}
      <div className="flex items-center justify-between gap-2">
        <Button size="sm" variant="secondary" disabled={page <= 1} onClick={() => setPage(p => p - 1)}>{t('previous')}</Button>
        <span>{page}</span>
        <Button size="sm" variant="secondary" disabled={page * (query.data?.limit || 20) >= (query.data?.total || 0)} onClick={() => setPage(p => p + 1)}>{t('next')}</Button>
      </div>
      <Sheet open={Boolean(cancelId)} onOpenChange={open => { if (!open && !cancelMutation.isPending) setCancelId(null); }} title={t('cancelAction')} description={t('cancelReasonHint')} closeLabel={t('close')} footer={<Button loading={cancelMutation.isPending} disabled={reason.trim().length < 5} onClick={() => handleCancel(cancelId)}>{t('cancelAction')}</Button>}>
        <Textarea aria-label={t('cancelReason')} value={reason} onChange={e => setReason(e.target.value)} />
      </Sheet>
    </div>
  );
}
