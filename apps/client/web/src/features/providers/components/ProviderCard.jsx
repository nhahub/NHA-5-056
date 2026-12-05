'use client';
import { ArrowLeft, ArrowRight, BriefcaseMedical, ShieldCheck, Star, MapPin } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import { ProviderAvatar } from '@/features/provider/components/common/ProviderAvatar';
import { pickLocalized, coverageText } from '@/features/provider/lib/catalog';
import { publicProfilePath } from '@/features/provider/lib/slug';
import { buttonVariants } from '@/components/ui/Button';
import { FollowControl } from './FollowControl';
export function ProviderCard({provider,locale}) {
  const t=useTranslations('patient.discovery');
  const Arrow=locale==='ar'?ArrowLeft:ArrowRight;
  if(provider.hidden) return <article className="flex min-w-0 flex-col gap-4 rounded-2xl border border-line bg-surface p-5"><h3 className="font-semibold text-content">{t('hiddenProvider')}</h3><FollowControl provider={provider}/></article>;
  return <article className="relative flex h-full min-w-0 flex-col overflow-hidden rounded-2xl border border-line bg-surface shadow-sm transition-shadow hover:shadow-md">
    <div aria-hidden="true" className="h-24 bg-primary-soft bg-[linear-gradient(135deg,var(--color-primary-soft),var(--color-surface-secondary))]" />
    <div className="flex flex-1 flex-col gap-3 px-5 pb-5">
      <div className="-mt-8 flex items-end justify-between gap-2"><ProviderAvatar name={provider.fullName} photoUrl={provider.photoUrl} size={68} className="ring-4 ring-surface"/><FollowControl provider={provider}/></div>
      <div className="min-w-0"><h3 className="break-words text-lg font-semibold text-content">{provider.fullName}</h3><p className="text-sm text-content-secondary">{pickLocalized(provider.title?.nameAr,provider.title?.nameEn,locale)}</p>{provider.generallyVerified&&<span className="mt-1 inline-flex items-center gap-1 text-xs text-primary"><ShieldCheck className="size-4"/>{t('verified')}</span>}</div>
      {typeof provider.isAvailable==='boolean'&&<p className="text-xs text-content-secondary">{t(provider.isAvailable?'available':'unavailable')}</p>}
      <div className="flex flex-wrap gap-3 border-y border-line py-3 text-sm text-content-secondary">
        {provider.ratingCount>0&&provider.ratingAvg!=null&&<span className="inline-flex items-center gap-1"><Star className="size-4"/>{t('rating',{value:provider.ratingAvg.toFixed(1),count:provider.ratingCount})}</span>}
        {provider.yearsOfExperience!=null&&<span className="inline-flex items-center gap-1"><BriefcaseMedical className="size-4"/>{t('experience',{count:provider.yearsOfExperience})}</span>}
      </div>
      {provider.coverage?.length>0&&<p className="flex items-start gap-1 text-xs text-content-secondary"><MapPin className="size-4 shrink-0"/>{coverageText(provider.coverage,locale)}</p>}
      {provider.approvedServices?.length>0&&<p className="line-clamp-2 text-sm text-content-secondary">{provider.approvedServices.map(s=>pickLocalized(s.nameAr,s.nameEn,locale)).join(locale==='ar'?'، ':', ')}</p>}
      <Link href={publicProfilePath(provider)} className={`${buttonVariants({variant:'ink',size:'md'})} mt-auto w-full justify-between`}>{t('viewProfile')}<Arrow className="size-4"/></Link>
    </div>
  </article>;
}
