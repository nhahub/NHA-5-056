'use client';

import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Input } from '@/components/ui/Input';
import { bookingApi } from '@/features/booking/api/booking-api';
import { providerKeys } from '../../api/query-keys';
import { cairoLocalInstant } from '../../lib/schedule.mjs';
import { Clock3, MapPin, MessageSquareText, Navigation, Phone, Play, CircleCheckBig, X } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { Alert } from '@/components/ui/Alert';
import { Button, buttonVariants } from '@/components/ui/Button';
import { tokens } from '@/components/ui/tokens';
import { cn } from '@/lib/utils/cn';
import { REQUEST_ACTIONS } from '../../api/provider-endpoints';
import { areaLabel } from '../../constants/egypt-areas';
import { PROVIDER_ROUTES } from '../../constants/routes';
import {ReportForm} from '@/features/feedback/Feedback';
import { BookingChat } from '@/features/booking/components/BookingChat';
import { pickLocalized } from '../../lib/catalog';
import { ACTIVE_VISIT_STATUSES, REQUEST_STATUS, STATUS_TONE } from '../../constants/statuses';
import { useNow } from '../../hooks/useNow';
import { useRequestAction, useRequestDetails } from '../../hooks/useRequests';
import { providerErrorMessage } from '../../lib/error-message';
import { formatMoney } from '../../lib/format';
import { mapsLink } from '../../lib/visits';
import { PageHeader } from '../common/PageHeader';
import { ProviderAvatar } from '../common/ProviderAvatar';
import { QueryError } from '../common/QueryError';
import { SectionCard } from '../common/SectionCard';
import { ListSkeleton } from '../common/Skeletons';
import { StatusBadge } from '../common/StatusBadge';
import { WhenText } from '../common/WhenText';
import { DeclineSheet } from '../requests/DeclineSheet';
import { PatientLine } from '../requests/PatientLine';
import { CareInfoCard } from './CareInfoCard';
import { VisitSteps } from './VisitSteps';

/** /provider/visits/[id] — who, where, when, and the next action (start, finish or cancel). */
export function VisitDetail({ id, embedded = false }) {
  const t = useTranslations('provider.visits');
  const tr = useTranslations('provider.requestStatus');
  const schedule = useTranslations('provider.schedule');
  const ts = useTranslations('provider.services');
  const tp = useTranslations('provider');
  const locale = useLocale();
  const query = useRequestDetails(id, { authoritative: embedded });
  const action = useRequestAction({ serverConfirmed: true });
  const now = useNow();
  const [cancelOpen, setCancelOpen] = useState(false);
  const [declineOpen, setDeclineOpen] = useState(false);
  const [proposalError, setProposalError] = useState(false);
  const queryClient = useQueryClient();
  const propose = useMutation({
    mutationFn: (at) => bookingApi.proposeTime(id, at),
    onSuccess: async () => {
      await Promise.all([queryClient.invalidateQueries({queryKey:providerKeys.requests()}),queryClient.invalidateQueries({queryKey:providerKeys.schedule()}),queryClient.invalidateQueries({queryKey:['booking']})]);
      toast.success(schedule('proposalSent'));
    },
    onError: (error) => toast.error(providerErrorMessage(error,tp)),
  });
  const visit = query.data;

  const header = (
    <PageHeader
      backHref={embedded ? undefined : PROVIDER_ROUTES.visits}
      backLabel={t('back')}
      title={visit ? (pickLocalized(visit.service.nameAr, visit.service.nameEn, locale) || visit.service.title || t('detailTitle')) : t('detailTitle')}
      actions={visit ? <StatusBadge tone={STATUS_TONE.request[visit.status] ?? 'neutral'}>{tr(visit.status)}</StatusBadge> : null}
    />
  );

  if (query.isPending || (embedded && query.isFetching && !query.isFetchedAfterMount)) {
    return (
      <div className="mx-auto w-full max-w-[760px]">
        {header}
        <ListSkeleton rows={3} />
      </div>
    );
  }
  if (query.isError) return <QueryError error={query.error} onRetry={query.refetch} />;
  if (!visit) {
    return (
      <div className="mx-auto w-full max-w-[760px]">
        {header}
        <Alert tone="error">{t('notFound')}</Alert>
      </div>
    );
  }

  const run = (status, { reason, success } = {}) => {
    if (action.isPending || propose.isPending) return;
    action.mutate(
      { id: visit.id, status, reason },
      {
        onSuccess: () => {
          setCancelOpen(false);
          setDeclineOpen(false);
          toast.success(status === REQUEST_ACTIONS.accept ? tp('requests.acceptedToast') : status === REQUEST_ACTIONS.decline ? tp('requests.declinedToast') : t(success));
        },
        onError: (error) => toast.error(providerErrorMessage(error, tp)),
      },
    );
  };
  const busy = action.isPending || propose.isPending;
  const canTravel = ['confirmed', 'upcoming'].includes(visit.status);
  const canArrive = visit.status === 'provider_on_the_way';
  const canStart = visit.status === 'arrived';
  const canCancel = ['confirmed', 'upcoming', 'provider_on_the_way','arrived','pending_payment'].includes(visit.status) || (embedded && visit.status === 'pending');
  const pending = embedded && visit.status === 'pending';
  const activeProposal = visit.timeProposal?.status === 'pending' && Date.parse(visit.timeProposal.expiresAt) > now;
  const canPropose = embedded && ['pending','confirmed'].includes(visit.status) && !activeProposal;
  const canFinish = visit.status === REQUEST_STATUS.IN_PROGRESS;
  const { location, patient } = visit;
  const place = [location.address, areaLabel(location, locale)].filter(Boolean).join(locale === 'ar' ? '، ' : ', ');

  return (
    <div className="mx-auto w-full max-w-[760px]">
      {header}

      <div className="flex flex-col gap-5">
        {embedded && <p className={cn('break-all text-xs', tokens.textMuted)}>{schedule('reference')}: <bdi>{visit.id}</bdi></p>}
        <SectionCard>
          <div className="flex flex-col gap-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <WhenText value={visit.scheduledAt} className={cn('text-lg leading-7 font-semibold', tokens.text)} />
              <p className={cn('text-base font-semibold tabular-nums', tokens.text)}>{formatMoney(visit.price, locale, visit.currency)}</p>
            </div>
            <VisitSteps status={visit.status} />
            {visit.service.durationMinutes ? (
              <p className={cn('flex items-center gap-1.5 text-sm', tokens.textSecondary)}>
                <Clock3 aria-hidden="true" className="size-4" strokeWidth={1.75} />
                {ts('minutes', { count: visit.service.durationMinutes })}
              </p>
            ) : null}
          </div>
        </SectionCard>

        <div className="grid gap-5 md:grid-cols-2">
          <SectionCard title={t('patient')} titleId="visit-patient">
            <div className="flex items-center gap-3">
              <ProviderAvatar name={patient.name} photoUrl={patient.photoUrl} size={44} />
              <PatientLine request={visit} full className={cn('min-w-0 text-sm leading-6', tokens.text)} />
            </div>
            {/* The call button only while the visit is active; afterwards the number isn't needed. */}
            {patient.phone && ACTIVE_VISIT_STATUSES.has(visit.status) ? (
              <a href={`tel:${patient.phone}`} className={cn(buttonVariants({ variant: 'secondary', size: 'sm' }), 'mt-3')}>
                <Phone aria-hidden="true" className="size-4" strokeWidth={1.75} />
                <span dir="ltr">{patient.phone}</span>
              </a>
            ) : (
              <p className={cn('mt-2 text-xs', tokens.textMuted)}>{t('phoneHidden')}</p>
            )}
          </SectionCard>

          <SectionCard title={t('location')} titleId="visit-location">
            {place ? (
              <>
                <p className={cn('flex items-start gap-1.5 text-sm leading-6', tokens.text)}>
                  <MapPin aria-hidden="true" className="mt-1 size-4 shrink-0" strokeWidth={1.75} />
                  {place}
                </p>
                <a
                  href={mapsLink(location)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={cn(buttonVariants({ variant: 'secondary', size: 'sm' }), 'mt-3')}
                >
                  <Navigation aria-hidden="true" className="size-4" strokeWidth={1.75} />
                  {t('openMaps')}
                </a>
              </>
            ) : (
              <p className={cn('text-sm', tokens.textMuted)}>{t('noAddress')}</p>
            )}
          </SectionCard>
        </div>

        <CareInfoCard bookingId={visit.id} status={visit.status} />

        {embedded && visit.deliveryMode === 'home_visit' && <p className={cn('text-sm', tokens.textSecondary)}>{schedule('delivery.home_visit')}</p>}
        {embedded && visit.statusHistory.length > 0 && <SectionCard title={schedule('history')}><ol className="space-y-2">{visit.statusHistory.map((entry, index) => <li key={entry._id ?? index} className="flex flex-wrap justify-between gap-2 text-sm"><span>{tr(entry.to === 'pending_provider' ? 'pending' : entry.to === 'provider_rejected' ? 'rejected' : entry.to)}</span><WhenText value={entry.timestamp} /></li>)}</ol></SectionCard>}
        {embedded && visit.cancellationReason && <SectionCard title={schedule('cancellationReason')}><p className="break-words">{visit.cancellationReason}</p></SectionCard>}
        {visit.notes ? (
          <SectionCard title={t('notes')} titleId="visit-notes">
            <p className={cn('flex items-start gap-2 text-sm leading-6', tokens.textSecondary)}>
              <MessageSquareText aria-hidden="true" className="mt-1 size-4 shrink-0" strokeWidth={1.75} />
              {visit.notes}
            </p>
          </SectionCard>
        ) : null}

        <ReportForm key={id} bookingId={id} role="provider"/>
        {['confirmed', 'upcoming', 'provider_on_the_way', 'arrived', 'in_progress', 'completed', 'cancelled'].includes(visit.status) && !(visit.paymentMethod==='visa_simulation'&&visit.paymentStatus==='unpaid') && <BookingChat bookingId={id} role="provider" />}
        {pending && <SectionCard title={schedule('pendingActions')}><div className="flex flex-wrap gap-2"><Button size="md" disabled={busy} loading={action.isPending} onClick={()=>run(REQUEST_ACTIONS.accept)}>{tp('requests.accept')}</Button><Button size="md" variant="secondary" disabled={busy} onClick={()=>setDeclineOpen(true)}>{tp('requests.declineAction')}</Button></div></SectionCard>}
        {embedded && activeProposal && <SectionCard title={schedule('proposedTime')}><WhenText value={visit.timeProposal.proposedScheduledAt}/><p className={cn('mt-1 text-sm',tokens.textMuted)}>{schedule('proposalHelp')}</p></SectionCard>}
        {canPropose && <SectionCard title={schedule('proposeTime')}><form className="space-y-3" onSubmit={event=>{event.preventDefault();if(busy)return;const data=new FormData(event.currentTarget);const at=cairoLocalInstant(String(data.get('date')),String(data.get('time')));setProposalError(!at || Date.parse(at)<Date.now()+7200000);if(at && Date.parse(at)>=Date.now()+7200000)propose.mutate(at);}}><p className={cn('text-sm',tokens.textSecondary)}>{schedule('proposalHelp')}</p><div className="grid gap-2 sm:grid-cols-2"><label className="text-sm">{schedule('date')}<Input name="date" type="date" required/></label><label className="text-sm">{schedule('time')}<Input name="time" type="time" required/></label></div>{proposalError&&<Alert tone="error">{schedule('invalidTime')}</Alert>}<Button size="md" type="submit" disabled={busy} loading={propose.isPending}>{schedule('proposeTime')}</Button></form></SectionCard>}
        {canTravel || canArrive || canStart || canFinish || canCancel ? (
          <div className={cn('flex flex-col-reverse gap-3 border-t pt-5 sm:flex-row sm:justify-between', tokens.border)}>
            {canCancel ? (
              <Button variant="ghost" size="md" disabled={busy} onClick={() => setCancelOpen(true)}>
                <X aria-hidden="true" className="size-4" strokeWidth={1.75} />
                {t('cancel')}
              </Button>
            ) : (
              <span />
            )}
            {canTravel ? (
              <Button variant="ink" size="md" loading={busy} onClick={() => run(REQUEST_ACTIONS.travel, { success: 'travelToast' })} className="sm:min-w-44">
                <Navigation aria-hidden="true" className="size-4" strokeWidth={1.75} />{t('travel')}
              </Button>
            ) : canArrive ? (
              <Button variant="ink" size="md" loading={busy} onClick={() => run(REQUEST_ACTIONS.arrive, { success: 'arrivedToast' })} className="sm:min-w-44">
                <MapPin aria-hidden="true" className="size-4" strokeWidth={1.75} />{t('arrive')}
              </Button>
            ) : canStart ? (
              <Button variant="ink" size="md" loading={busy} onClick={() => run(REQUEST_ACTIONS.start, { success: 'startedToast' })} className="sm:min-w-44">
                <Play aria-hidden="true" className="size-4 rtl:rotate-180" strokeWidth={1.75} />
                {t('start')}
              </Button>
            ) : canFinish ? (
              <Button variant="ink" size="md" loading={busy} onClick={() => run(REQUEST_ACTIONS.complete, { success: 'completedToast' })} className="sm:min-w-44">
                <CircleCheckBig aria-hidden="true" className="size-4" strokeWidth={1.75} />
                {t('complete')}
              </Button>
            ) : null}
          </div>
        ) : null}
      </div>

      {pending && <DeclineSheet open={declineOpen} onOpenChange={setDeclineOpen} pending={busy} onConfirm={reason=>run(REQUEST_ACTIONS.decline,{reason})}/> }
      <DeclineSheet
        mode="cancel"
        open={cancelOpen}
        onOpenChange={setCancelOpen}
        pending={busy}
        onConfirm={(reason) => run(REQUEST_ACTIONS.cancel, { reason, success: 'cancelledToast' })}
      />
    </div>
  );
}
