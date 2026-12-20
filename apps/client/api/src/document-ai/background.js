'use strict';
const {randomUUID}=require('node:crypto');
const A=require('./advisory');
const Job=require('../models/DocumentAdvisory');
const {UserDocument}=require('../models/UserDocument');
const ProviderDocument=require('../models/ProviderDocument');
const ProviderProfile=require('../models/ProviderProfile');
const {getRequiredDocumentsStatus}=require('../services/document.service');
const {createDownloadUrl}=require('../services/r2.service');
const {downloadEvidence}=require('../verification-ai/evidence');
const recovery=require('../verification-ai/recovery');
async function context(job){
 const scoped=!!job.serviceCatalogId;
 if(scoped&&!A.serviceEnabled())return null;
 const doc=await UserDocument.findOne({_id:job._id,userId:job.userId}).lean();
 if(!A.eligible(doc,scoped)||doc.evidenceSha256!==job.evidenceSha256)return null;
 if(scoped){
  const S=require('./serviceScope'), Catalog=require('../models/ServiceCatalog'), Access=require('../models/ServiceAccess');
  const [profile,catalog,access,shared]=await Promise.all([
   ProviderProfile.findOne({userId:job.userId}).select('fullName userId professionId isApproved').lean(),
   Catalog.findById(job.serviceCatalogId).lean(),
   doc.serviceAccessId?Access.findById(doc.serviceAccessId).lean():null,
   doc.serviceAccessId?ProviderDocument.findOne({userDocumentId:doc._id,serviceAccessId:doc.serviceAccessId,isActiveVersion:true}).lean():null
  ]);
  if(!S.scopeMatches(job,doc,profile,catalog,access,shared)||!Catalog.isLiveOf(catalog)||A.digest(profile.fullName||'')!==job.nameHash)return null;
  const rules=S.rulesFor(catalog), candidates=A.candidatesFor(rules);
  if(A.rulesHash(rules)!==job.ruleHash||!candidates.some(c=>c.key===doc.documentType))return null;
  return {doc,profile,candidates};
 }
 const shared=await ProviderDocument.findById(job._id).select('status isActiveVersion').lean();
 if(shared&&(shared.isActiveVersion===false||!['pending','pending_review','resubmitted_pending_review'].includes(shared.status)))return null;
 const profile=await ProviderProfile.findOne({userId:job.userId}).select('fullName').lean();
 if(!profile||A.digest(profile.fullName||'')!==job.nameHash)return null;
 const rules=await getRequiredDocumentsStatus({_id:job.userId,role:'provider'});
 const candidates=A.candidatesFor(rules);
 if(A.rulesHash(rules)!==job.ruleHash||!candidates.some(c=>c.key===doc.documentType))return null;
 return {doc,profile,candidates};
}
async function processDocument(id,cfg){
 if(!A.enabled())return;
 const now=new Date(),lease=randomUUID();
 const row=await Job.findOneAndUpdate({_id:id,...A.due(now),attempts:{$lt:A.ATTEMPTS}},{$set:{state:'processing',lease,leaseUntil:new Date(now.getTime()+A.LEASE)},$inc:{attempts:1}},{returnDocument:'after'}).lean();
 if(!row)return;
 const guard=()=>{const at=new Date();return {_id:row._id,expiresAt:{$gt:at},...recovery.liveLease(lease,A.MAX_AGE,at)};};
 const finish=set=>Job.updateOne(guard(),{$set:set,$unset:{lease:1,leaseUntil:1,...(set.state==='queued'?{}:{nextAttemptAt:1})}});
 try{
  const ctx=await context(row);
  if(!ctx)return await finish({state:'stale',finishedAt:new Date()});
  const image=await downloadEvidence(ctx.doc.storageKey,row.evidenceSha256,{sign:createDownloadUrl,allowPdf:ctx.doc.mimeType==='application/pdf'});
  if(!A.enabled()||!await Job.exists(guard())||!await context(row))return await finish({state:'stale',finishedAt:new Date()});
  const response=await fetch(new URL('/v1/document-advisory',cfg.endpoint),{method:'POST',headers:{authorization:`Bearer ${cfg.secret}`,'content-type':'application/json'},body:JSON.stringify({image,mimeType:ctx.doc.mimeType,candidates:ctx.candidates,fullName:ctx.profile.fullName||''}),redirect:'error',signal:AbortSignal.timeout(240000)});
  if(recovery.isBusy(response)){
   await response.body?.cancel().catch(()=>{});
   return await Job.updateOne(guard(),recovery.busyUpdate());
  }
  const result=A.sanitize(await recovery.readJson(response,4096),ctx.candidates,ctx.doc.documentType);
  if(!A.enabled()||!await context(row))return await finish({state:'stale',finishedAt:new Date()});
  await finish({state:result.ocr==='unavailable'?'unavailable':'completed',result,finishedAt:new Date()});
 }catch{await finish(A.retry(row.attempts));}
}
async function prepareDispatch(now){
 if(!A.enabled())return;
 await Job.updateMany({state:{$in:['queued','processing']},consentAt:{$lte:new Date(now.getTime()-A.MAX_AGE)}},{$set:{state:'unavailable',finishedAt:now},$unset:{lease:1,leaseUntil:1}});
 await Job.updateMany({...A.due(now),attempts:{$gte:A.ATTEMPTS}},{$set:{state:'unavailable',finishedAt:now},$unset:{lease:1,leaseUntil:1}});
 return {kind:'document',find:limit=>Job.find({...A.due(now),attempts:{$lt:A.ATTEMPTS}}).select('_id').sort({consentAt:1,_id:1}).limit(limit).lean()};
}
async function listForUser(userId){
 const rows=await Job.find({userId,serviceCatalogId:null,expiresAt:{$gt:new Date()}}).sort({consentAt:-1}).limit(60).lean();
 const active=await UserDocument.find({userId,_id:{$in:rows.map(r=>r._id)},isActiveVersion:true,serviceAccessId:null,serviceCatalogId:null}).select('_id evidenceSha256').lean();
 const map=new Map(active.map(d=>[String(d._id),d.evidenceSha256]));
 // Do not show stale advisory checks after a configuration/profile change.
 const profile=await ProviderProfile.findOne({userId}).select('fullName').lean();
 const hash=A.rulesHash(await getRequiredDocumentsStatus({_id:userId,role:'provider'}));
 return rows.filter(r=>map.get(String(r._id))===r.evidenceSha256).map(r=>({documentId:r._id,state:r.ruleHash!==hash||r.nameHash!==A.digest(profile?.fullName||'')?'stale':(['queued','processing'].includes(r.state)&&Date.now()-new Date(r.consentAt).getTime()>=A.MAX_AGE?'unavailable':r.state)}));
}
module.exports={processDocument,prepareDispatch,listForUser};
