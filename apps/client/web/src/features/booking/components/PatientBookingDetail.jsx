'use client';

import { CancelSimulationBooking } from './SimulationFinance';
import { SimulationCheckout } from './SimulationCheckout';
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { CalendarDays, Clock3, MapPin, Wallet, ChevronLeft } from 'lucide-react';
import { Link } from '@/i18n/navigation';
import { buttonVariants } from '@/components/ui/Button';
import { tokens } from '@/components/ui/tokens';
import { cn } from '@/lib/utils/cn';
import { ProviderAvatar } from '@/features/provider/components/common/ProviderAvatar';
import {ReviewForm,ReportForm} from '@/features/feedback/Feedback';
import { BookingChat } from './BookingChat';
import { PatientVisitLifecycle } from './PatientVisitLifecycle';
import { bookingApi } from '../api/booking-api';
import { Appointment, BookingQueryState, BookingStatus, cardClass, ServiceLabel, useBookingText } from './BookingParts';

const FINAL_STATUSES = new Set(['completed', 'rated', 'cancelled', 'provider_rejected']);

function Detail({ icon: Icon, label, children, className }) {
  return <div className={cn('flex min-w-0 items-start gap-3 rounded-xl p-3 sm:p-4', tokens.surfaceAlt, className)}><Icon aria-hidden="true" className="mt-0.5 size-5 shrink-0" strokeWidth={1.75}/><div className="min-w-0"><dt className={cn('text-xs', tokens.textMuted)}>{label}</dt><dd className="mt-1 break-words text-sm font-medium leading-6">{children}</dd></div></div>;
}

export function PatientBookingDetail({ id }) {
  const t = useBookingText();
  // Full booking every 20 s while it can still change; the live visit screen polls its own small read.
  const query = useQuery({ queryKey: ['booking','patient','detail',id], queryFn: () => bookingApi.detail('patient',id), refetchInterval: (state) => FINAL_STATUSES.has(state.state.data?.status) ? false : 20000, refetchIntervalInBackground: false });
  const b = query.data;
  const [checkoutOpen,setCheckoutOpen]=useState(false);
  return (
    <main className="mx-auto max-w-[1120px] space-y-5 px-4 py-8 sm:px-6">
      <Link href="/patient/bookings" className={buttonVariants({variant:'ghost',size:'sm'})}><ChevronLeft aria-hidden="true" size={17} className="rtl:rotate-180" strokeWidth={1.75}/>{t('myBookings')}</Link>
      <header><h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">{t('bookingDetails')}</h1><p className={cn('mt-1 text-sm', tokens.textSecondary)}>{t('appointmentInformationAndVisitProgress')}</p></header>
      <BookingQueryState query={query}>
        {b && <>
          <section className={cn(cardClass, 'space-y-5')}>
            <div className="flex flex-wrap items-start justify-between gap-3"><h2 className="text-xl font-semibold"><ServiceLabel service={b.catalogId || b.serviceId}/></h2><BookingStatus status={b.status}/></div>
            <div className={cn('flex flex-wrap items-center justify-between gap-3 border-y py-4', tokens.border)}>
              <div className="flex min-w-0 items-center gap-3"><ProviderAvatar name={b.providerId?.fullName} photoUrl={b.providerId?.photoUrl} size={60}/><div className="min-w-0"><p className={cn('text-xs', tokens.textMuted)}>{t('assignedHealthcareProvider')}</p><p className="break-words text-base font-semibold">{b.providerId?.fullName || '—'}</p>{typeof b.providerId?.yearsOfExperience === 'number' && <p className={cn('text-sm',tokens.textSecondary)}>{b.providerId.yearsOfExperience} {t('yearsOfExperience')}</p>}</div></div>
              {b.providerId?._id && <Link className={buttonVariants({variant:'secondary',size:'sm'})} href={`/providers/${b.providerId._id}`}>{t('viewProfile')}</Link>}
            </div>
            <dl className="grid gap-3 sm:grid-cols-2">
              <Detail icon={CalendarDays} label={t('appointmentCairoTime')}><Appointment at={b.scheduledAt}/></Detail>
              <Detail icon={Clock3} label={t('expectedDuration')}>{b.durationMinutes} {t('minutes')}</Detail>
              <Detail icon={Wallet} label={t('agreedPrice')}><span dir="ltr">{b.priceSnapshot} {b.currencySnapshot || 'EGP'}</span></Detail>
              <Detail icon={MapPin} label={t('visitAddress')}>{[b.address?.street,b.address?.buildingNumber,b.address?.apartmentNumber,b.address?.city,b.address?.governorate].filter(Boolean).join(', ') || '—'}</Detail>
            </dl>
            {['paid_simulation','refunded_simulation'].includes(b.paymentStatus) && <Link href='/patient/payments' className='text-primary underline'>{t('paymentHistory')}</Link>}
            {b.cancellationReason && <p className={cn('rounded-xl p-3 text-sm', tokens.surfaceAlt)}>{t('cancellationReason')}: {b.cancellationReason}</p>}
          </section>
          <PatientVisitLifecycle booking={b} onChanged={() => query.refetch()} />
          {(b.status==='pending_payment'||checkoutOpen) && <SimulationCheckout booking={b} onStarted={()=>setCheckoutOpen(true)} onPaid={()=>{setCheckoutOpen(false);return query.refetch();}}/>}
          <CancelSimulationBooking booking={b} onChanged={()=>query.refetch()}/>
          <ReviewForm key={id} booking={b}/><ReportForm key={`report-${id}`} bookingId={id} role="patient"/>
          {['confirmed','upcoming','provider_on_the_way','arrived','in_progress','completed','cancelled'].includes(b.status) && !(b.paymentMethod==='visa_simulation' && b.paymentStatus==='unpaid') && <BookingChat bookingId={id}/>}
        </>}
      </BookingQueryState>
    </main>
  );
}
