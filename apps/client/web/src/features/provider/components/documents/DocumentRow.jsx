'use client';

import { useRef, useState } from 'react';
import { FileText, Eye } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { Alert } from '@/components/ui/Alert';
import { Button, buttonVariants } from '@/components/ui/Button';
import { Field } from '@/components/ui/Field';
import { Input } from '@/components/ui/Input';
import { tokens } from '@/components/ui/tokens';
import { cn } from '@/lib/utils/cn';
import { providerApi } from '../../api/provider-api';
import { STATUS_TONE } from '../../constants/statuses';
import { useDeleteDocument, useUploadDocument } from '../../hooks/useDocuments';
import { documentFileError, invalidDocumentExpiry } from '../../lib/registration-documents.mjs';
import { providerErrorMessage } from '../../lib/error-message';
import { formatDate } from '../../lib/format';
import { StatusBadge } from '../common/StatusBadge';
import { UploadButtons } from './UploadButtons';
import { Sheet } from '../common/Sheet';

/** General registration only: one row per configured requirement, individual versioned files. */
export function DocumentRow({ requirement, readOnly = false }) {
  const t = useTranslations('provider.documents');
  const tp = useTranslations('provider');
  const locale = useLocale();
  const upload = useUploadDocument();
  const remove = useDeleteDocument();
  const [file, setFile] = useState(null);
  const [replaceId, setReplaceId] = useState(null);
  const [expiry, setExpiry] = useState('');
  const [progress, setProgress] = useState(null);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(false);
  const [deleteId, setDeleteId] = useState(null);
  const lock = useRef(false);
  const label = (locale === 'ar' ? requirement.labelAr : requirement.label) || requirement.label;
  const typeKey = `types.${requirement.type}`;
  const displayLabel = t.has(`${typeKey}.label`) ? t(`${typeKey}.label`) : label;
  const hint = t.has(`${typeKey}.hint`) ? t(`${typeKey}.hint`) : requirement.description;
  const files = requirement.documents?.length ? requirement.documents : requirement.documentId ? [{id:requirement.documentId,status:requirement.status,rejectionReason:requirement.rejectionReason,expiresAt:requirement.expiresAt,canDelete:requirement.canDelete}] : [];
  const busy = upload.isPending || remove.isPending;
  const formats = requirement.acceptedFormats?.length ? requirement.acceptedFormats : ['jpg','jpeg','png','webp','pdf'];
  const maxMb = Math.min(5,requirement.maxSizeMb || 5);
  function choose(next, id = null) { setFile(next);setReplaceId(id);setError(null);setSuccess(false);setExpiry(''); }
  async function submit() {
    if (lock.current) return;
    const problem = documentFileError(file, requirement, expiry);
    if (problem) {setError(problem === 'expiry' ? t('registration.expiryError') : problem === 'fileType' ? tp('errors.fileType') : tp('errors.tooLarge'));return;}
    lock.current = true;setError(null);setSuccess(false);setProgress(0);
    try { await upload.mutateAsync({type:requirement.type,file,replaceDocumentId:replaceId,expiresAt:expiry || undefined,onProgress:setProgress});setFile(null);setSuccess(true); }
    catch (e) {setError(providerErrorMessage(e,tp));} finally {setProgress(null);lock.current=false;}
  }
  return <li className="space-y-3 py-5 first:pt-0 last:pb-0">
    <div className="flex flex-wrap items-start gap-3">
      <span className={cn('flex size-10 shrink-0 items-center justify-center rounded-xl',tokens.surfaceAlt,tokens.textBrand)}><FileText className="size-5" aria-hidden="true"/></span>
      <div className="min-w-0 flex-1"><h3 className={cn('font-semibold',tokens.text)}>{displayLabel} {!requirement.required && <span className={tokens.textMuted}>({t('optional')})</span>}</h3>{hint && <p className={cn('text-sm',tokens.textSecondary)}>{hint}</p>}<p className={cn('text-xs',tokens.textMuted)}>{t('registration.formats',{formats:formats.join(', '),size:maxMb})}</p></div>
      <StatusBadge tone={STATUS_TONE.document[requirement.status]}>{t(`status.${requirement.status}`)}</StatusBadge>
    </div>
    {invalidDocumentExpiry(requirement) && <Alert tone="warning">{t('registration.expiryError')}</Alert>}
    {files.map(doc=><div key={doc.id} className={cn('space-y-2 rounded-xl border p-3',tokens.border)}>
      <div className="flex flex-wrap items-center gap-2"><span className="min-w-0 break-all text-sm">{doc.originalFileName || displayLabel}</span><StatusBadge tone={STATUS_TONE.document[doc.status]}>{t(`status.${doc.status}`)}</StatusBadge></div>
      {doc.expiresAt && <p className="text-xs">{t('registration.expiresOn',{date:formatDate(doc.expiresAt,locale,{year:'numeric',month:'long',day:'numeric'})})}</p>}
      {doc.rejectionReason && doc.status==='rejected' && <Alert tone="error">{t('rejectedReason',{reason:doc.rejectionReason})}</Alert>}
      <div className="flex flex-wrap gap-2">
        <a className={buttonVariants({variant:'ghost',size:'sm'})} href={providerApi.documentUrl(doc.id)} target="_blank" rel="noopener noreferrer"><Eye className="size-4" aria-hidden="true"/>{t('view')}</a>
        {!readOnly && doc.status !== 'approved' && <UploadButtons accept={formats.map(f=>`.${f}`).join(',')} allowCamera={formats.some(f=>f!=='pdf')} onFile={f=>choose(f,doc.id)} disabled={busy} replace label={displayLabel}/>}
        {!readOnly && doc.canDelete && <Button variant="ghost" size="sm" disabled={busy} onClick={()=>setDeleteId(doc.id)}>{t('delete')}</Button>}
      </div>
    </div>)}
    {!readOnly && (!files.length || requirement.allowMultiple) && <UploadButtons accept={formats.map(f=>`.${f}`).join(',')} allowCamera={formats.some(f=>f!=='pdf')} onFile={f=>choose(f)} disabled={busy} label={displayLabel}/>}
    {file && <div className={cn('space-y-3 rounded-xl border p-4',tokens.border)}>
      <p className="break-all text-sm">{file.name}</p>
      <Field id={`expiry-${requirement.type}`} label={t('registration.expiry')} hint={requirement.expiryRequired ? t('registration.expiryRequired') : t('optional')}>{a11y=><Input {...a11y} type="date" value={expiry} onChange={e=>setExpiry(e.target.value)} disabled={busy} required={requirement.expiryRequired}/>}</Field>
      {progress!==null && <progress className="w-full" max="100" value={progress} aria-label={t('uploading',{name:displayLabel})}/>}
      <div className="flex gap-2"><Button loading={busy} onClick={submit}>{t('upload')}</Button><Button variant="ghost" disabled={busy} onClick={()=>setFile(null)}>{tp('actions.cancel')}</Button></div>
    </div>}
    {error && <Alert tone="error">{error}</Alert>}{success && <Alert tone="success">{t('uploaded',{name:displayLabel})}</Alert>}
    <Sheet open={Boolean(deleteId)} onOpenChange={open=>{if(!open&&!busy)setDeleteId(null);}} title={t('deleteTitle')} description={t('deleteBody',{name:displayLabel})} closeLabel={tp('actions.close')} footer={<><Button variant="secondary" disabled={busy} onClick={()=>setDeleteId(null)}>{tp('actions.cancel')}</Button><Button loading={remove.isPending} onClick={()=>remove.mutate(deleteId,{onSuccess:()=>setDeleteId(null),onError:e=>{setError(providerErrorMessage(e,tp));setDeleteId(null);}})}>{t('delete')}</Button></>}/>
  </li>;
}
