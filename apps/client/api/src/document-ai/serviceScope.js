'use strict';
// Service evidence is never reusable across catalogs or applications. A staged upload
// may bind once to the matching access through the existing submission transaction.
const A=require('./advisory');
const same=(a,b)=>a!=null&&b!=null&&String(a)===String(b);
const OPEN=['new','submitted','under_review','action_required','resubmitted_pending_review','requirements_incomplete','requested'];
const PENDING=['pending','pending_review','resubmitted_pending_review'];
function rulesFor(catalog){
 return (catalog?.requirementsDetail?.documents||[]).map(r=>({scope:'provider_type',documentType:r.key,label:r.nameEn||r.nameAr||r.key,labelAr:r.nameAr||r.nameEn||r.key,description:r.description||null,required:r.required!==false,expiryRequired:r.expiryRequired===true,acceptedFormats:r.acceptedFormats?.length?r.acceptedFormats:['pdf','jpg','jpeg','png'],maxSizeMb:r.maxSizeMb||5}));
}
function scopeMatches(job,doc,profile,catalog,access,shared,now=Date.now()){
 if(!A.eligible(doc,true)||!same(job._id,doc._id)||!same(job.userId,doc.userId)||!same(profile?.userId,doc.userId)||!profile.isApproved||!same(job.serviceCatalogId,doc.serviceCatalogId)||!same(catalog?._id,doc.serviceCatalogId)||!(catalog.professionIds||[]).some(p=>same(p,profile.professionId))||!doc.storageKey?.startsWith(`documents/providers/${doc.userId}/${doc.documentType.slice(0,40)}/`))return false;
 const requirement=(catalog.requirementsDetail?.documents||[]).find(r=>r.key===doc.documentType);
 if(!requirement||(requirement.expiryRequired&&!doc.expiresAt)||(doc.expiresAt&&!(new Date(doc.expiresAt).getTime()>now)))return false;
 if(job.serviceAccessId&&!same(job.serviceAccessId,doc.serviceAccessId))return false;
 if(!doc.serviceAccessId)return !job.serviceAccessId;
 return same(access?._id,doc.serviceAccessId)&&same(access.providerId,profile._id)&&same(access.catalogId,catalog._id)&&OPEN.includes(access.status)&&same(shared?.userDocumentId,doc._id)&&same(shared.serviceAccessId,access._id)&&same(shared.providerId,profile._id)&&shared.requirementKey===doc.documentType&&shared.fileUrl===doc.storageKey&&shared.isActiveVersion===true&&PENDING.includes(shared.status);
}
module.exports={rulesFor,scopeMatches};
