'use client';
import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/Button';
import { getAssistance, requestAssistance, cancelAssistance } from '../api/capture';

export function CaptureAssistance({ role = 'patient', onAssistedCapture }) {
  const t = useTranslations(role === 'provider' ? 'provider.identityCapture' : 'patient.verification.capture');
  const [data,setData] = useState(null), [busy,setBusy] = useState(false), [error,setError] = useState(false);
  async function run(action) {
    if(busy)return;
    setBusy(true);setError(false);
    try {
      if(action==='request') await requestAssistance(role);
      if(action==='cancel') await cancelAssistance(data.request.revision,role);
      setData(await getAssistance(role));
    } catch {setError(true);}
    finally {setBusy(false);}
  }
  const active=['requested','acknowledged'].includes(data?.request?.state);
  return <div className="space-y-2 rounded-xl border p-3 text-sm">
    <p className="font-semibold">{t('assistanceTitle')}</p>
    <p>{t('assistanceDescription')}</p>
    {data?.request && <div role="status"><p>{t(`assistanceStates.${data.request.state}`)}</p><p className="break-all">{t('assistanceReference')}: <span dir="ltr">{data.request.reference}</span></p></div>}
    {data && !data.enabled && <p role="status">{t('assistanceUnavailable')}</p>}
    {error && <p role="alert">{t('assistanceError')}</p>}
    <div className="flex flex-wrap gap-2">
      <Button type="button" variant="ghost" disabled={busy} onClick={()=>run('status')}>{t('assistanceRefresh')}</Button>
      {data?.enabled && !active && <Button type="button" disabled={busy} onClick={()=>run('request')}>{t('assistanceRequest')}</Button>}
      {data?.enabled && data.request?.state === 'acknowledged' && onAssistedCapture && <Button type="button" disabled={busy} onClick={onAssistedCapture}>{t('assistanceCapture')}</Button>}
      {active && <Button type="button" variant="ghost" disabled={busy} onClick={()=>run('cancel')}>{t('assistanceCancel')}</Button>}
    </div>
  </div>;
}
