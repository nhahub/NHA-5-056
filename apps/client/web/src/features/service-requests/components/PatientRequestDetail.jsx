'use client';
import { useLocale, useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import { Button, buttonVariants } from '@/components/ui/Button';
import { Alert } from '@/components/ui/Alert';
import { tokens } from '@/components/ui/tokens';
import { cn } from '@/lib/utils/cn';
import { ListSkeleton } from '@/features/provider/components/common/Skeletons';
import { Appointment, BookingStatus, ServiceLabel, cardClass } from '@/features/booking/components/BookingParts';
import { PatientOffers } from '@/features/booking/components/PatientOffers';
import { governorateLabel } from '@/features/provider/constants/egypt-areas';
import { DirectRequestPanel } from './DirectRequestPanel';
import { usePatientRequestDetail } from '../hooks/usePatientRequests';
import { offerMoney, selectionErrorKey } from '../lib/offer-display.mjs';

export function PatientRequestDetail({ id }) {
  const t = useTranslations('patient.offers'), locale = useLocale();
  const q = usePatientRequestDetail(id);
  const data = q.data, request = data?.request;
  return <section className="mx-auto w-full max-w-6xl space-y-5 px-4 py-6 sm:px-6 lg:py-10" data-testid="patient-request-detail">
    <Link href="/patient/requests" className={buttonVariants({ size: 'sm', variant: 'secondary' })}>{t('backToRequests')}</Link>
    <div className="flex flex-wrap items-center justify-between gap-3"><h1 className="text-2xl font-semibold sm:text-3xl">{t('requestDetails')}</h1><Button size="sm" variant="secondary" loading={q.isFetching} onClick={() => q.refetch()}>{t('refresh')}</Button></div>
    {q.isPending ? <ListSkeleton rows={3}/> : q.isError ? <Alert tone="error" action={<Button size="sm" variant="secondary" onClick={() => q.refetch()}>{t('retry')}</Button>}>{t(selectionErrorKey(q.error))}</Alert> : request && <>
      <section className={cn(cardClass, 'space-y-4')}>
        <div className="flex flex-wrap items-start justify-between gap-2"><div><h2 className="text-xl font-semibold"><ServiceLabel service={data.service}/></h2><p className={cn('break-all text-xs', tokens.textMuted)}><bdi>{request.id}</bdi></p></div><BookingStatus status={request.status}/></div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <div><p className={tokens.textSecondary}>{t('originalSchedule')}</p><p className="font-semibold"><Appointment at={request.preferredTime?.from}/>{request.preferredTime?.to && <> — <Appointment at={request.preferredTime.to}/></>}</p></div>
          <div><p className={tokens.textSecondary}>{t('submittedAt')}</p><Appointment at={request.createdAt}/></div>
          <div><p className={tokens.textSecondary}>{t('budget')}</p>{offerMoney(request.budget, request.currency, locale)}</div>
          <div><p className={tokens.textSecondary}>{t('location')}</p><p className="break-words">{[request.address?.governorate && governorateLabel(request.address.governorate, locale),request.address?.city,request.address?.street,request.address?.buildingNumber,request.address?.apartmentNumber].filter(Boolean).join(' · ') || '—'}</p></div>
          <div><p className={tokens.textSecondary}>{t('expiresAt')}</p><Appointment at={request.expiresAt}/></div>
        </div>
        <div className={cn('border-t pt-4',tokens.border)}><h3 className="font-semibold">{t('requestDescription')}</h3><p className="mt-1 whitespace-pre-wrap break-words text-sm">{request.description}</p>{request.notes && <p className="mt-2 whitespace-pre-wrap break-words text-sm">{request.notes}</p>}</div>
        {request.cancellationReason && <Alert tone="info">{request.cancellationReason}</Alert>}
        {request.type === 'direct' && <p className={cn('text-xs', tokens.textMuted)}>{t('directHint')}</p>}
      </section>
      {request.type === 'direct' ? <DirectRequestPanel request={request} service={data.service}/> : <PatientOffers request={request} service={data.service}/>}
    </>}
  </section>;
}
