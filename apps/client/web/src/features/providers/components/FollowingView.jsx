'use client';
import { useState } from 'react';
import { useLocale,useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import { Button,buttonVariants } from '@/components/ui/Button';
import { useFollowing } from '../hooks/useFollowing';
import { ProviderCard } from './ProviderCard';
import { FollowScope } from './FollowControl';
export function FollowingView(){
 const t=useTranslations('patient.discovery'),locale=useLocale();
 const [page,setPage]=useState(1), q=useFollowing(page);
 const providers=q.data?.data.providers||[],total=q.data?.total??0;
 return <section className="mx-auto max-w-6xl space-y-5"><header><h1 className="text-3xl font-semibold text-content">{t('followingTitle')}</h1>{q.isSuccess&&<p className="text-content-secondary">{t('followingCount',{count:total})}</p>}</header>
 {q.isPending?<div role="status" className="h-48 animate-pulse rounded-2xl bg-surface-secondary" aria-label={t('loading')}/>:q.isError?<div role="alert" className="rounded-xl border border-line p-5">{t('followError')} <Button onClick={()=>q.refetch()}>{t('retry')}</Button></div>:providers.length===0?<div className="rounded-2xl border border-line bg-surface p-8 text-center"><p>{t(total>0?'emptyPage':'followingEmpty')}</p><Link href="/services" className={`${buttonVariants({variant:'ink'})} mt-4`}>{t('browseServices')}</Link></div>:<FollowScope providers={providers}><div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{providers.map(provider=><ProviderCard key={provider.id} provider={provider} locale={locale}/>)}</div></FollowScope>}
 {(page>1||total>page*12)&&<div className="flex justify-center gap-3"><Button variant="secondary" disabled={page===1} onClick={()=>setPage(p=>p-1)}>{t('previous')}</Button><Button variant="secondary" disabled={page*12>=total} onClick={()=>setPage(p=>p+1)}>{t('next')}</Button></div>}</section>;
}
