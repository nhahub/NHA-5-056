'use client';

import { useEffect, useRef, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { CalendarDays, Inbox, MapPin, RefreshCw } from 'lucide-react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Button, buttonVariants } from '@/components/ui/Button';
import { Link } from '@/i18n/navigation';
import { Alert } from '@/components/ui/Alert';
import { Input } from '@/components/ui/Input';
import { Textarea } from '@/components/ui/Textarea';
import { tokens } from '@/components/ui/tokens';
import { cn } from '@/lib/utils/cn';
import { Sheet } from '@/features/provider/components/common/Sheet';
import { QueryError } from '@/features/provider/components/common/QueryError';
import { ListSkeleton } from '@/features/provider/components/common/Skeletons';
import { TabsRoot, TabsList, TabsTrigger, TabsContent } from '@/features/provider/components/common/Tabs';
import { useApprovedServices } from '@/features/provider/hooks/useServiceCatalog';
import { PROVIDER_ROUTES } from '@/features/provider/constants/routes';
import { useProviderProfile } from '@/features/provider/hooks/useProviderProfile';
import { cairoLocalFields, addDays } from '@/features/provider/lib/schedule.mjs';
import { providerKeys } from '@/features/provider/api/query-keys';
import { providerErrorMessage } from '@/features/provider/lib/error-message';
import { GOVERNORATES, governorateLabel } from '@/features/provider/constants/egypt-areas';
import { ServiceImage } from '@/features/service-catalog/components/ServiceImage';
import { bookingApi } from '../api/booking-api';
import { deliveryKeys, OFFER_STATES, prepareOffer } from '../marketplace.mjs';
import { Appointment, BookingStatus, cardClass, Pager, ServiceLabel, useBookingText } from './BookingParts';
import { DirectRequestsBoard } from './DirectRequestsBoard';
import { useDirectRequests, useWithdrawOffer } from '../hooks/useDirectRequests';

const POLL = 20000;
const selectClass = cn('w-full min-h-10 rounded-lg border px-3 py-2 text-sm', tokens.surface, tokens.borderInput, tokens.focusRing);
const marketplaceKeys = {
  feed: filters => ['booking','feed',filters],
  applications: filters => ['booking','applications',filters],
  application: id => ['booking','application',id],
};
function money(value, locale, currency = 'EGP') {
  if (value == null || !Number.isFinite(Number(value))) return '—';
  try { return new Intl.NumberFormat(locale,{style:'currency',currency}).format(Number(value)); }
  catch { return `${value} ${currency}`; }
}
function ErrorText({error}) {
  const t=useTranslations('provider');
  return t.has(`schedule.offerErrors.${error?.code}`) ? t(`schedule.offerErrors.${error.code}`) : providerErrorMessage(error,t);
}
function DeliveryLabel({value}) {
  const t=useTranslations('provider.schedule');
  const key=deliveryKeys[value];
  return key ? <span>{t(`delivery.${key==='home'?'home_visit':key}`)}</span> : null;
}
function Field({label,children}) { return <label className="block min-w-0 space-y-1.5 text-sm font-medium"><span>{label}</span>{children}</label>; }
function Data({label,children}) { return <div className="min-w-0"><dt className={cn('text-xs',tokens.textMuted)}>{label}</dt><dd className="mt-1 break-words text-sm">{children}</dd></div>; }
function Preferred({request}) { const m=useTranslations('provider.marketplace'); if(!request?.preferredTime?.from)return m('noDate');return <><Appointment at={request?.preferredTime?.from}/>{request?.preferredTime?.to&&<> – <Appointment at={request.preferredTime.to}/></>}</>; }
function Location({item}) { const locale=useLocale();return [item?.governorate && governorateLabel(item.governorate,locale),item?.city].filter(Boolean).join(' · ') || '—'; }

/** One offer form shared by Marketplace and Schedule. Review freezes the exact validated payload. */
export function OfferForm({ request, close, service }) {
  const t=useBookingText(), m=useTranslations('provider.marketplace'), tp=useTranslations('provider'), locale=useLocale(), qc=useQueryClient();
  const preferred=cairoLocalFields(request.preferredTime?.from);
  const [fields,setFields]=useState(()=>({price:request.minPriceSnapshot>0?String(request.minPriceSnapshot):'',duration:service?.estimatedDuration>=15?String(service.estimatedDuration):'',message:'',date:preferred.date,time:preferred.time,mode:preferred.date?'preferred':'alternative'}));
  const [review,setReview]=useState(null), [error,setError]=useState(null), [unavailable,setUnavailable]=useState(false);
  const lock=useRef(false);
  const mutation=useMutation({retry:false,mutationFn:body=>bookingApi.apply(request.id,body),onSuccess:result=>{
    toast.success(m('submitted',{id:String(result.offer._id)}));
    qc.invalidateQueries({queryKey:['booking']});qc.invalidateQueries({queryKey:providerKeys.schedule()});qc.invalidateQueries({queryKey:providerKeys.requests()});
    close(result);
  },onError:e=>{
    if (['REQUEST_NOT_OPEN','REQUEST_EXPIRED','APPLICATION_ALREADY_EXISTS','NOT_ELIGIBLE'].includes(e.code)) {if(e.code!=='NOT_ELIGIBLE')setUnavailable(true);qc.invalidateQueries({queryKey:['booking','feed']});qc.invalidateQueries({queryKey:['booking','applications']});qc.invalidateQueries({queryKey:providerKeys.scheduleRangePrefix()});}
  },onSettled:()=>{lock.current=false;}});
  const change=(key,value)=>{setFields(f=>({...f,[key]:value}));setError(null);mutation.reset();};
  function validate(){const result=prepareOffer(fields,request);if(result.error){setError(result.error);return null;}setError(null);return result.body;}
  function reviewOffer(event){event.preventDefault();const body=validate();if(body)setReview(body);}
  function send(){if(lock.current||mutation.isPending||unavailable)return;const body=validate();if(!body){setReview(null);return;}lock.current=true;mutation.mutate(body);}
  const errorNode=error?<Alert tone="error">{tp(`schedule.offerErrors.${error}`)}</Alert>:mutation.isError?<Alert tone="error"><ErrorText error={mutation.error}/></Alert>:null;
  if(review) return <section className="space-y-4" data-testid="offer-review">
    <div className={cn('rounded-xl p-4',tokens.fillBrandSoft)}><h3 className="font-semibold">{m('review')}</h3><p className="mt-1 text-sm">{m('reviewHelp')}</p></div>
    <dl className="grid gap-4 sm:grid-cols-2"><Data label={m('requestReference')}><bdi>{request.id}</bdi></Data><Data label={m('service')}><ServiceLabel service={service}/></Data><Data label={m('price')}>{money(review.price,locale,request.currency)}</Data><Data label={m('originalAppointment')}><Preferred request={request}/></Data><Data label={m('proposedAppointment')}><Appointment at={review.availableAt}/></Data><Data label={t('durationMinutes')}>{review.durationMinutes}</Data><Data label={m('message')}>{review.message||'—'}</Data></dl>
    {errorNode}{unavailable&&<Alert tone="info">{m('unavailable')}</Alert>}<div className="flex flex-wrap gap-2"><Button size="md" variant="secondary" disabled={mutation.isPending} onClick={()=>{setReview(null);mutation.reset();}}>{m('editOffer')}</Button><Button size="md" loading={mutation.isPending} disabled={unavailable} onClick={send}>{t('sendOffer')}</Button></div>
  </section>;
  return <form noValidate onSubmit={reviewOffer} className="space-y-4" data-testid="offer-form">
    <div className={cn('rounded-xl border p-3 text-sm',tokens.border,tokens.surfaceAlt)}><p className="font-medium">{m('originalAppointment')}</p><Preferred request={request}/><p className={cn('mt-2 text-xs',tokens.textSecondary)}>{m('windowHelp')}</p></div>
    <Field label={`${m('price')} (${request.currency||'EGP'})`}><Input type="number" min={Math.max(0.01,request.minPriceSnapshot||0)} step="0.01" required value={fields.price} onChange={e=>change('price',e.target.value)} /></Field>
    <fieldset className="space-y-2"><legend className="mb-1 text-sm font-semibold">{m('proposedAppointment')}</legend>
      {[['preferred',m('usePreferred')],['alternative',m('alternative')]].map(([mode,label])=><label key={mode} className={cn('flex items-center gap-2 rounded-xl border p-3 text-sm',tokens.border,tokens.choiceChecked)}><input type="radio" name="appointment-mode" className={tokens.controlAccent} checked={fields.mode===mode} disabled={mode==='preferred'&&!preferred.date} onChange={()=>change('mode',mode)}/>{label}</label>)}
      {fields.mode==='alternative'&&<div className="grid gap-3 sm:grid-cols-2"><Field label={t('date')}><Input type="date" required value={fields.date} onChange={e=>change('date',e.target.value)}/></Field><Field label={t('timeCairo')}><Input type="time" required value={fields.time} onChange={e=>change('time',e.target.value)}/></Field></div>}
    </fieldset>
    <Field label={t('durationMinutes')}><Input type="number" min={15} step={1} required value={fields.duration} onChange={e=>change('duration',e.target.value)}/></Field>
    <Field label={t('messageOptional')}><Textarea maxLength={2000} value={fields.message} onChange={e=>change('message',e.target.value)}/><span className={cn('block text-end text-xs',tokens.textMuted)}>{fields.message.length} / 2000</span></Field>
    {errorNode}{unavailable&&<Alert tone="info">{m('unavailable')}</Alert>}<Button type="submit" size="md" disabled={unavailable}>{m('review')}</Button>
  </form>;
}

// Shared public withdrawal action. Only an explicit confirmation invokes the existing owner-scoped API.
export function PublicWithdrawOffer({ offerId, allowed }) {
  const m=useTranslations('provider.marketplace'), [confirm,setConfirm]=useState(false), lock=useRef(false);
  const withdraw=useWithdrawOffer();
  if(!allowed || !offerId)return null;
  async function pull(){
    if(lock.current)return;
    lock.current=true;
    try{await withdraw.mutateAsync({offerId});setConfirm(false);toast.success(m('withdrawn'));}
    catch{setConfirm(false);toast.error(m('withdrawFailed'));}
    finally{lock.current=false;}
  }
  return <div className="space-y-2" data-testid="public-withdraw-offer">
    {confirm?<><p role="status" className={cn('text-sm',tokens.textSecondary)}>{m('withdrawConfirm')}</p><div className="flex flex-wrap gap-2"><Button size="md" variant="secondary" disabled={withdraw.isPending} onClick={()=>setConfirm(false)}>{m('cancelWithdrawal')}</Button><Button size="md" variant="secondary" loading={withdraw.isPending} onClick={pull}>{m('withdrawOffer')}</Button></div></>:<Button size="md" variant="secondary" onClick={()=>setConfirm(true)}>{m('withdrawOffer')}</Button>}
  </div>;
}

function RequestInfo({request,service}) {
  const m=useTranslations('provider.marketplace'), t=useBookingText(), locale=useLocale();
  return <section className="space-y-4">
    <ServiceImage url={service?.imageUrl} className="aspect-[16/6] rounded-xl"/>
    <div className="flex flex-wrap items-start justify-between gap-2"><h3 className="text-lg font-semibold"><ServiceLabel service={service}/></h3><BookingStatus status={request.status}/></div>
    <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2"><Data label={m('requestReference')}><bdi>{request.id}</bdi></Data><Data label={m('originalAppointment')}><Preferred request={request}/></Data><Data label={m('received')}><Appointment at={request.createdAt}/></Data><Data label={m('location')}><Location item={request}/></Data><Data label={m('delivery')}><DeliveryLabel value={service?.deliveryType}/></Data><Data label={t('budget')}>{money(request.budget,locale,request.currency)}</Data>{request.minPriceSnapshot!=null&&<Data label={m('minimumPrice')}>{money(request.minPriceSnapshot,locale,request.currency)}</Data>}{service?.estimatedDuration!=null&&<Data label={m('estimatedDuration')}>{service.estimatedDuration} {t('min')}</Data>}</dl>
    {request.description&&<div><h4 className="text-sm font-semibold">{m('requirements')}</h4><p className="mt-1 whitespace-pre-wrap break-words text-sm">{request.description}</p></div>}
    {request.notes&&<div><h4 className="text-sm font-semibold">{m('notes')}</h4><p className="mt-1 whitespace-pre-wrap break-words text-sm">{request.notes}</p></div>}
    <p className={cn('text-xs',tokens.textMuted)}>{m('privacy')}</p>
  </section>;
}
function ApplicationInfo({application,currency}) {
  const m=useTranslations('provider.marketplace'), t=useBookingText(), locale=useLocale();
  return <section className="space-y-4"><div className={cn('rounded-xl border p-4',tokens.border,tokens.surfaceAlt)}><div className="flex flex-wrap justify-between gap-2"><h3 className="font-semibold">{m('submittedOffer')}</h3><BookingStatus status={application.status}/></div><p className={cn('mt-2 text-xs break-all',tokens.textMuted)}><bdi>{application.id}</bdi></p><dl className="mt-3 grid gap-3 sm:grid-cols-2"><Data label={m('price')}>{money(application.price,locale,application.request?.currency||currency)}</Data><Data label={m('proposedAppointment')}><Appointment at={application.availableAt}/></Data><Data label={t('durationMinutes')}>{application.durationMinutes}</Data><Data label={m('received')}><Appointment at={application.createdAt}/></Data>{application.updatedAt&&<Data label={m('updated')}><Appointment at={application.updatedAt}/></Data>}<Data label={m('message')}>{application.message||'—'}</Data></dl></div>{application.request&&<RequestInfo request={application.request} service={application.service}/>}<p className={cn('text-sm',tokens.textSecondary)}>{m('noModification')}</p></section>;
}
function Details({choice,done,openRequest}) {
  const m=useTranslations('provider.marketplace');
  const isApplication=choice.kind==='application';
  const q=useQuery({queryKey:isApplication?marketplaceKeys.application(choice.id):providerKeys.scheduleRequest(choice.id),queryFn:({signal})=>isApplication?bookingApi.applicationDetail(choice.id,signal):bookingApi.requestDetail(choice.id,signal),staleTime:0,refetchInterval:isApplication?POLL:false});
  if(q.isPending)return <ListSkeleton rows={3}/>;
  if(q.isError)return <QueryError error={q.error} onRetry={q.refetch}/>;
  if(isApplication)return <div className="space-y-4"><ApplicationInfo application={q.data}/><PublicWithdrawOffer offerId={q.data.id} allowed={q.data.canWithdraw}/>{q.data.canResubmit&&q.data.request?.id&&<Button size="md" onClick={()=>openRequest(String(q.data.request.id))}>{m('resubmitOffer')}</Button>}</div>;
  const {request,service,alreadyApplied,existingOffer,canWithdraw}=q.data;
  return <div className="space-y-5"><RequestInfo request={request} service={service}/>{alreadyApplied?(existingOffer&&<><ApplicationInfo application={{...existingOffer,request:null,service}} currency={request.currency}/><PublicWithdrawOffer offerId={existingOffer.id} allowed={canWithdraw}/></>):request.status==='open'&&<section className={cn('border-t pt-4',tokens.border)}><h3 className="mb-3 font-semibold">{m('createOffer')}</h3><OfferForm request={request} service={service} close={done}/></section>}</div>;
}
function ActivityCard({item,kind,open}) {
  const m=useTranslations('provider.marketplace'),t=useBookingText(),locale=useLocale();
  const app=kind==='applications', request=app?item.request:item;
  return <article className={cn(cardClass,'flex min-w-0 flex-col gap-3 border-s-4 transition-shadow motion-safe:duration-200 hover:shadow-md',app?'border-s-primary':'border-s-status-info')}>
    <div className="flex gap-3"><ServiceImage url={item.service?.imageUrl} className="size-12 shrink-0 rounded-xl"/><div className="min-w-0 flex-1"><h3 className="font-semibold break-words"><ServiceLabel service={item.service}/></h3><div className="mt-1 flex flex-wrap gap-2 text-xs"><BookingStatus status={item.status}/>{app&&request?.status&&<BookingStatus status={request.status}/>} {!app&&item.alreadyApplied&&<BookingStatus status={item.application?.status}/>}<DeliveryLabel value={item.service?.deliveryType}/></div></div></div>
    <div className={cn('grid gap-2 text-sm',tokens.textSecondary)}><p className="flex gap-2"><CalendarDays className="size-4 shrink-0" aria-hidden="true"/>{app?<Appointment at={item.availableAt}/>:<Preferred request={request}/>}</p><p className="flex gap-2"><MapPin className="size-4 shrink-0" aria-hidden="true"/><Location item={request}/></p></div>
    <div className="mt-auto flex flex-wrap items-center justify-between gap-2"><span className="text-sm font-semibold">{app?money(item.price,locale,request?.currency):<>{t('budget')}: {money(item.budget,locale,item.currency)}</>}</span><Button variant="secondary" size="md" onClick={()=>open({kind:app?'application':'request',id:String(item.id)})}>{m('details')}</Button>{!app&&item.alreadyApplied?(item.application?.id?<Button size="md" onClick={()=>open({kind:'application',id:String(item.application.id)})}>{m('viewApplication')}</Button>:null):!app&&item.status==='open'&&<Button size="md" onClick={()=>open({kind:'request',id:String(item.id)})}>{t('applyWithOffer')}</Button>}</div>
  </article>;
}
export function ProviderMarketplace({ initialOffer = null, initialDirect = null, initialTab = null }) {
  const t=useBookingText(), m=useTranslations('provider.marketplace'), tw=useTranslations('provider.serviceWorkspace'), locale=useLocale();
  const [tab,setTab]=useState(initialOffer?'applications':initialDirect?'direct':initialTab||'direct'),[page,setPage]=useState(1),[choice,setChoice]=useState(initialOffer?{kind:'application',id:initialOffer}:null),[search,setSearch]=useState(''),[term,setTerm]=useState(''),[area,setArea]=useState(''),[date,setDate]=useState(''),[status,setStatus]=useState(''),[applied,setApplied]=useState('new'),[sort,setSort]=useState('newest'),[catalogId,setCatalogId]=useState('');
  useEffect(()=>{const timer=setTimeout(()=>{setTerm(search.trim());setPage(1);},350);return()=>clearTimeout(timer);},[search]);
  const profile=useProviderProfile(), approved=Boolean(profile.data?.profile?.isApproved);
  const validDate=/^\d{4}-\d{2}-\d{2}$/.test(date)&&date>='2000-01-01'&&date<='2099-12-31'&&Number.isFinite(Date.parse(`${date}T00:00:00Z`));
  const dateParams=validDate?{dateFrom:date,dateTo:addDays(date,1)}:{};
  const feedFilters={page,limit:20,...dateParams,...(term?{search:term}:{}),...(area?{governorate:area}:{}),...(catalogId?{catalogId}:{}),applicationState:applied,sort};
  const applicationFilters={page,limit:20,marketplaceOnly:true,...dateParams,...(status?{status}:{})};
  const services=useApprovedServices(approved&&tab==='feed');
  const feed=useQuery({queryKey:marketplaceKeys.feed(feedFilters),queryFn:({signal})=>bookingApi.feed(feedFilters,signal),enabled:approved&&tab==='feed'&&services.isSuccess&&services.data.length>0,refetchInterval:POLL});
  const applications=useQuery({queryKey:marketplaceKeys.applications(applicationFilters),queryFn:({signal})=>bookingApi.applications(applicationFilters,signal),enabled:tab==='applications',refetchInterval:POLL});
  const q=tab==='feed'?feed:applications, items=tab==='feed'?q.data?.requests:q.data?.applications;
  // the tab badge: direct requests still waiting for this provider's answer (same cache as the nav badge)
  const directCount=useDirectRequests({scope:'open',page:1,limit:20},approved).data?.counts;
  function select(setter){return e=>{setter(e.target.value);setPage(1);};}
  function switchTab(value){setTab(value);setPage(1);setDate('');}
  // a filter change can leave the page past the end: step back to the last page while rendering (no effect needed)
  const lastPage=q.data?.pagination?Math.max(1,q.data.pagination.pages):null;
  if(lastPage!==null&&page>lastPage)setPage(lastPage);
  const opener=useRef(null);
  const open=(value)=>{opener.current=document.activeElement;setChoice(value);};
  return <section className="space-y-5" data-testid="provider-marketplace">
    <header className="flex flex-wrap items-start justify-between gap-3"><div><p className={cn('mb-1 text-xs font-semibold',tokens.textBrand)}>{m('eyebrow')}</p><h1 tabIndex={-1} className="text-2xl font-semibold sm:text-3xl">{m('title')}</h1><p className={cn('mt-1 text-sm',tokens.textSecondary)}>{m('subtitle')}</p></div><Link href="/provider/schedule" className={buttonVariants({variant:'secondary',size:'md'})}><CalendarDays className="size-4"/>{m('schedule')}</Link></header>
    <TabsRoot dir={locale==='ar'?'rtl':'ltr'} value={tab} onValueChange={switchTab}><TabsList label={m('title')}><TabsTrigger value="direct" count={directCount?.awaiting ?? directCount?.open}>{m('directTab')}</TabsTrigger><TabsTrigger value="feed">{t('availableRequests')}</TabsTrigger><TabsTrigger value="applications">{m('myApplications')}</TabsTrigger></TabsList><TabsContent value={tab} className="space-y-5">
    {tab==='direct'?(profile.isPending?<ListSkeleton rows={2}/>:profile.isError?<QueryError error={profile.error} onRetry={profile.refetch}/>:<DirectRequestsBoard initialId={initialDirect} enabled={approved} onBrowse={()=>switchTab('feed')}/>):<>
    <div className={cn(cardClass,'grid gap-3 sm:grid-cols-2 lg:grid-cols-4')}>
      {tab==='feed'?<><Field label={m('search')}><Input type="search" maxLength={100} value={search} onChange={e=>setSearch(e.target.value)} placeholder={m('searchHint')}/></Field><Field label={m('service')}><select className={selectClass} value={catalogId} onChange={select(setCatalogId)} disabled={services.isPending||services.isError}><option value="">{m('allServices')}</option>{services.data?.map(service=><option key={service.id} value={service.id}>{locale==='ar'?(service.nameAr||service.nameEn):(service.nameEn||service.nameAr)}</option>)}</select>{services.isError&&<span className={tokens.textError}>{m('servicesError')}</span>}</Field><Field label={m('location')}><select className={selectClass} value={area} onChange={select(setArea)}><option value="">{m('allAreas')}</option>{GOVERNORATES.map(g=><option key={g.value} value={g.value}>{locale==='ar'?g.ar:g.value}</option>)}</select></Field><Field label={m('applicationState')}><select className={selectClass} value={applied} onChange={select(setApplied)}><option value="new">{m('notApplied')}</option><option value="all">{m('all')}</option><option value="applied">{m('alreadyApplied')}</option></select></Field><Field label={m('sort')}><select className={selectClass} value={sort} onChange={select(setSort)}><option value="newest">{m('newest')}</option><option value="appointment">{m('appointmentOrder')}</option></select></Field></>:<Field label={m('applicationState')}><select className={selectClass} value={status} onChange={select(setStatus)}><option value="">{m('all')}</option>{OFFER_STATES.map(s=><option key={s} value={s}>{t(`status.${s}`)}</option>)}</select></Field>}
      <Field label={tab==='feed'?m('originalAppointment'):m('proposedAppointment')}><Input type="date" min="2000-01-01" max="2099-12-31" value={date} onChange={select(setDate)}/></Field><div className="flex items-end gap-2"><Button variant="secondary" size="md" onClick={()=>{setSearch('');setTerm('');setArea('');setCatalogId('');setDate('');setStatus('');setApplied('new');setSort('newest');setPage(1);}}>{m('clear')}</Button><Button variant="ghost" size="icon" aria-label={m('refresh')} loading={q.isFetching} disabled={tab==='feed'&&(!approved||!services.isSuccess||!services.data.length)} onClick={()=>q.refetch()}><RefreshCw className="size-4"/></Button></div>
    </div>
    {tab==='feed'&&profile.isPending?<ListSkeleton rows={2}/>:tab==='feed'&&profile.isError?<QueryError error={profile.error} onRetry={profile.refetch}/>:tab==='feed'&&!approved?<Alert tone="info">{t('providerApprovalIsRequiredToApply')} <Link href={PROVIDER_ROUTES.setup} className="underline">{tw('registration')}</Link></Alert>:tab==='feed'&&services.isError?<QueryError error={services.error} onRetry={services.refetch}/>:tab==='feed'&&services.isSuccess&&!services.data.length?<Alert tone="info">{tw('approvedNeeded')} <Link href={PROVIDER_ROUTES.services} className="underline">{tw('title')}</Link></Alert>:q.isPending?<ListSkeleton rows={3}/>:q.isError?<QueryError error={q.error} onRetry={q.refetch}/>:<><div aria-live="polite" className={cn('text-sm',tokens.textSecondary)}>{m('resultCount',{count:q.data?.pagination?.total??0})}</div>{items?.length?<div className="grid gap-4 md:grid-cols-2 2xl:grid-cols-3">{items.map(item=><ActivityCard key={item.id} item={item} kind={tab} open={open}/>)}</div>:<div className={cn(cardClass,'py-12 text-center')}><Inbox className="mx-auto mb-3 size-8"/><p className="font-semibold">{m(tab==='feed'?'emptyFeed':'emptyApplications')}</p><p className={cn('mt-1 text-sm',tokens.textSecondary)}>{m('emptyHelp')}</p></div>}<Pager page={page} setPage={setPage} pagination={q.data?.pagination}/></>}
    </>}
    </TabsContent></TabsRoot>
    <Sheet placement="side" dir={locale==='ar'?'rtl':'ltr'} open={Boolean(choice)} onOpenChange={value=>{if(!value)setChoice(null);}} onCloseAutoFocus={event=>{event.preventDefault();const el=opener.current;if(el?.isConnected)el.focus();else document.querySelector('[data-testid=provider-marketplace] h1')?.focus();}}  title={m(choice?.kind==='application'?'applicationDetails':'requestDetails')} description={t('thePatientMaySelectOneProviderThisDoesNotConfirmABooking')} closeLabel={t('close')}>{choice&&<Details key={`${choice.kind}:${choice.id}`} choice={choice} openRequest={id=>setChoice({kind:'request',id})} done={result=>{switchTab('applications');setStatus('');setChoice({kind:'application',id:String(result.offer._id)});}}/>}</Sheet>
  </section>;
}
