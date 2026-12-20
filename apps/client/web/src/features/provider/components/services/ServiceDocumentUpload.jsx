'use client';
import { useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { providerApi } from '../../api/provider-api';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/Button';
import { documentFileError } from '../../lib/registration-documents.mjs';

export function ServiceDocumentUpload({ doc, busy, onUpload }) {
  const t = useTranslations('provider.serviceWorkspace');
  const {data:config}=useQuery({queryKey:['provider','smart-document-config'],queryFn:providerApi.smartDocumentConfig,staleTime:60000,retry:false});
  const [consent,setConsent]=useState(false);
  const input = useRef(null);
  const running = useRef(false);
  const [file, setFile] = useState(null);
  const [expiry, setExpiry] = useState('');
  const [error, setError] = useState(null);
  const [progress, setProgress] = useState(null);
  const formats = doc.acceptedFormats || ['pdf','jpg','jpeg','png'];
  async function submit() {
    if (busy || running.current) return;
    const problem = documentFileError(file, doc, expiry);
    if (problem) { setError(problem); return; }
    running.current = true; setError(null); setProgress(0);
    try { await onUpload({ file, expiresAt: expiry || undefined, onProgress: setProgress, advisoryConsent: config?.serviceBackground === true && consent }); setConsent(false); setFile(null); setExpiry(''); if (input.current) input.current.value = ''; }
    catch { /* parent displays the API failure; retain selected file for retry */ }
    finally { running.current = false; setProgress(null); }
  }
  return <div className="flex flex-col gap-2 rounded-xl border border-line p-3">
    <p className="text-xs text-content-muted">{t('fileRules', { formats: formats.join(', '), size: Math.min(5,doc.maxSizeMb || 5) })}</p>
    <label className="flex flex-col gap-1 text-sm">{t('file')}<input ref={input} type="file" accept={formats.map(x=>'.'+x).join(',')} disabled={busy} onChange={e=>{setFile(e.target.files?.[0] || null);setConsent(false);setError(null);}} className="max-w-full text-sm" /></label>
    {file ? <p className="break-all text-xs">{file.name}</p> : null}
    <label className="flex flex-col gap-1 text-sm">{doc.expiryRequired ? t('expiryRequired') : t('expiryOptional')}<input type="date" value={expiry} required={doc.expiryRequired} disabled={busy} onChange={e=>setExpiry(e.target.value)} className="rounded-lg border border-line bg-surface p-2" /></label>
    {error ? <p role="alert" className="text-sm text-status-error">{t(`validation.${error}`)}</p> : null}
    {config?.serviceBackground === true && file && <label className="flex items-start gap-2 rounded-lg bg-surface p-2 text-xs"><input type="checkbox" checked={consent} disabled={busy} onChange={e=>setConsent(e.target.checked)} />{t('aiDocumentConsent')}</label>}
    {progress !== null ? <progress max="100" value={progress} aria-label={t('upload')} /> : null}
    <Button type="button" size="sm" disabled={busy || !file} onClick={submit}>{t('upload')}</Button>
  </div>;
}
