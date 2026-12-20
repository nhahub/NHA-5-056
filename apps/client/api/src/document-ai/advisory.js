'use strict';
// Advisory only. The document version is the identity of a job, never a mutable slot.
const {createHash}=require('node:crypto');
const preflight=require('./preflight');
const VERSION='t14d-doc-v2';
const MAX_AGE=24*60*60*1000, RETENTION=30*24*60*60*1000, LEASE=10*60*1000, ATTEMPTS=3;
const enabled=()=>preflight.enabled()&&process.env.PROVIDER_DOCUMENT_BACKGROUND_ENABLED==='true';
const serviceEnabled=()=>enabled()&&process.env.SERVICE_DOCUMENT_AI_ENABLED==='true';
const digest=value=>createHash('sha256').update(value).digest('hex');
const candidatesFor=rules=>preflight.candidatesFor(rules.map(r=>({...r,status:'missing'})));
const rulesHash=rules=>digest(JSON.stringify(rules.filter(r=>r.scope==='provider_type').map(r=>({key:r.documentType,label:r.label,labelAr:r.labelAr,description:r.description,required:r.required,expiryRequired:r.expiryRequired,formats:r.acceptedFormats,maxSizeMb:r.maxSizeMb})).sort((a,b)=>String(a.key).localeCompare(String(b.key)))));
const values=['pass','review','unavailable','not_checked'];
function sanitize(raw,candidates,expected){
 if(raw?.version!==VERSION||!values.includes(raw.quality)||!values.includes(raw.ocr)||!values.includes(raw.nameMatch))throw Error('Invalid advisory response');
 const suggestedKey=raw.ocr==='pass'&&['pass','not_checked'].includes(raw.quality)&&candidates.some(c=>c.key===raw.suggestedKey)?raw.suggestedKey:null;
 return {version:VERSION,quality:raw.quality,ocr:raw.ocr,nameMatch:raw.nameMatch,suggestedKey,classification:suggestedKey?(suggestedKey===expected?'pass':'review'):'not_checked',authenticity:'not_checked'};
}
function due(now){return {expiresAt:{$gt:now},consentAt:{$gt:new Date(now.getTime()-MAX_AGE),$lte:now},$or:[{state:'queued',nextAttemptAt:{$lte:now}},{state:'processing',leaseUntil:{$lte:now}}]};}
function eligible(doc, scoped=false){return doc?.isActiveVersion===true&&doc.storageProvider==='r2'&&(scoped?!!doc.serviceCatalogId:!doc.serviceAccessId&&!doc.serviceCatalogId)&&['pending','pending_review','resubmitted_pending_review'].includes(doc.status)&&/^[a-f0-9]{64}$/.test(doc.evidenceSha256||'')&&['image/jpeg','image/png','image/webp','application/pdf'].includes(doc.mimeType)&&doc.fileSize>0&&doc.fileSize<=5*1024*1024;}
function retry(attempts,now=new Date()){return attempts>=ATTEMPTS?{state:'unavailable',finishedAt:now}:{state:'queued',nextAttemptAt:new Date(now.getTime()+30000*attempts)};}
module.exports={VERSION,MAX_AGE,RETENTION,LEASE,ATTEMPTS,enabled,serviceEnabled,digest,candidatesFor,rulesHash,sanitize,due,eligible,retry};
