'use client';
import { useEffect, useState } from 'react';
import { useTranslations } from 'next-intl';
import { ShieldCheck } from 'lucide-react';
import { apiRequest } from '@/lib/api/client';
import { SecureSelfieField } from '@/features/patient-profile/components/SecureSelfieField';
import { AdvisoryPrivacyCard } from '@/features/patient-profile/components/AdvisoryPrivacyCard';
import { tokens } from '@/components/ui/tokens';
import { cn } from '@/lib/utils/cn';
export function ProviderIdentityCard(){
 const t=useTranslations('provider.identityCapture');
 const [data,setData]=useState(null),[consent,setConsent]=useState(false);
 useEffect(()=>{const abort=new AbortController();apiRequest('/provider-applications/identity/summary',{signal:abort.signal}).then(r=>{if(!abort.signal.aborted)setData(r.data);}).catch(()=>{});return()=>abort.abort();},[]);
 const resetConsent=()=>{setConsent(false);apiRequest('/provider-applications/identity/summary').then(r=>setData(r.data)).catch(()=>setData(null));};
 if(!data?.available)return <AdvisoryPrivacyCard role="provider" onWithdrawn={resetConsent}/>;
 return <><section className={cn('mb-6 space-y-4 rounded-2xl border p-5',tokens.surface,tokens.border)}>
  <h2 className="flex items-center gap-2 font-semibold"><ShieldCheck className="size-5"/>{t('cardTitle')}</h2>
  <p className={cn('text-sm leading-6',tokens.textSecondary)}>{t('optional')}</p>
  {data.completed&&<p role="status" className="text-sm">{t(data.stale?(data.ready?'staleRetry':'stale'):data.aiConsentActive===false?'manualReview':'queued')}</p>}
  {data.ready&&(!data.completed||data.stale)?<>
   <label className="flex items-start gap-2 text-sm"><input className="mt-1" type="checkbox" checked={consent} onChange={e=>setConsent(e.target.checked)}/>{t('aiConsent')}</label>
   {consent&&<SecureSelfieField role="provider" value={null} onChange={()=>{setConsent(false);setData({...data,completed:true,stale:false,aiConsentActive:true,ready:false});}}/>}
  </>:!data.completed?<p className="text-sm">{t('notReady')}</p>:null}
 </section><AdvisoryPrivacyCard role="provider" onWithdrawn={resetConsent}/></>;
}
