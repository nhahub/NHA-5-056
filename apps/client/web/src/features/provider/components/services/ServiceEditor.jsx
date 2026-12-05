'use client';
import { useRef, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { Link, useRouter } from '@/i18n/navigation';
import { Button } from '@/components/ui/Button';
import { Alert } from '@/components/ui/Alert';
import { tokens } from '@/components/ui/tokens';
import { cn } from '@/lib/utils/cn';
import { PROVIDER_ROUTES, applicationRoute } from '../../constants/routes';
import { useAvailableService, useApplyForService, useUploadServiceDocument } from '../../hooks/useServiceCatalog';
import { serviceName, serviceDescription, pickLocalized, additionalRequirementLabels, deliveryTypeKey, categoryName } from '../../lib/catalog';
import { providerErrorMessage } from '../../lib/error-message';
import { PageHeader } from '../common/PageHeader';
import { QueryError } from '../common/QueryError';
import { PageSkeleton } from '../common/Skeletons';
import { ServiceDocumentUpload } from './ServiceDocumentUpload';
import { StatusBadge } from '../common/StatusBadge';
import { formatMoney, formatDate } from '../../lib/format';
import { providerApi } from '../../api/provider-api';

export function ServiceEditor({serviceId}) {
  const t=useTranslations('provider.serviceWorkspace');const tc=useTranslations('provider.catalog');const te=useTranslations('provider');const ta=useTranslations('provider.applications');const locale=useLocale();const router=useRouter();
  const query=useAvailableService(serviceId);const apply=useApplyForService();const upload=useUploadServiceDocument();const [note,setNote]=useState('');const [confirm,setConfirm]=useState(false);const submitting=useRef(false);
  if(query.isPending) return <PageSkeleton/>; if(query.isError) return <QueryError error={query.error} onRetry={query.refetch}/>;
  const service=query.data; const requirements=service.requirements||{};const blockers=service.blockers||[]; const canStage=service.canUploadDocuments===true;
  const lists=[['qualifications',requirements.qualifications],['skills',requirements.skills],['certificates',requirements.certificates],['additional',additionalRequirementLabels(requirements.additional,locale)]];
  async function submit(){if(submitting.current||blockers.length||upload.isPending)return;submitting.current=true;try{const result=await apply.mutateAsync({catalogId:service.id,note});toast.success(t('submitted'));router.push(applicationRoute(result.id));}catch(error){toast.error(providerErrorMessage(error,te));query.refetch();}finally{submitting.current=false;}}
  return <><PageHeader title={serviceName(service,locale)} backHref={PROVIDER_ROUTES.services} backLabel={t('title')} actions={service.application?<Link className={tokens.quietLink} href={applicationRoute(service.application.id)}>{t('application')}</Link>:null}/>
  <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
    <section className={cn('rounded-2xl border p-5 space-y-4',tokens.surface,tokens.border)}>
      <p className="whitespace-pre-line">{serviceDescription(service,locale)}</p><p>{tc(`delivery.${deliveryTypeKey(service.deliveryType)}`)} · {tc(`assessment.${service.assessmentType}`)}</p>
      {service.category && <p className="text-sm">{categoryName(service.category,locale)}</p>}
      {service.minPrice>0 && <p>{t('minimumPrice',{price:formatMoney(service.minPrice,locale,service.currency)})}</p>}
      {service.eligibility?.minRating!=null && <p>{t('minimumRating',{value:service.eligibility.minRating})}</p>}
      {service.eligibility?.maxRating!=null && <p>{t('maximumRating',{value:service.eligibility.maxRating})}</p>}
      {requirements.experienceYears!=null && <p>{t('experience',{years:requirements.experienceYears})}</p>}
      {lists.map(([key,values])=>values?.length?<div key={key}><h2 className="font-semibold">{t(`requirements.${key}`)}</h2><ul className="list-disc ps-5 text-sm">{values.map((value,index)=><li key={index}>{value}</li>)}</ul></div>:null)}
      {service.practicalChecklist?.length>0 && <div><h2 className="font-semibold">{t('assessments')}</h2><ul className="list-disc ps-5">{service.practicalChecklist.map((item,index)=><li key={index}>{typeof item==='string'?item:pickLocalized(item.nameAr,item.nameEn,locale)}</li>)}</ul></div>}
      {service.application && <StatusBadge>{ta(`status.${service.application.status}`)}</StatusBadge>}
      {blockers.length>0 && <ul className={cn('space-y-2 rounded-lg p-3 text-sm',tokens.fillWarningSoft,tokens.textWarning)}>{blockers.map(code=>{const pos=code.indexOf(':');const kind=pos<0?code:code.slice(0,pos);let value=pos<0?'':code.slice(pos+1);if(kind==='document_missing'){const doc=service.documents?.find(d=>d.key===value);if(doc)value=pickLocalized(doc.nameAr,doc.nameEn,locale);}if(kind==='cooldown_until')value=formatDate(value,locale,{day:'numeric',month:'long',year:'numeric'});return <li key={code}>{t(`blockers.${kind}`,{value})}</li>;})}</ul>}
      {canStage && <div className="grid gap-3"><label className="grid gap-1 text-sm">{t('note')}<textarea value={note} onChange={e=>{setNote(e.target.value);setConfirm(false);}} maxLength={1000} className="border border-line rounded-lg bg-surface p-2"/></label>{confirm?<><Alert tone="info">{t('confirmBody')}</Alert><Button loading={apply.isPending} disabled={blockers.length>0||upload.isPending} onClick={submit}>{t('submit')}</Button><Button variant="secondary" onClick={()=>setConfirm(false)}>{t('edit')}</Button></>:<Button disabled={blockers.length>0||upload.isPending} onClick={()=>setConfirm(true)}>{t('review')}</Button>}</div>}
    </section>
    <section className={cn('rounded-2xl border p-5 space-y-4',tokens.surface,tokens.border)}><h2 className="font-semibold text-lg">{t('documents')}</h2><p className="text-sm">{t('documentsBody')}</p>{!service.documents?.length && <p>{t('noDocuments')}</p>}
    {service.documents?.map(doc=><article key={doc.key} className="border-t pt-3 space-y-2"><h3 className="font-medium">{pickLocalized(doc.nameAr,doc.nameEn,locale)}</h3><div className="flex gap-2 flex-wrap"><StatusBadge>{tc(doc.required?'mandatoryBadge':'optionalBadge')}</StatusBadge><StatusBadge>{tc(`documentState.${doc.state}`)}</StatusBadge></div>{doc.description&&<p className="text-sm">{doc.description}</p>}{doc.fileName&&<p className="text-xs break-all">{doc.fileName}</p>}{doc.userDocumentId&&<a href={providerApi.documentUrl(doc.userDocumentId)} target="_blank" rel="noreferrer" className="text-sm underline">{t('download')}</a>}{doc.rejectionReason&&<Alert tone="error">{doc.rejectionReason}</Alert>}{canStage&&<ServiceDocumentUpload doc={doc} busy={upload.isPending||apply.isPending} onUpload={async values=>{try{await upload.mutateAsync({catalogId:service.id,requirementKey:doc.key,...values});setConfirm(false);toast.success(t('uploaded'));}catch(error){toast.error(providerErrorMessage(error,te));throw error;}}}/>}</article>)}
    </section>
  </div></>;
}
