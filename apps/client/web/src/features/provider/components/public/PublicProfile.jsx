import { Contributions } from '@/features/community/Contributions';
import { enabled, getCommunity } from '@/features/community/server';
import '@/features/providers/styles/provider-card.css';
import { ArrowDown, BriefcaseMedical, CalendarDays, MapPin, MessageSquareText, ShieldCheck, Star } from 'lucide-react';
import { getTranslations } from 'next-intl/server';
import { FollowControl } from '@/features/providers/components/FollowControl';
import { BackButton } from '@/features/providers/components/BackButton';
import { paletteOf } from '@/features/providers/lib/card-palette.mjs';
import { cn } from '@/lib/utils/cn';
import { toCardModel } from '../../lib/card-model';
import { formatClock,formatDate } from '../../lib/format';
import { pickLocalized,coverageText } from '../../lib/catalog';
import { ProviderBadge } from '../card/ProviderBadge';
import { badgeLabels } from '../card/badge-labels';
import { PublicServices } from './PublicServices';
import { RatingsSection } from './RatingsSection';

function HeroStat({icon:Icon,iconClass,label,value}){
 return <div className="tg-pc-stat py-1"><span className="inline-flex items-center gap-1 text-xs font-medium text-content-secondary"><Icon aria-hidden="true" className={cn('size-4',iconClass)} strokeWidth={2.2}/>{label}</span><span className="text-xl font-semibold text-content [font-variant-numeric:tabular-nums]">{value}</span></div>;
}

export async function PublicProfile({provider,services,locale}){
 let contributions; if(enabled)try{contributions=await getCommunity("/posts",{providerId:provider.id,limit:6},1800);}catch{}
 const t=await getTranslations({locale,namespace:'patient.discovery'});
 const tCard=await getTranslations({locale,namespace:'provider.card'});
 const title=pickLocalized(provider.title?.nameAr,provider.title?.nameEn,locale);
 const model=toCardModel({provider});
 const baseLabels=badgeLabels(tCard,model,locale);
 const labels={...baseLabels,profession:title||baseLabels.profession};
 const number=new Intl.NumberFormat(locale==='ar'?'ar-EG':'en-US');
 const hasRating=provider.ratingCount>0&&provider.ratingAvg!=null;
 const available=typeof provider.isAvailable==='boolean'?provider.isAvailable:null;
 return <main id="main" className="mx-auto w-full max-w-6xl space-y-6 px-4 py-6 sm:px-6 sm:py-8">
 <BackButton fallback="/providers"/>
 <section className={cn('relative overflow-hidden rounded-[32px] border border-line-subtle bg-surface shadow-[0_24px_60px_-40px_rgb(5_27_29/45%)]','tg-ph',`tg-ph--${paletteOf(provider.id)}`)}>
  <div className="tg-ph-banner" aria-hidden="true"/>
  <div className="grid gap-6 px-5 pb-7 sm:px-8 sm:pb-8 lg:grid-cols-[minmax(0,1fr)_300px] lg:gap-10">
   <div className="tg-ph-badge order-1 flex flex-col items-center gap-3 lg:order-2">
    <ProviderBadge model={model} labels={labels} variant="public" flippable priority/>
   </div>
   <div className="order-2 min-w-0 lg:order-1 lg:pt-8">
    <div className="flex flex-wrap items-center gap-2">
     {provider.generallyVerified?<span className="tg-pc-pill mb-0 border border-line-subtle"><span className="tg-pc-pill-icon"><ShieldCheck aria-hidden="true" className="size-3.5" strokeWidth={2.4}/></span>{t('verified')}</span>:null}
     {available!==null?<span className={cn('inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold',available?'bg-status-success-bg text-status-success':'bg-status-inactive-bg text-content-muted')}><span aria-hidden="true" className={cn('size-2 rounded-full',available?'bg-status-success animate-pulse':'bg-status-inactive')}/>{t(available?'available':'unavailable')}</span>:null}
    </div>
    <h1 className="mt-4 text-3xl font-semibold leading-tight text-content sm:text-4xl"><bdi>{provider.fullName}</bdi></h1>
    {title?<p className="mt-1.5 text-lg text-content-secondary">{title}</p>:null}
    <div className="tg-pc-stats mt-6 max-w-lg">
     <HeroStat icon={Star} iconClass="fill-accent-orange text-accent-orange" label={t('statRating')} value={hasRating?number.format(Number(provider.ratingAvg.toFixed(1))):t('newProvider')}/>
     <HeroStat icon={BriefcaseMedical} iconClass="text-primary" label={t('statYears')} value={number.format(provider.yearsOfExperience??0)}/>
     <HeroStat icon={MessageSquareText} iconClass="text-secondary" label={t('statReviews')} value={number.format(provider.ratingCount??0)}/>
    </div>
    <div className="mt-5 flex flex-wrap gap-x-5 gap-y-2 text-sm text-content-secondary">
     {provider.coverage?.length>0&&<span className="inline-flex items-center gap-1.5"><MapPin aria-hidden="true" className="size-4"/>{coverageText(provider.coverage,locale)}</span>}
     {provider.createdAt&&<span className="inline-flex items-center gap-1.5"><CalendarDays aria-hidden="true" className="size-4"/>{t('memberSince',{date:formatDate(provider.createdAt,locale,{year:'numeric',month:'long'})})}</span>}
    </div>
    <div className="mt-6 flex flex-wrap items-center gap-3">
     {services?.length>0&&<a href="#approved-services" className="tg-pc-cta flex-none px-6">{t('approvedServices')}<ArrowDown aria-hidden="true" className="tg-pc-cta-arrow tg-pc-cta-arrow--down size-4"/></a>}
     <FollowControl provider={provider}/>
    </div>
   </div>
  </div>
 </section>
 <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)]"><aside className="space-y-4">
 {provider.bio&&<section className="rounded-2xl border border-line bg-surface p-5"><h2 className="text-lg font-semibold">{t('about')}</h2><p className="mt-3 whitespace-pre-line text-sm leading-7 text-content-secondary">{provider.bio}</p></section>}
 {provider.education?.length>0&&<section className="rounded-2xl border border-line bg-surface p-5"><h2 className="text-lg font-semibold">{t('education')}</h2><ul className="mt-3 space-y-3">{provider.education.map((item,i)=><li key={i}><p className="font-medium">{item.degree}</p><p className="text-sm text-content-secondary">{[item.institution,item.year].filter(Boolean).join(' · ')}</p></li>)}</ul></section>}
 {provider.certifications?.length>0&&<section className="rounded-2xl border border-line bg-surface p-5"><h2 className="text-lg font-semibold">{t('certifications')}</h2><ul className="mt-3 space-y-2">{provider.certifications.map((item,i)=><li key={i}>{[item.name,item.issuer].filter(Boolean).join(' · ')}</li>)}</ul></section>}
 {provider.availability?.length>0&&<section className="rounded-2xl border border-line bg-surface p-5"><h2 className="text-lg font-semibold">{t('availability')}</h2><ul className="mt-3 space-y-2 text-sm text-content-secondary">{provider.availability.filter(slot=>['saturday','sunday','monday','tuesday','wednesday','thursday','friday'].includes(slot.day)&&slot.startTime&&slot.endTime).map((slot,i)=><li key={i} className="flex justify-between gap-2"><span>{t(`days.${slot.day}`)}</span><span dir="auto">{formatClock(slot.startTime,locale)} – {formatClock(slot.endTime,locale)}</span></li>)}</ul></section>}
 </aside><div className="min-w-0 space-y-6"><PublicServices services={services} provider={provider} locale={locale}/><RatingsSection providerId={provider.id}/></div></div>
 <Contributions providerId={provider.id} initial={contributions}/>
 </main>;
}
