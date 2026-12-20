'use client';

import { useMemo, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useLocale, useTranslations } from 'next-intl';
import { CalendarDays, ChevronLeft, ChevronRight, Clock3, Inbox, RefreshCw, X, Lock } from 'lucide-react';
import { Dialog } from 'radix-ui';
import { Button, buttonVariants } from '@/components/ui/Button';
import { tokens } from '@/components/ui/tokens';
import { cn } from '@/lib/utils/cn';
import { Link } from '@/i18n/navigation';
import { bookingApi } from '@/features/booking/api/booking-api';
import { Appointment, ServiceLabel, BookingStatus } from '@/features/booking/components/BookingParts';
import { OfferForm, PublicWithdrawOffer } from '@/features/booking/components/ProviderMarketplace';
import { providerKeys } from '../../api/query-keys';
import { useNow } from '../../hooks/useNow';
import { useProviderProfile } from '../../hooks/useProviderProfile';
import { addDays, collectPages, dayKey, groupSchedule, matchesRequest, rangeDays } from '../../lib/schedule.mjs';
import { PROVIDER_ROUTES } from '../../constants/routes';
import { QueryError } from '../common/QueryError';
import { ListSkeleton } from '../common/Skeletons';
import { PageHeader } from '../common/PageHeader';
import { StatusBadge } from '../common/StatusBadge';
import { TabsContent, TabsList, TabsRoot, TabsTrigger } from '../common/Tabs';
import { VisitDetail } from '../visits/VisitDetail';

const FILTERS = ['all','requests','confirmed','pending','upcoming','completed','cancelled'];
const POLL = 20_000;
const emptyDay = { requests: [], bookings: [] };
const card = cn('rounded-2xl border p-4', tokens.surface, tokens.border);
function dateLabel(key, locale, options) { return new Intl.DateTimeFormat(locale, { timeZone:'UTC', ...options }).format(new Date(`${key}T12:00:00Z`)); }
function Delivery({ value }) {
  const t = useTranslations('provider.schedule');
  const key = {home:'home_visit',home_visit:'home_visit',clinic:'clinic',clinic_visit:'clinic',online:'online',teleconsultation:'online'}[value];
  return key ? <span>{t(`delivery.${key}`)}</span> : null;
}
function ActivityCard({ item, kind, open }) {
  const t = useTranslations('provider.schedule');
  const request = kind === 'request';
  const at = request ? item.preferredTime?.from : item.scheduledAt;
  return <article data-schedule-kind={kind} className={card}>
    <div className="flex flex-wrap items-start justify-between gap-2">
      <h3 className="min-w-0 break-words font-semibold"><ServiceLabel service={request ? item.service : item.catalogId || item.serviceId} /></h3>
      <BookingStatus status={item.status} />
      {request && item.alreadyApplied && <StatusBadge tone="brand">{t('alreadyApplied')}</StatusBadge>}
    </div>
    <div className={cn('mt-2 flex flex-wrap items-center gap-2 text-sm',tokens.textSecondary)}><Clock3 className="size-4" aria-hidden="true"/><Appointment at={at}/>{request && item.preferredTime?.to && <> – <Appointment at={item.preferredTime.to}/></>}</div>
    <div className={cn('mt-2 flex flex-wrap gap-x-3 gap-y-1 text-sm',tokens.textSecondary)}>
      {!request && item.patientId?.fullName && <span>{item.patientId.fullName}</span>}
      <Delivery value={request ? item.service?.deliveryType : item.deliveryMode} />
      <span>{[request ? item.governorate : item.address?.governorate, request ? item.city : item.address?.city].filter(Boolean).join(' · ')}</span>
    </div>
    {request && <p className={cn('mt-1 text-xs',tokens.textMuted)}>{t('received')}: <Appointment at={item.createdAt}/></p>}
    {request && <p className={cn('mt-2 line-clamp-2 break-words text-sm',tokens.textSecondary)}>{item.description}</p>}
    <Button className="mt-3" variant="secondary" size="md" onClick={() => open({kind,id:String(item.id ?? item._id)})}>{t('details')}</Button>
  </article>;
}
function RequestDetail({ id, done }) {
  const locale = useLocale();
  const t = useTranslations('provider.schedule');
  const q = useQuery({queryKey:providerKeys.scheduleRequest(id),queryFn:({signal})=>bookingApi.requestDetail(id,signal),staleTime:0,refetchInterval:POLL,refetchOnWindowFocus:true});
  if (q.isPending) return <ListSkeleton rows={2}/>;
  if (q.isError) return <QueryError error={q.error} onRetry={q.refetch}/>;
  const { request, service, alreadyApplied, existingOffer, canWithdraw } = q.data ?? {};
  if (!request?.id) return <p role="alert">{t('invalidResponse')}</p>;
  return <div className="space-y-4">
    <section className={card}>
      <div className="flex flex-wrap justify-between gap-2"><h3 className="font-semibold"><ServiceLabel service={service}/></h3><BookingStatus status={request.status}/></div>
      <p className={cn('mt-2 break-all text-xs',tokens.textMuted)}>{t('reference')}: <bdi>{request.id}</bdi></p>
      <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
        <div><dt className={tokens.textMuted}>{t('preferred')}</dt><dd><Appointment at={request.preferredTime?.from}/>{request.preferredTime?.to && <> – <Appointment at={request.preferredTime.to}/></>}</dd></div>
        <div><dt className={tokens.textMuted}>{t('received')}</dt><dd><Appointment at={request.createdAt}/></dd></div>
        <div><dt className={tokens.textMuted}>{t('location')}</dt><dd>{[request.governorate,request.city].filter(Boolean).join(' · ') || '—'}</dd></div>
        <div><dt className={tokens.textMuted}>{t('budget')}</dt><dd>{request.budget == null ? '—' : new Intl.NumberFormat(locale,{style:'currency',currency:request.currency || 'EGP'}).format(request.budget)}</dd></div>
        <div><dt className={tokens.textMuted}>{t('deliveryLabel')}</dt><dd>{service?.deliveryType ? <Delivery value={service.deliveryType}/> : '—'}</dd></div>
        <div><dt className={tokens.textMuted}>{t('offerCount')}</dt><dd>{request.offersCount}</dd></div>
      </dl>
      <h4 className="mt-4 text-sm font-semibold">{t('description')}</h4><p className="whitespace-pre-wrap break-words text-sm">{request.description}</p>
      {request.notes && <><h4 className="mt-3 text-sm font-semibold">{t('notes')}</h4><p className="whitespace-pre-wrap break-words text-sm">{request.notes}</p></>}
      <p className={cn('mt-3 text-xs',tokens.textMuted)}>{t('privacy')}</p>
    </section>
    {alreadyApplied ? <section className={card}><h3 className="font-semibold">{t('alreadyApplied')}</h3>{existingOffer && <><BookingStatus status={existingOffer.status}/><p><Appointment at={existingOffer.availableAt}/></p><PublicWithdrawOffer offerId={existingOffer.id} allowed={canWithdraw}/></>}</section> : request.status === 'open' && <section className={card}><h3 className="mb-1 font-semibold">{t('sendOffer')}</h3><p className={cn('mb-4 text-sm',tokens.textSecondary)}>{t('offerHelp')}</p><OfferForm request={request} service={service} close={done}/></section>}
  </div>;
}

export function ProviderSchedule() {
  const t = useTranslations('provider.schedule');
  const locale = useLocale();
  const now = useNow();
  const today = dayKey(now);
  const [startOverride,setStart] = useState(null);
  const start = startOverride ?? today;
  const end = start ? addDays(start,30) : null;
  const days = useMemo(()=>start ? rangeDays(start):[],[start]);
  const [filter,setFilter] = useState('all');
  const [selected,setSelected] = useState(null);
  const [tab,setTab] = useState('requests');
  const [detail,setDetail] = useState(null);
  const [queuePage,setQueuePage] = useState(1);
  const opener = useRef(null);
  const profile = useProviderProfile();
  // Marketplace service decides eligibility; existing assigned bookings remain accessible even if the provider is unavailable.
  const ready = Boolean(today && profile.isSuccess && profile.data?.profile);
  const range = useQuery({queryKey:providerKeys.scheduleRange(start,end),enabled:ready,queryFn:async({signal})=>{
    const fetchRange = (fn,field)=>collectPages(page=>fn({dateFrom:start,dateTo:end,page,limit:50,...(field==='requests'?{applicationState:'all'}:{})},signal),field,signal);
    const [requests,bookings] = await Promise.all([fetchRange(bookingApi.scheduleRequests,'requests'),fetchRange(bookingApi.scheduleBookings,'bookings')]);
    return {requests,bookings};
  },staleTime:10_000,refetchInterval:POLL,refetchOnWindowFocus:true});
  const queue = useQuery({queryKey:providerKeys.scheduleUnscheduled(queuePage),enabled:ready && matchesRequest(filter),queryFn:({signal})=>bookingApi.scheduleRequests({unscheduled:true,page:queuePage,limit:20,applicationState:'all'},signal),refetchInterval:POLL,staleTime:10_000,refetchOnWindowFocus:true});
  const groups = useMemo(()=>groupSchedule(days,range.data?.requests ?? [],range.data?.bookings ?? [],filter,today),[days,range.data,filter,today]);
  const totals = useMemo(()=>Object.values(groups).reduce((sum,d)=>({requests:sum.requests+d.requests.length,bookings:sum.bookings+d.bookings.length}),{requests:0,bookings:0}),[groups]);
  const selectedDay = groups[selected] ?? emptyDay;
  const isQueue = selected === 'unscheduled';
  function selectDay(key,event) { opener.current=event.currentTarget;setStart(start);setSelected(key);setDetail(null);setTab(key==='unscheduled'||groups[key]?.requests.length||!groups[key]?.bookings.length?'requests':'bookings'); }
  function move(offset) { if(start) setStart(addDays(start,offset));setSelected(null);setDetail(null); }
  const close = ()=>{setSelected(null);setDetail(null);};
  const refresh = ()=>{range.refetch();if(matchesRequest(filter)) queue.refetch();};
  const drawerItems = isQueue ? queue.data?.requests ?? [] : selectedDay.requests;
  return <div className="space-y-5">
    <PageHeader title={t('title')} subtitle={t('subtitle')} actions={<Link href={PROVIDER_ROUTES.requests} className={buttonVariants({variant:'secondary',size:'md'})}>{t('marketplace')}</Link>}/>
    {profile.isError ? <QueryError error={profile.error} onRetry={profile.refetch}/> : profile.isPending || !today ? <ListSkeleton rows={3}/> : !ready ? <div className={card}><Lock className="mb-2 size-5"/><p>{t('profileRequired')}</p><Link href={PROVIDER_ROUTES.setup} className={cn('mt-3',buttonVariants({variant:'secondary',size:'md'}))}>{t('setup')}</Link></div> : <>
      <section className={cn('rounded-3xl border p-4 sm:p-6',tokens.surface,tokens.border)}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div><div className={cn('mb-1 flex items-center gap-2 text-xs font-semibold',tokens.textBrand)}><CalendarDays className="size-4" aria-hidden="true"/>{t('rolling')}</div><h2 className="text-xl font-semibold">{dateLabel(start,locale,{day:'numeric',month:'short',year:'numeric'})} – {dateLabel(addDays(start,29),locale,{day:'numeric',month:'short',year:'numeric'})}</h2><p className={cn('mt-1 text-xs',tokens.textMuted)}>{t('timezone')}</p></div>
          <div className="flex flex-wrap items-center gap-2"><Button size="icon" variant="secondary" aria-label={t('previous')} onClick={()=>move(-30)}><ChevronLeft className="size-5 rtl:rotate-180"/></Button><Button size="md" variant="secondary" onClick={()=>{setStart(null);close();}}>{t('today')}</Button><Button size="icon" variant="secondary" aria-label={t('next')} onClick={()=>move(30)}><ChevronRight className="size-5 rtl:rotate-180"/></Button><Button size="icon" variant="ghost" aria-label={t('refresh')} onClick={refresh} loading={range.isFetching}><RefreshCw className="size-4"/></Button></div>
        </div>
        <div className="mt-5 grid grid-cols-2 gap-3"><div className={cn('rounded-2xl p-4',tokens.fillInfoSoft,tokens.textInfo)}><Inbox className="mb-2 size-5"/><p className="text-xs font-semibold">{t('requests')}</p><p className="text-2xl font-semibold tabular-nums">{range.isSuccess?totals.requests:'—'}</p></div><div className={cn('rounded-2xl p-4',tokens.fillBrandSoft,tokens.textBrand)}><CalendarDays className="mb-2 size-5"/><p className="text-xs font-semibold">{t('bookings')}</p><p className="text-2xl font-semibold tabular-nums">{range.isSuccess?totals.bookings:'—'}</p></div></div>
        <div className="my-5 flex flex-wrap items-center justify-between gap-3"><label className="flex items-center gap-2 text-sm font-medium">{t('filter')}<select data-testid="schedule-filter" value={filter} onChange={e=>setFilter(e.target.value)} className={cn('rounded-lg border px-3 py-2',tokens.surface,tokens.border,tokens.focusRing)}>{FILTERS.map(key=><option key={key} value={key}>{t(`filters.${key}`)}</option>)}</select></label><div className="flex flex-wrap gap-2"><StatusBadge tone="info">{t('requests')}</StatusBadge><StatusBadge tone="brand">{t('bookings')}</StatusBadge></div></div>
        {range.isError ? <QueryError error={range.error} onRetry={range.refetch}/> : range.isPending ? <ListSkeleton rows={4}/> : <div data-testid="schedule-grid" role="group" className="grid grid-cols-3 gap-2 sm:grid-cols-5 lg:grid-cols-6" aria-label={t('calendar')}>
          {days.map(key=>{const g=groups[key];return <button key={key} data-schedule-date={key} type="button" aria-pressed={selected===key} aria-current={key===today?'date':undefined} aria-label={t('dayLabel',{date:dateLabel(key,locale,{dateStyle:'full'}),requests:g.requests.length,bookings:g.bookings.length})} onClick={e=>selectDay(key,e)} className={cn('flex min-h-28 min-w-0 flex-col gap-1 break-words rounded-xl border p-2 text-start transition-colors sm:p-3',tokens.surface,tokens.border,tokens.hoverFill,tokens.focusRing, key===today&&'ring-1 ring-primary',selected===key&&'border-primary bg-primary-soft ring-1 ring-primary')}>
            <span className={cn('text-xs',tokens.textMuted)}>{dateLabel(key,locale,{weekday:'short'})}</span><span className="text-xl font-semibold tabular-nums">{dateLabel(key,locale,{day:'numeric'})} <span className={cn('text-xs font-normal',tokens.textMuted)}>{dateLabel(key,locale,{month:'short'})}</span></span>
            {g.requests.length>0&&<span className={cn('rounded-md px-1.5 py-0.5 text-xs font-semibold',tokens.fillInfoSoft,tokens.textInfo)}>{t('requestCount',{count:g.requests.length})}</span>}{g.bookings.length>0&&<span className={cn('rounded-md px-1.5 py-0.5 text-xs font-semibold',tokens.fillBrandSoft,tokens.textBrand)}>{t('bookingCount',{count:g.bookings.length})}</span>}
          </button>;})}
        </div>}
      </section>
      {matchesRequest(filter)&&<section className={card}><h2 className="font-semibold">{t('unscheduled')}</h2><p className={cn('mt-1 text-sm',tokens.textSecondary)}>{t('unscheduledHelp')}</p>{queue.isError?<QueryError error={queue.error} onRetry={queue.refetch}/>:queue.isPending?<ListSkeleton rows={1}/>:<Button size="md" variant="secondary" className="mt-3" data-testid="schedule-queue" onClick={e=>selectDay('unscheduled',e)}>{t('openQueue',{count:queue.data?.pagination?.total ?? 0})}</Button>}</section>}
    </>}
    <Dialog.Root open={Boolean(selected)} onOpenChange={open=>{if(!open)close();}}>
      <Dialog.Portal><Dialog.Overlay className={cn('fixed inset-0 z-50',tokens.scrim)}/><Dialog.Content data-testid="schedule-drawer" onCloseAutoFocus={e=>{e.preventDefault();opener.current?.focus();}} dir={locale==='ar'?'rtl':'ltr'} className={cn('fixed inset-x-0 bottom-0 z-50 flex h-[94dvh] flex-col rounded-t-3xl border outline-none sm:inset-y-0 sm:start-auto sm:end-0 sm:h-dvh sm:w-[min(100%,38rem)] sm:rounded-none',tokens.overlaySurface,tokens.border)}>
        <header className={cn('flex items-start justify-between gap-3 border-b p-4 sm:p-6',tokens.border)}><div className="min-w-0"><Dialog.Title className="text-xl font-semibold">{isQueue?t('unscheduled'):selected?dateLabel(selected,locale,{dateStyle:'full'}):t('calendar')}</Dialog.Title><Dialog.Description className={cn('mt-1 text-sm',tokens.textSecondary)}>{isQueue?t('unscheduledHelp'):t('daySummary',{requests:selectedDay.requests.length,bookings:selectedDay.bookings.length})}</Dialog.Description></div><Dialog.Close asChild><Button size="icon" variant="ghost" aria-label={t('close')}><X className="size-5"/></Button></Dialog.Close></header>
        <div className="min-h-0 flex-1 overflow-y-auto p-4 sm:p-6">
          {detail ? <><Button size="md" variant="secondary" className="mb-4" data-testid="schedule-back" onClick={()=>setDetail(null)}>{t('backToDay')}</Button>{detail.kind==='request'?<RequestDetail key={detail.id} id={detail.id} done={()=>setDetail(null)}/>:<VisitDetail key={detail.id} id={detail.id} embedded/>}</> : isQueue ? <>{queue.isError?<QueryError error={queue.error} onRetry={queue.refetch}/>:queue.isPending?<ListSkeleton rows={2}/>:<div className="space-y-3">{drawerItems.length?drawerItems.map(item=><ActivityCard key={item.id} item={item} kind="request" open={setDetail}/>):<p>{t('emptyRequests')}</p>}<div className="flex items-center justify-between gap-2"><Button variant="secondary" size="sm" disabled={queuePage<=1} onClick={()=>setQueuePage(p=>Math.max(1,Math.min(p-1,queue.data?.pagination?.pages??1)))}>{t('previousPage')}</Button><span>{queuePage} / {Math.max(1,queue.data?.pagination?.pages ?? 1)}</span><Button variant="secondary" size="sm" disabled={queuePage>=(queue.data?.pagination?.pages??1)} onClick={()=>setQueuePage(p=>p+1)}>{t('nextPage')}</Button></div></div>}</> : range.isError?<QueryError error={range.error} onRetry={range.refetch}/>:<TabsRoot dir={locale==='ar'?'rtl':'ltr'} value={tab} onValueChange={setTab}><TabsList label={t('calendar')}><TabsTrigger value="requests" count={selectedDay.requests.length}>{t('requests')}</TabsTrigger><TabsTrigger value="bookings" count={selectedDay.bookings.length}>{t('bookings')}</TabsTrigger></TabsList><TabsContent value="requests"><div className="space-y-3">{selectedDay.requests.length?selectedDay.requests.map(item=><ActivityCard key={item.id} item={item} kind="request" open={setDetail}/>):<p>{t('emptyRequests')}</p>}</div></TabsContent><TabsContent value="bookings"><div className="space-y-3">{selectedDay.bookings.length?selectedDay.bookings.map(item=><ActivityCard key={item._id??item.id} item={item} kind="booking" open={setDetail}/>):<p>{t('emptyBookings')}</p>}</div></TabsContent></TabsRoot>}
        </div>
      </Dialog.Content></Dialog.Portal>
    </Dialog.Root>
  </div>;
}
