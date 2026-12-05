'use client';
import { useState, useEffect } from 'react';
import { useTranslations, useLocale } from 'next-intl';
import { Stethoscope } from 'lucide-react';
import { Link } from '@/i18n/navigation';
import { tokens } from '@/components/ui/tokens';
import { cn } from '@/lib/utils/cn';
import { PROVIDER_ROUTES } from '../../constants/routes';
import { useProviderProfile } from '../../hooks/useProviderProfile';
import { useAvailableServices, useApprovedServices, useCatalogCategories } from '../../hooks/useServiceCatalog';
import { categoryName } from '../../lib/catalog';
import { PageHeader } from '../common/PageHeader';
import { QueryError } from '../common/QueryError';
import { ListSkeleton } from '../common/Skeletons';
import { EmptyState } from '../common/EmptyState';
import { ServiceCard } from './ServiceCard';

export function ServicesView() {
  const t = useTranslations('provider.serviceWorkspace'); const locale = useLocale();
  const profile = useProviderProfile(); const hasProfile = Boolean(profile.data?.profile);
  const [tab,setTab] = useState('available'); const [search,setSearch] = useState(''); const [q,setQ] = useState(''); const [categoryId,setCategory] = useState(''); const [page,setPage] = useState(1);
  useEffect(()=>{const id=setTimeout(()=>{setQ(search.trim());setPage(1);},300);return ()=>clearTimeout(id);},[search]);
  const available = useAvailableServices({q,categoryId,page,limit:24},hasProfile && tab==='available');
  const approved = useApprovedServices(hasProfile && tab==='approved'); const categories=useCatalogCategories(hasProfile);
  const query=tab==='available'?available:approved; const items=tab==='available'?available.data?.items:approved.data;
  const total=available.data?.total;
  return <><PageHeader title={t('title')} subtitle={t('subtitle')} actions={<Link href={PROVIDER_ROUTES.applications} className={tokens.quietLink}>{t('applications')}</Link>}/>
  {profile.isPending ? <ListSkeleton rows={3}/> : profile.isError ? <QueryError error={profile.error} onRetry={profile.refetch}/> : !hasProfile ? <EmptyState icon={Stethoscope} title={t('profileRequired')} action={<Link href={PROVIDER_ROUTES.setup}>{t('registration')}</Link>}/> : <>
  {!profile.data.profile.isApproved && <p className={cn('rounded-xl p-3 mb-4',tokens.fillWarningSoft,tokens.textWarning)}>{t('notVerified')} <Link href={PROVIDER_ROUTES.setup} className="underline">{t('registration')}</Link></p>}
  <div className="flex flex-wrap gap-2 mb-4">{['available','approved'].map(value=><button key={value} type="button" aria-pressed={tab===value} onClick={()=>setTab(value)} className={cn('rounded-lg border px-4 py-2 text-sm',tab===value?tokens.fillBrandSoft:tokens.surface,tokens.border)}>{t(value)}</button>)}<Link href={PROVIDER_ROUTES.assessments} className="px-3 py-2 underline text-sm">{t('assessments')}</Link>{tab==='approved' && approved.data?.length>0 && <Link href={PROVIDER_ROUTES.requests} className="px-3 py-2 underline text-sm">{t('marketplace')}</Link>}</div>
  {tab==='available' && <div className="grid gap-3 sm:grid-cols-2 mb-5"><label className="grid gap-1 text-sm">{t('search')}<input value={search} onChange={e=>setSearch(e.target.value)} className="rounded-lg border border-line bg-surface p-3"/></label><label className="grid gap-1 text-sm">{t('category')}<select value={categoryId} onChange={e=>{setCategory(e.target.value);setPage(1);}} className="rounded-lg border border-line bg-surface p-3"><option value="">{t('allCategories')}</option>{categories.data?.map(c=><option key={c.id} value={c.id}>{categoryName(c,locale)}</option>)}</select></label>{categories.isError && <QueryError error={categories.error} onRetry={categories.refetch}/>}</div>}
  {query.isPending ? <ListSkeleton rows={3}/> : query.isError ? <QueryError error={query.error} onRetry={query.refetch}/> : !items?.length ? <EmptyState icon={Stethoscope} title={t('empty')} description={t('emptyBody')}/> : <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{items.map(service=><ServiceCard key={service.id} service={service}/>)}</ul>}
  {tab==='available' && typeof total==='number' && total>24 && <div className="mt-5 flex gap-4 items-center"><button disabled={page===1} onClick={()=>setPage(p=>p-1)}>{t('previous')}</button><span>{t('page',{page})}</span><button disabled={page*24>=total} onClick={()=>setPage(p=>p+1)}>{t('next')}</button></div>}
  </> }</>;
}
