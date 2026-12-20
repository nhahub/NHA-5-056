'use strict';
const crypto=require('node:crypto');
const Check=require('../models/ProviderIdentityCheck');
const Profile=require('../models/ProviderProfile');
const Application=require('../models/ProviderApplication');
const {UserDocument}=require('../models/UserDocument');
const {httpError}=require('../utils/httpError');
const p=require('../verification-ai/providerPolicy');
const qr=require('./patientCapturePolicy');
const {currentEvidence}=require('../verification-ai/providerEvidence');
const {initialState}=require('../verification-ai/contract');
const r2=require('./r2.service');
const {buildObjectKey}=require('../config/r2');
function disabled(){return httpError(404,'Provider identity pilot is disabled.','CAPTURE_DISABLED');}
async function context(userId,withDocs=true){
 const profile=await Profile.findOne({userId}).lean();
 if(!profile || profile.isApproved || !profile.fullName?.trim())return null;
 const app=await Application.findOne({providerId:profile._id,status:{$in:p.OPEN}}).lean();
 if(!app?.submittedAt)return null;
 const filter={applicationId:app._id,submittedAt:app.submittedAt,userId};
 if(!withDocs)return {app,profile,filter};
 const docs=await UserDocument.find({userId,isActiveVersion:true,serviceAccessId:null,serviceCatalogId:null,documentType:{$in:['national_id_front','national_id_back']}}).limit(3).lean();
 const front=docs.find(d=>d.documentType==='national_id_front'),back=docs.find(d=>d.documentType==='national_id_back');
 const ready=docs.length===2&&p.isEvidence(front,'national_id_front',userId)&&p.isEvidence(back,'national_id_back',userId)&&front.evidenceSha256!==back.evidenceSha256;
 return {app,profile,front,back,ready,filter};
}
function manifest(c){return {...c.filter,providerId:c.profile._id,evidenceVersion:2,idDocumentId:c.front._id,idBackDocumentId:c.back._id,idDocumentKey:c.front.storageKey,idBackDocumentKey:c.back.storageKey,idDocumentSha256:c.front.evidenceSha256,idBackDocumentSha256:c.back.evidenceSha256,identitySnapshot:{fullName:c.profile.fullName}};}
async function summary(userId){
 if(!p.enabled())return {available:false};
 const c=await context(userId); if(!c)return {available:false};
 const row=await Check.findOne(c.filter).lean();
 if(row?.state==='completed'){
  const stale=!await currentEvidence(row);
  const ready=stale&&p.canRecapture(row)&&c.ready&&await currentEvidence(manifest(c));
  return {available:true,ready,completed:true,aiConsentActive:require('../verification-ai/privacy').activeConsent(row.ai),stale};
 }
 return {available:true,ready:c.ready&&await currentEvidence(manifest(c)),completed:false};
}
async function issue(userId){
 if(!p.enabled())throw disabled();
 const c=await context(userId); if(!c?.ready||!await currentEvidence(manifest(c)))throw httpError(409,'Current secure ID images are required. Manual review remains available.','CAPTURE_UNAVAILABLE');
 const now=new Date(), credentials=qr.newCredentials(),expiresAt=new Date(now.getTime()+qr.TTL_MS);
 const old=await Check.findOne(c.filter).lean();
 const recapture=old?.state==='completed';
 if(recapture&&(!p.canRecapture(old)||await currentEvidence(old)))throw qr.unavailable();
 if(old&&now.getTime()-new Date(old.issuedAt).getTime()<qr.COOLDOWN_MS)throw httpError(429,'Wait before generating another code.','CAPTURE_RATE_LIMIT');
 try{
  // Compare the exact consumed receipt: a concurrent reset or successful capture cannot be overwritten.
  // Preserve the old private object reference for retention reconciliation, never reuse its AI result.
  const selector=recapture?{...c.filter,_id:old._id,state:'completed',captureId:old.captureId,selfieKey:old.selfieKey,selfieSha256:old.selfieSha256}:{...c.filter,state:{$in:['open','cancelled']},issuedAt:{$lte:new Date(now.getTime()-qr.COOLDOWN_MS)}};
  const update={$set:{...manifest(c),status:'pending',state:'open',captureId:credentials.captureId,secretHash:qr.digest(credentials.secret),issuedAt:now,expiresAt},$unset:{documentId:1,selfieKey:1,selfieSha256:1,ai:1}};
  if(recapture)update.$push={supersededSelfies:{key:old.selfieKey,sha256:old.selfieSha256,supersededAt:now}};
  const row=await Check.findOneAndUpdate(selector,update,{upsert:!recapture,returnDocument:'after',runValidators:true});
  if(!row)throw qr.unavailable();
 }catch(e){if(e.code===11000)throw httpError(409,'A recent or completed capture already exists.','CAPTURE_UNAVAILABLE');throw e;}
 return {...credentials,expiresAt};
}
async function lookup(userId,captureId){
 if(!p.enabled())throw disabled(); if(!qr.validId(captureId))throw qr.unavailable();
 const c=await context(userId,false); if(!c)throw qr.unavailable();
 return Check.findOne({...c.filter,captureId}).lean();
}
async function status(userId,captureId){const row=await lookup(userId,captureId);if(row?.state==='completed')return await currentEvidence(row)?{state:'completed',documentId:String(row._id)}:{state:'expired'};return qr.publicStatus(row);}
async function inspect(userId,credentials){const row=await lookup(userId,credentials.captureId);qr.assertOpen(row,credentials);if(!await currentEvidence(row))throw qr.unavailable();return {state:'open',expiresAt:row.expiresAt};}
async function cancel(userId,captureId){const row=await lookup(userId,captureId);if(row)await Check.updateOne({_id:row._id,captureId,state:'open'},{$set:{state:'cancelled'}});return status(userId,captureId);}
async function upload(user,credentials,file){
 if(user.role!=='provider')throw httpError(403,'Provider access required.','FORBIDDEN');
 await inspect(user._id,credentials);
 const row=await lookup(user._id,credentials.captureId);qr.assertOpen(row,credentials);
 let normalized;
 try{if(file?.mimetype!=='image/jpeg')throw Error();const pipeline=require('sharp')(file.buffer,{limitInputPixels:12_000_000,failOn:'error'});const meta=await pipeline.metadata();if(meta.format!=='jpeg'||meta.width<320||meta.height<320)throw Error();normalized=await pipeline.rotate().resize({width:1600,height:1600,fit:'inside',withoutEnlargement:true}).jpeg({quality:88}).toBuffer();}catch{throw httpError(400,'Use a clear JPEG camera image.','INVALID_CAPTURE');}
 const key=buildObjectKey({scope:'providers',ownerId:user._id,documentType:'identity_selfie',mimeType:'image/jpeg'});
 await r2.putObject({key,body:normalized,contentType:'image/jpeg',contentLength:normalized.length});
 try{
  await inspect(user._id,credentials);
  const ai=initialState(true);if(!ai)throw disabled();
  const updated=await Check.updateOne({_id:row._id,captureId:credentials.captureId,secretHash:qr.digest(credentials.secret),state:'open',expiresAt:{$gt:new Date()}},{$set:{state:'completed',documentId:row._id,selfieKey:key,selfieSha256:crypto.createHash('sha256').update(normalized).digest('hex'),secretHash:qr.digest(qr.newCredentials().secret),ai}});
  if(updated.modifiedCount!==1)throw qr.unavailable();
 }catch(e){
  // Only delete on a confirmed uncommitted write; network ambiguity may have persisted the pointer.
  if(e.statusCode)await r2.deleteObject(key).catch(()=>{});throw e;
 }
 return {state:'completed',documentId:String(row._id)};
}
module.exports={summary,issue,status,inspect,cancel,upload};
