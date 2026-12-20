'use client';
import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { apiRequest } from '@/lib/api/client';
import { Button } from '@/components/ui/Button';
import { tokens } from '@/components/ui/tokens';
import { cn } from '@/lib/utils/cn';

export function AdvisoryPrivacyCard({ role, onWithdrawn }) {
 const t = useTranslations('patient.verification.aiPrivacy');
 const [confirm, setConfirm] = useState(false);
 const [busy, setBusy] = useState(false);
 const [result, setResult] = useState(null);
 async function withdraw() {
  setBusy(true); setResult(null);
  try {
   await apiRequest(role === 'provider' ? '/provider-applications/identity/ai/withdraw' : '/patient/verification/ai/withdraw', { method: 'POST', body: {} });
   setConfirm(false); setResult('success');
   onWithdrawn?.();
  } catch { setResult('error'); } finally { setBusy(false); }
 }
 return <section className={cn('space-y-3 rounded-2xl border p-5', tokens.border, tokens.surface)}>
  <h2 className="font-semibold">{t('title')}</h2>
  <p className={cn('text-sm leading-6',tokens.textSecondary)}>{t('description')}</p>
  {!confirm ? <Button variant="secondary" size="md" className="max-w-full whitespace-normal h-auto min-h-10 py-2" onClick={()=>{setConfirm(true);setResult(null);}}>{t('action')}</Button> : <div className="space-y-3">
   <p className="text-sm" role="status">{t('confirm')}</p>
   <div className="flex flex-wrap gap-2"><Button size="md" className="max-w-full whitespace-normal h-auto min-h-10 py-2" disabled={busy} onClick={withdraw}>{t(busy?'working':'action')}</Button><Button variant="ghost" size="md" disabled={busy} onClick={()=>setConfirm(false)}>{t('cancel')}</Button></div>
  </div>}
  {result && <p role={result==='error'?'alert':'status'} className={cn('text-sm',result==='error'?tokens.textError:tokens.textSecondary)}>{t(result)}</p>}
 </section>;
}
