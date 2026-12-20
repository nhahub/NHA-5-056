'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { CalendarDays, Clock3, ChevronRight, RefreshCw } from 'lucide-react';
import { Button, buttonVariants } from '@/components/ui/Button';
import { tokens } from '@/components/ui/tokens';
import { cn } from '@/lib/utils/cn';
import { Link } from '@/i18n/navigation';
import { ProviderAvatar } from '@/features/provider/components/common/ProviderAvatar';
import { bookingApi } from '../api/booking-api';
import { Appointment, BookingQueryState, BookingStatus, cardClass, Pager, ServiceLabel, useBookingText } from './BookingParts';

export function PatientBookings() {
  const t = useBookingText();
  const [page, setPage] = useState(1);
  const [scope, setScope] = useState('active');
  const query = useQuery({
    queryKey: ['booking', 'patient', 'list', scope, page],
    queryFn: () => bookingApi.list('patient', { page, scope }),
    refetchInterval: 20000,
  });
  const tabs = [{ id: 'active', label: t('activeUpcoming') }, { id: 'history', label: t('history') }, { id: 'all', label: t('allBookings') }];
  return (
    <main className="mx-auto max-w-[1040px] space-y-6 px-4 py-8 sm:px-6 sm:py-10">
      <header className={cn('flex flex-wrap items-start justify-between gap-4 rounded-3xl border p-5 sm:p-7', tokens.surface, tokens.border)}>
        <div className="flex min-w-0 items-start gap-4">
          <span className={cn('hidden size-12 shrink-0 items-center justify-center rounded-xl sm:flex', tokens.fillBrandSoft, tokens.textBrand)}><CalendarDays aria-hidden="true" size={23} strokeWidth={1.75}/></span>
          <div><h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">{t('myBookings')}</h1><p className={cn('mt-2 max-w-lg text-sm leading-6', tokens.textSecondary)}>{t('manageYourHomeHealthcareAppointmentsFollowVisitProgressAndReviewYourBookingHistory')}</p></div>
        </div>
        <Link href='/patient/payments' className={buttonVariants({variant:'secondary',size:'sm'})}>{t('paymentHistory')}</Link>
        <Button size="sm" variant="secondary" disabled={query.isFetching} onClick={() => query.refetch()}><RefreshCw aria-hidden="true" className={cn('size-4', query.isFetching && 'animate-spin')} strokeWidth={1.75}/>{t('refresh')}</Button>
      </header>
      <div className={cn('flex flex-wrap items-center gap-2 border-b pb-3', tokens.border)} aria-label={t('filterBookings')}>
        {tabs.map(tab => <Button key={tab.id} variant={scope === tab.id ? 'primary' : 'ghost'} size="sm" aria-pressed={scope === tab.id} onClick={() => { setScope(tab.id); setPage(1); }}>{tab.label}</Button>)}
      </div>
      <BookingQueryState query={query} empty={!query.data?.data?.length}>
        <ul className="grid gap-4 sm:grid-cols-2">
          {query.data?.data?.map(b => (
            <li key={b._id} className={cn(cardClass, 'flex min-w-0 flex-col gap-4')}>
              <div className="flex flex-wrap items-start justify-between gap-2"><h2 className="min-w-0 break-words text-lg font-semibold"><ServiceLabel service={b.catalogId || b.serviceId}/></h2><BookingStatus status={b.status}/></div>
              <div className="flex min-w-0 items-center gap-3"><ProviderAvatar name={b.providerId?.fullName} photoUrl={b.providerId?.photoUrl} size={46}/><div className="min-w-0"><p className={cn('text-xs', tokens.textMuted)}>{t('healthcareProvider')}</p><p className="break-words text-sm font-medium">{b.providerId?.fullName || '—'}</p></div></div>
              <div className={cn('flex flex-wrap items-start justify-between gap-3 rounded-xl p-3 text-sm', tokens.surfaceAlt)}><div className="flex min-w-0 gap-2"><Clock3 aria-hidden="true" size={18} strokeWidth={1.75}/><div><p className={cn('text-xs', tokens.textMuted)}>{t('appointmentCairoTime')}</p><p className="mt-1 font-medium"><Appointment at={b.scheduledAt}/></p></div></div><div><p className={cn('text-xs', tokens.textMuted)}>{t('agreedPrice')}</p><p className="mt-1 font-semibold" dir="ltr">{b.priceSnapshot} {b.currencySnapshot || 'EGP'}</p></div></div>
              <Link href={`/patient/bookings/${b._id}`} className={cn(buttonVariants({ variant: 'secondary', size: 'md' }), 'mt-auto justify-between')}><span>{t('bookingDetails')}</span><ChevronRight aria-hidden="true" size={17} className="rtl:rotate-180" strokeWidth={1.75}/></Link>
            </li>
          ))}
        </ul>
      </BookingQueryState>
      {query.data?.pagination?.pages > 1 && <Pager page={page} setPage={setPage} pagination={query.data.pagination}/>}
    </main>
  );
}
