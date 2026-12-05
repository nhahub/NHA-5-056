import { ShieldCheck, Star, BriefcaseMedical, MapPin } from 'lucide-react';
import { getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import { ProviderAvatar } from '../common/ProviderAvatar';
import { FollowControl } from '@/features/providers/components/FollowControl';
import { formatClock,formatDate } from '../../lib/format';
import { pickLocalized,coverageText } from '../../lib/catalog';
import { PublicHeader } from './PublicHeader';
import { PublicServices } from './PublicServices';
import { RatingsSection } from './RatingsSection';
export async function PublicProfile({provider,services,locale}){
 const t=await getTranslations({locale,namespace:'patient.discovery'});
 return <><PublicHeader/><main id="main" className="mx-auto w-full max-w-6xl space-y-6 px-4 py-8 sm:px-6">
 <Link href="/providers" className="text-sm font-medium text-primary">{t('directoryTitle')}</Link>
 <section className="overflow-hidden rounded-3xl border border-line bg-surface"><div className="h-36 bg-primary-soft sm:h-48" aria-hidden="true"/><div className="px-5 pb-6 sm:px-8">
 <div className="-mt-12 flex flex-wrap items-end justify-between gap-4"><ProviderAvatar name={provider.fullName} photoUrl={provider.photoUrl} size={104} priority className="ring-4 ring-surface"/><FollowControl provider={provider}/></div>
 <h1 className="mt-4 text-3xl font-semibold text-content">{provider.fullName}</h1><p className="mt-1 text-lg text-content-secondary">{pickLocalized(provider.title?.nameAr,provider.title?.nameEn,locale)}</p>
 <div className="mt-4 flex flex-wrap gap-4 text-sm text-content-secondary">{provider.generallyVerified&&<span className="inline-flex items-center gap-1 text-primary"><ShieldCheck className="size-4"/>{t('verified')}</span>}{provider.ratingCount>0&&provider.ratingAvg!=null&&<span className="inline-flex items-center gap-1"><Star className="size-4"/>{t('rating',{count:provider.ratingCount,value:provider.ratingAvg.toFixed(1)})}</span>}<span className="inline-flex items-center gap-1"><BriefcaseMedical className="size-4"/>{t('experience',{count:provider.yearsOfExperience})}</span>{provider.coverage?.length>0&&<span className="inline-flex items-center gap-1"><MapPin className="size-4"/>{coverageText(provider.coverage,locale)}</span>}</div>
 {services?.length>0&&<a href="#approved-services" className="mt-4 inline-flex rounded-lg bg-content px-4 py-2 text-sm font-semibold text-background">{t('approvedServices')}</a>}
 {typeof provider.isAvailable==='boolean'&&<p className="mt-3 text-sm text-content-secondary">{t(provider.isAvailable?'available':'unavailable')}</p>}
 {provider.createdAt&&<p className="mt-2 text-sm text-content-secondary">{t('memberSince',{date:formatDate(provider.createdAt,locale,{year:'numeric',month:'long'})})}</p>}
 </div></section>
 <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)]"><aside className="space-y-4">
 {provider.bio&&<section className="rounded-2xl border border-line bg-surface p-5"><h2 className="text-lg font-semibold">{t('about')}</h2><p className="mt-3 whitespace-pre-line text-sm leading-7 text-content-secondary">{provider.bio}</p></section>}
 {provider.education?.length>0&&<section className="rounded-2xl border border-line bg-surface p-5"><h2 className="text-lg font-semibold">{t('education')}</h2><ul className="mt-3 space-y-3">{provider.education.map((item,i)=><li key={i}><p className="font-medium">{item.degree}</p><p className="text-sm text-content-secondary">{[item.institution,item.year].filter(Boolean).join(' · ')}</p></li>)}</ul></section>}
 {provider.certifications?.length>0&&<section className="rounded-2xl border border-line bg-surface p-5"><h2 className="text-lg font-semibold">{t('certifications')}</h2><ul className="mt-3 space-y-2">{provider.certifications.map((item,i)=><li key={i}>{[item.name,item.issuer].filter(Boolean).join(' · ')}</li>)}</ul></section>}
 {provider.availability?.length>0&&<section className="rounded-2xl border border-line bg-surface p-5"><h2 className="text-lg font-semibold">{t('availability')}</h2><ul className="mt-3 space-y-2 text-sm text-content-secondary">{provider.availability.filter(slot=>['saturday','sunday','monday','tuesday','wednesday','thursday','friday'].includes(slot.day)&&slot.startTime&&slot.endTime).map((slot,i)=><li key={i} className="flex justify-between gap-2"><span>{t(`days.${slot.day}`)}</span><span dir="auto">{formatClock(slot.startTime,locale)} – {formatClock(slot.endTime,locale)}</span></li>)}</ul></section>}
 </aside><div className="min-w-0 space-y-6"><PublicServices services={services} locale={locale}/><RatingsSection providerId={provider.id}/></div></div>
 </main></>;
}
