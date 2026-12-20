'use client';
import { useEffect, useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useLocale, useTranslations } from 'next-intl';
import { Files, ScanLine, ShieldCheck } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { tokens } from '@/components/ui/tokens';
import { cn } from '@/lib/utils/cn';
import { providerApi } from '../../api/provider-api';
import { providerKeys } from '../../api/query-keys';
import { providerErrorMessage } from '../../lib/error-message';
import { MAX_BATCH, missingSlots, validateBatch, fileProblem, fingerprint } from '../../lib/smart-documents.mjs';

// Reasons the automatic check gives for a photo to retake (codes from the API).
const PHOTO_ISSUES=['too_small','too_dark','too_bright','blurry','glare','too_far','cut_off'];
// Expiry date read from the document, if it is still in the future: it fills the date field, which the provider checks.
const readExpiry=result=>{const day=result?.fields?.expiresAt;return typeof day==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(day)&&day>new Date().toISOString().slice(0,10)?day:'';};

export function SmartDocumentPanel({items}) {
 const t=useTranslations('provider.smartDocuments'); const tp=useTranslations('provider'); const locale=useLocale();
 const client=useQueryClient(); const config=useQuery({queryKey:['provider','smart-document-config'],queryFn:providerApi.smartDocumentConfig,staleTime:0,retry:false});
 const background=useQuery({queryKey:['provider','smart-document-status'],queryFn:providerApi.smartDocumentStatus,enabled:config.data?.background===true,refetchInterval:query=>query.state.data?.some(r=>['queued','processing'].includes(r.state))?5000:false,retry:false});
 const [rows,setRows]=useState([]),[consent,setConsent]=useState(false),[busy,setBusy]=useState(false),[notice,setNotice]=useState('');
 const operation=useRef(null); const alive=useRef(true);
 useEffect(()=>{alive.current=true;return()=>{alive.current=false;operation.current?.abort();};},[]);
 const slots=missingSlots(items);
 const label=slot=>locale==='ar'?(slot.labelAr||slot.label):slot.label;
 const change=(id,values)=>{if(alive.current)setRows(old=>old.map(r=>r.id===id?{...r,...values}:r));};
 function begin(){if(operation.current)return null;const controller=new AbortController();operation.current=controller;setBusy(true);setNotice('');return controller;}
 function end(controller){if(operation.current===controller)operation.current=null;if(alive.current)setBusy(false);}
 async function choose(event){
  const files=Array.from(event.target.files||[]);event.target.value='';
  if(!files.length||operation.current)return;
  if(files.length>MAX_BATCH||files.some(file=>!file.size||file.size>5*1024*1024||!['image/jpeg','image/png','image/webp','application/pdf'].includes(file.type))){setNotice('limits');return;}
  const controller=begin();if(!controller)return;
  try{const next=[],seen=new Set();for(const [id,file] of files.entries()){
   const hash=await fingerprint(file).catch(()=>null); const duplicate=Boolean(hash&&seen.has(hash));if(hash)seen.add(hash);
   next.push({id,file,duplicate,key:'',expiry:'',state:'ready',result:null});
  }if(alive.current&&!controller.signal.aborted)setRows(next);}finally{end(controller);}
 }
 async function scan(){
  if(!consent)return;const controller=begin();if(!controller)return;
  try{for(const row of rows){if(controller.signal.aborted)break;if(row.duplicate||row.state==='uploaded'||row.file.type==='application/pdf')continue;
   change(row.id,{state:'scanning'});
   try{const result=await providerApi.smartDocumentPreflight(row.file,{signal:controller.signal});
    if(!controller.signal.aborted)change(row.id,{result,state:'ready',expiry:row.expiry||readExpiry(result),key:row.key||slots.find(s=>s.type===result?.suggestedKey&&!fileProblem(row.file,{...s,expiryRequired:false},''))?.type||''});
   }catch{change(row.id,{state:'ready',result:{quality:'unavailable',ocr:'not_checked'}});}
  }}finally{end(controller);}
 }
 async function upload(){
  if(!validateBatch(rows,slots))return;const controller=begin();if(!controller)return;
  try{for(const row of rows){if(controller.signal.aborted)break;if(row.state==='uploaded')continue;
   change(row.id,{state:'uploading'});
   try{
    const current=await providerApi.requirements();const slot=missingSlots(current).find(s=>s.type===row.key);
    if(!slot||fileProblem(row.file,slot,row.expiry))throw new Error('Slot changed');
    if(controller.signal.aborted)break;
    await providerApi.uploadDocument({type:row.key,file:row.file,expiresAt:row.expiry||undefined,missingOnly:true,advisoryConsent:consent&&config.data?.background===true},{signal:controller.signal});
    change(row.id,{state:'uploaded'});
   }catch(error){
    // the automatic check refused this file: say why on its row, and keep going with the others
    const refused=['DOCUMENT_REJECTED','IDENTITY_DOCUMENT_REJECTED'].includes(error?.code);
    change(row.id,{state:'failed',error:providerErrorMessage(error,tp)});
    if(!refused){if(alive.current)setNotice('uploadError');break;}
   }
  }}finally{await Promise.all([providerKeys.requirements(),providerKeys.application(),providerKeys.verification(),['provider','smart-document-status']].map(queryKey=>client.invalidateQueries({queryKey}))).catch(()=>{});end(controller);}
 }
 if(!config.data||(!slots.length&&!rows.length&&!background.data?.length))return null;
 return <section className={cn('rounded-2xl border p-4 sm:p-5 space-y-4',tokens.surface,tokens.border)} aria-label={t('title')}>
  <header className="flex gap-3 items-start"><span className={cn('rounded-xl p-2.5',tokens.fillInfoSoft,tokens.textInfo)}><ScanLine className="size-5" aria-hidden="true"/></span><div><h2 className={cn('font-semibold',tokens.text)}>{t('title')}</h2><p className={cn('text-sm',tokens.textMuted)}>{t('description')}</p></div></header>
  <label className={cn('flex items-center gap-2 rounded-xl border border-dashed p-3 text-sm',tokens.border,tokens.text)}><Files className="size-4 shrink-0" aria-hidden="true"/><span>{t('choose')}</span><input className="min-w-0 flex-1 text-xs" type="file" multiple accept="image/jpeg,image/png,image/webp,application/pdf" disabled={busy||rows.some(r=>r.state==='uploaded')} onChange={choose}/></label>
  <label className={cn('flex gap-2 items-start text-xs',tokens.textSecondary)}><input type="checkbox" checked={consent} disabled={busy} onChange={e=>setConsent(e.target.checked)}/><span>{t('consent')}</span></label>
  {config.data?.background&&<p className={cn('text-xs',tokens.textMuted)}>{t('backgroundConsent')}</p>}
  {background.data?.length>0&&<div role="status" className={cn('rounded-xl border p-3 text-sm',tokens.border,tokens.textMuted)}>{t('backgroundSummary',{pending:background.data.filter(r=>['queued','processing'].includes(r.state)).length,completed:background.data.filter(r=>r.state==='completed').length,manual:background.data.filter(r=>['stale','unavailable'].includes(r.state)).length})}</div>}
  {notice&&<p role="alert" className={cn('text-sm',tokens.textError)}>{t(notice)}</p>}
  {rows.length>0&&<div className="space-y-3">{rows.map(row=>{const slot=slots.find(s=>s.type===row.key);return <div key={row.id} className={cn('rounded-xl border p-3 space-y-2',tokens.border)}>
   <div className="flex justify-between gap-2"><span className={cn('break-all text-sm font-medium',tokens.text)}>{row.file.name}</span><span role="status" className={cn('text-xs shrink-0',tokens.textMuted)}>{t(row.duplicate?'duplicate':row.state)}</span></div>
   {row.state!=='uploaded'&&<><label className={cn('block text-xs',tokens.textSecondary)}>{t('assign')}<select disabled={busy||row.duplicate} value={row.key} onChange={e=>change(row.id,{key:e.target.value,expiry:readExpiry(row.result)})} className={cn('block w-full rounded-lg border p-2 mt-1 text-sm',tokens.surface,tokens.border,tokens.text)}><option value="">{t('manual')}</option>{slots.map(s=><option key={s.type} value={s.type}>{label(s)}</option>)}</select></label>
   {slot?.expiryRequired&&<label className={cn('block text-xs',tokens.textSecondary)}>{t('expiry')}<input type="date" disabled={busy} value={row.expiry} onChange={e=>change(row.id,{expiry:e.target.value})} className={cn('block rounded-lg border p-2 mt-1',tokens.surface,tokens.border,tokens.text)}/>{row.expiry&&row.expiry===readExpiry(row.result)&&<span className={cn('mt-1 block',tokens.textMuted)}>{t('expiryRead')}</span>}</label>}
   {row.result?.fields?.documentNumber&&<p className={cn('text-xs',tokens.textSecondary)}>{t('numberRead',{number:row.result.fields.documentNumber})}</p>}
   {row.result&&<p className={cn('text-xs',tokens.textMuted)}>{t(row.result.quality==='review'?'qualityReview':row.result.suggestedKey?'suggested':'manualReview')}</p>}
   {row.result?.quality==='review'&&Array.isArray(row.result.issues)&&row.result.issues.length>0&&<ul className={cn('list-disc ps-5 text-xs',tokens.textSecondary)}>{row.result.issues.filter(i=>PHOTO_ISSUES.includes(i)).map(i=><li key={i}>{t(`issues.${i}`)}</li>)}</ul>}
   {row.state==='failed'&&row.error&&<p role="alert" className={cn('text-xs',tokens.textError)}>{row.error}</p>}
   {row.file.type==='application/pdf'&&<p className={cn('text-xs',tokens.textMuted)}>{t('pdfManual')}</p>}
   <button type="button" disabled={busy} className={cn('text-xs underline',tokens.textSecondary)} onClick={()=>setRows(old=>old.filter(r=>r.id!==row.id))}>{t('remove')}</button></>}
  </div>})}</div>}
  <div className="flex flex-wrap gap-2"><Button type="button" variant="secondary" size="md" disabled={busy||!consent||!rows.some(r=>r.state!=='uploaded'&&!r.duplicate&&r.file.type!=='application/pdf')} onClick={scan}>{t('scan')}</Button><Button type="button" size="md" disabled={busy||!rows.some(r=>r.state!=='uploaded')||!validateBatch(rows,slots)} onClick={upload}>{t('upload')}</Button><Button type="button" variant="ghost" size="md" disabled={busy||!rows.length} onClick={()=>{setRows([]);setConsent(false);setNotice('');}}>{t('clear')}</Button></div>
  <p className={cn('flex gap-2 text-xs',tokens.textMuted)}><ShieldCheck className="size-4 shrink-0" aria-hidden="true"/>{t('privacy')}</p>
 </section>;
}
