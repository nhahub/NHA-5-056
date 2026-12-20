'use client';
import { useRef, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { CheckCircle2, Clock3, GitCompareArrows, Star } from 'lucide-react';
import { ProviderAvatar } from '@/features/provider/components/common/ProviderAvatar';
import { Button, buttonVariants } from '@/components/ui/Button';
import { Alert } from '@/components/ui/Alert';
import { tokens } from '@/components/ui/tokens';
import { cn } from '@/lib/utils/cn';
import { Link } from '@/i18n/navigation';
import { Sheet } from '@/features/provider/components/common/Sheet';
import { ListSkeleton } from '@/features/provider/components/common/Skeletons';
import { pickLocalized } from '@/features/provider/lib/catalog';
import { usePatientOffers, usePatientOfferDetail, useSelectPatientOffer } from '@/features/service-requests/hooks/usePatientRequests';
import { canSelectOffer, offerMoney, selectedOffer, selectionErrorKey } from '@/features/service-requests/lib/offer-display.mjs';
import { Appointment, BookingStatus, ServiceLabel, cardClass } from './BookingParts';

function OfferInfo({ offer, currency, detailed = false }) {
  const t = useTranslations('patient.offers'), locale = useLocale();
  const provider = offer.provider;
  const title = pickLocalized(provider?.title?.nameAr, provider?.title?.nameEn, locale);
  return <div className={detailed ? "space-y-4" : "space-y-3"}>
    <div className="flex flex-wrap items-start justify-between gap-2">
      <div className="flex min-w-0 items-center gap-3"><ProviderAvatar name={provider?.fullName} photoUrl={provider?.photoUrl} size={detailed ? 56 : 44}/><div className="min-w-0"><h3 className="break-words font-semibold">{provider?.fullName || t('providerUnavailable')}</h3>{title && <p className={cn('text-sm',tokens.textSecondary)}>{title}</p>}</div></div>
      <BookingStatus status={offer.status}/>
    </div>
    <dl className="grid grid-cols-2 gap-3 text-sm">
      <div className="min-w-0"><dt className={tokens.textMuted}>{t('proposedSchedule')}</dt><dd className="mt-1 font-semibold"><Appointment at={offer.availableAt}/></dd></div>
      <div><dt className={tokens.textMuted}>{t('price')}</dt><dd className="mt-1 font-semibold tabular-nums">{offerMoney(offer.price,currency,locale)}</dd></div>
      {detailed && <><div><dt className={tokens.textMuted}>{t('duration')}</dt><dd className="mt-1">{typeof offer.durationMinutes==='number' ? t('minutes',{count:offer.durationMinutes}) : '—'}</dd></div>
      <div><dt className={tokens.textMuted}>{t('experience')}</dt><dd className="mt-1">{typeof provider?.yearsOfExperience==='number' ? t('years',{count:provider.yearsOfExperience}) : '—'}</dd></div>
      </>}<div><dt className={tokens.textMuted}>{t('rating')}</dt><dd className="mt-1 flex flex-wrap items-center gap-1">{provider?.ratingCount>0 && typeof provider.ratingAvg==='number' ? <><Star aria-hidden="true" className="size-4"/>{new Intl.NumberFormat(locale,{maximumFractionDigits:1}).format(provider.ratingAvg)} · {t('reviews',{count:provider.ratingCount})}</> : t('noRating')}</dd></div>
      {detailed && <div><dt className={tokens.textMuted}>{t('submittedAt')}</dt><dd className="mt-1"><Appointment at={offer.createdAt}/></dd></div>}
    </dl>
    {detailed && provider?.approvedServices?.length>0 && <div><h4 className={cn('text-xs font-semibold',tokens.textMuted)}>{t('approvedService')}</h4><div className="mt-1 flex flex-wrap gap-1">{provider.approvedServices.map(s=><span key={s.id} className={cn('rounded-lg px-2 py-1 text-xs',tokens.surfaceAlt)}><ServiceLabel service={s}/></span>)}</div></div>}
    {detailed && <><div><h4 className={cn('text-xs font-semibold',tokens.textMuted)}>{t('qualifications')}</h4>{provider?.education?.length || provider?.certifications?.length ? <ul className="mt-1 list-inside list-disc space-y-1 break-words text-sm">{provider.education?.map((e,i)=><li key={`education-${i}`}>{[e.degree,e.institution,e.graduationYear].filter(Boolean).join(' · ')}</li>)}{provider.certifications?.map((c,i)=><li key={`certificate-${i}`}>{[c.name,c.issuer].filter(Boolean).join(' · ')}</li>)}</ul>:<p className={cn('mt-1 text-sm',tokens.textSecondary)}>{t('notProvided')}</p>}</div>
    <div className={cn('rounded-xl p-3 text-sm',tokens.surfaceAlt)}><h4 className="mb-1 font-semibold">{t('message')}</h4><p className={cn('whitespace-pre-wrap break-words',!detailed && 'line-clamp-3')}>{offer.message || t('noMessage')}</p></div>
    {provider?.publicProfile && provider.id && <Link href={`/providers/${provider.id}`} className={buttonVariants({size:'sm',variant:'secondary'})}>{t('viewProfile')}</Link>}</>}
  </div>;
}

export function PatientOffers({ request, service }) {
  const t = useTranslations('patient.offers'), locale = useLocale();
  const [drawer,setDrawer] = useState(null);
  const [comparison,setComparison] = useState([]);
  const [compareOnly,setCompareOnly] = useState(false);
  const submitLock = useRef(false), opener = useRef(null), heading = useRef(null);
  const query = usePatientOffers(request.id);
  const detail = usePatientOfferDetail(request.id,drawer?.id);
  const mutation = useSelectPatientOffer(request.id);
  const offers = query.data?.offers || [];
  const serverRequest = query.data?.request;
  const result = mutation.data?.request;
  const assigned = result?.assignedOfferId || serverRequest?.assignedOfferId || request.assignedOfferId;
  const selected = selectedOffer(serverRequest,offers) || (result ? offers.find(o=>String(o.id)===String(result.assignedOfferId)) : null);
  const bookingId = result?.bookingId || serverRequest?.bookingId || request.bookingId;
  const currency = serverRequest?.currency || request.currency;
  const displayed = compareOnly ? offers.filter(o=>comparison.includes(o.id)) : offers;
  const current = detail.data?.offer;
  const currentlyListed = current && offers.find(o => String(o.id) === String(current.id));
  const allow = offer => !assigned && !query.isError && canSelectOffer(serverRequest,offer) && (String(offer?.id) !== String(current?.id) || Boolean(currentlyListed && canSelectOffer(serverRequest, currentlyListed)));
  const openDrawer = (event,offer,mode='detail') => { opener.current=event.currentTarget; mutation.reset(); setDrawer({id:offer.id,mode}); };
  const submit = async () => {
    if (submitLock.current || !allow(current) || detail.isError) return;
    submitLock.current = true;
    try { await mutation.mutateAsync(current.id); setDrawer(null); }
    catch { /* The visible localized error remains in the confirmation drawer. */ }
    finally { submitLock.current = false; }
  };
  return <section className="space-y-4" aria-labelledby="offers-heading" data-testid="patient-offers">
    <div className="flex flex-wrap items-center justify-between gap-3"><div><h2 ref={heading} tabIndex={-1} id="offers-heading" className="text-xl font-semibold">{t('offersReceived')}</h2><p className={cn('mt-1 text-sm',tokens.textSecondary)}>{t('compareDescription')}</p></div><Button size="sm" variant="secondary" loading={query.isFetching} onClick={()=>query.refetch()}>{t('refresh')}</Button></div>
    {assigned && <section className={cn(cardClass,'space-y-3 border-primary')} aria-live="polite"><div className="flex items-center gap-2"><CheckCircle2 aria-hidden="true" className="size-5 text-primary"/><h3 className="font-semibold">{t('selectionConfirmed')}</h3></div><p className="text-sm">{t('selectionNext')}</p>{selected && <><p className="font-semibold">{selected.provider?.fullName || t('providerUnavailable')}</p><p className="text-sm">{t('proposedSchedule')}: <Appointment at={selected.availableAt}/> · {offerMoney(selected.price,currency,locale)}</p></>}{bookingId && <Link href={`/patient/bookings/${bookingId}`} className={buttonVariants({size:'md'})}>{t('viewBooking')}</Link>}</section>}
    {query.isPending ? <ListSkeleton rows={3}/> : query.isError ? <Alert tone="error" action={<Button size="sm" variant="secondary" onClick={()=>query.refetch()}>{t('retry')}</Button>}>{t(selectionErrorKey(query.error))}</Alert> : <>
      <div className={cn(cardClass,'flex flex-wrap items-center gap-x-6 gap-y-2 text-sm')} aria-live="polite"><span>{t('totalOffers',{count:serverRequest.offersCount})}</span><span>{t('availableOffers',{count:assigned?0:serverRequest.availableOffersCount})}</span><span>{!assigned && serverRequest.acceptingOffers ? t('acceptingOffers') : t('notAcceptingOffers')}</span></div>
      {offers.length===0 ? <div className={cn(cardClass,'py-10 text-center')}><Clock3 aria-hidden="true" className="mx-auto mb-2 size-7"/><h3 className="font-semibold">{t('emptyOffers')}</h3><p className={cn('mt-2 text-sm',tokens.textSecondary)}>{t('emptyHelp')}</p></div> : <>
        <div className="flex flex-wrap items-center gap-2"><Button size="sm" variant="secondary" disabled={comparison.length<2 && !compareOnly} onClick={()=>setCompareOnly(v=>!v)}><GitCompareArrows aria-hidden="true" className="size-4"/>{compareOnly?t('showAll'):t('compareSelected',{count:comparison.length})}</Button>{comparison.length>0 && <Button size="sm" variant="ghost" onClick={()=>{setComparison([]);setCompareOnly(false);}}>{t('clearComparison')}</Button>}</div>
        <div className="grid items-stretch gap-3 sm:grid-cols-2 2xl:grid-cols-3">
          {displayed.map(offer=><article key={offer.id} className={cn(cardClass,'flex min-w-0 flex-col gap-3 transition-shadow motion-safe:duration-200 hover:shadow-md',String(assigned)===String(offer.id)&&'border-primary')}>
            <OfferInfo offer={offer} currency={currency}/>
            <label className="mt-auto flex items-center gap-2 text-sm"><input type="checkbox" className="size-4 accent-primary" checked={comparison.includes(offer.id)} onChange={event=>{const checked=event.target.checked;const next=checked?[...comparison,offer.id]:comparison.filter(id=>id!==offer.id);setComparison(next);if(next.length<2)setCompareOnly(false);}}/>{t('includeComparison')}</label>
            <div className="flex flex-wrap gap-2"><Button size="sm" variant="secondary" onClick={e=>openDrawer(e,offer)}>{t('offerDetails')}</Button>{allow(offer) && <Button size="sm" disabled={mutation.isPending} onClick={e=>openDrawer(e,offer,'confirm')}>{t('selectProvider')}</Button>}</div>
            {!assigned && serverRequest.acceptingOffers && offer.status==='sent' && !allow(offer) && <p className={cn('text-xs',tokens.textSecondary)}>{t('offerUnavailable')}</p>}
          </article>)}
        </div>
      </>}
    </>}
    <Sheet open={Boolean(drawer)} dir={locale==='ar'?'rtl':'ltr'} placement="side" onOpenChange={open=>{if(!open&&!mutation.isPending)setDrawer(null);}} onCloseAutoFocus={e=>{e.preventDefault();if(opener.current?.isConnected)opener.current.focus();else heading.current?.focus();}} title={drawer?.mode==='confirm'?t('confirmSelection'):t('offerDetails')} description={drawer?.mode==='confirm'?t('confirmWarning'):t('detailDescription')} closeLabel={t('close')} footer={drawer?.mode==='confirm'?<><Button size="md" variant="secondary" disabled={mutation.isPending} onClick={()=>setDrawer(d=>({...d,mode:'detail'}))}>{t('backToOffer')}</Button><Button size="md" loading={mutation.isPending} disabled={detail.isError||detail.isPending||!allow(current)} onClick={submit}>{t('confirmAction')}</Button></>:current&&allow(current)&&!detail.isError?<Button size="md" onClick={()=>setDrawer(d=>({...d,mode:'confirm'}))}>{t('selectProvider')}</Button>:null}>
      {drawer && (detail.isPending?<ListSkeleton rows={2}/>:detail.isError?<Alert tone="error" action={<Button size="sm" variant="secondary" onClick={()=>detail.refetch()}>{t('retry')}</Button>}>{t(selectionErrorKey(detail.error))}</Alert>:current&&<div className="space-y-4"><div className={cn(cardClass,'space-y-2')}><h3 className="font-semibold"><ServiceLabel service={service}/></h3><p className="text-sm">{t('originalSchedule')}: <Appointment at={request.preferredTime?.from}/>{request.preferredTime?.to&&<> — <Appointment at={request.preferredTime.to}/></>}</p><p className="whitespace-pre-wrap break-words text-sm">{request.description}</p></div><OfferInfo offer={current} currency={currency} detailed/>{!allow(current)&&drawer.mode==='confirm'&&<Alert tone="info">{t('offerUnavailable')}</Alert>}{mutation.isError&&<Alert tone="error">{t(selectionErrorKey(mutation.error))}</Alert>}</div>)}
    </Sheet>
  </section>;
}
