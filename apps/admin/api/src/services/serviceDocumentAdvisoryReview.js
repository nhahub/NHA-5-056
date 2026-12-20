'use strict';
const {createHash}=require('node:crypto');
const {ruleSnapshot,projectResult}=require('./documentAdvisoryReview');
const enabled=()=>process.env.SERVICE_DOCUMENT_ADVISORY_REVIEW_ENABLED==='true';
const same=(a,b)=>a!=null&&b!=null&&String(a)===String(b);
const OPEN=['new','submitted','under_review','action_required','resubmitted_pending_review','requirements_incomplete','requested'];
const PENDING=['pending','pending_review','resubmitted_pending_review'];
const digest=v=>createHash('sha256').update(v).digest('hex');
const validDate=v=>v!=null&&Number.isFinite(new Date(v).getTime());
const snapshotOf=catalog=>ruleSnapshot({documentRequirements:catalog?.requirementsDetail?.documents});
function allowed(access,profile,catalog){return Boolean(profile?.isApproved===true&&profile.userId&&same(access?.providerId,profile._id)&&OPEN.includes(access.status)&&same(access.catalogId,catalog?._id)&&(catalog.professionIds||[]).some(p=>same(p,profile.professionId)));}
function project(row,doc,shared,access,profile,catalog,snapshot,now=Date.now()){
 if(!row||!doc||!shared||!allowed(access,profile,catalog))return null;
 if(!validDate(row.expiresAt)||new Date(row.expiresAt).getTime()<=now||!validDate(row.consentAt)||new Date(row.consentAt).getTime()>now)return null;
 if(!same(row.userId,profile.userId)||!same(doc.userId,profile.userId)||!same(row._id,doc._id)||!same(shared.userDocumentId,doc._id)||!same(shared.providerId,profile._id)||!same(shared.serviceAccessId,access._id)||!same(doc.serviceAccessId,access._id)||!same(doc.serviceCatalogId,catalog._id)||!same(row.serviceCatalogId,catalog._id)||(row.serviceAccessId&&!same(row.serviceAccessId,access._id))||shared.isActiveVersion!==true||doc.isActiveVersion!==true||!PENDING.includes(shared.status)||!PENDING.includes(doc.status))return null;
 if(!snapshot||row.ruleHash!==snapshot.hash||row.nameHash!==digest(profile.fullName||'')||!snapshot.keys.has(doc.documentType)||shared.requirementKey!==doc.documentType||! /^[a-f0-9]{64}$/.test(doc.evidenceSha256||'')||row.evidenceSha256!==doc.evidenceSha256||doc.storageProvider!=='r2'||typeof doc.storageKey!=='string'||!doc.storageKey.startsWith(`documents/providers/${doc.userId}/${doc.documentType.slice(0,40)}/`)||shared.fileUrl!==doc.storageKey)return {state:'stale'};
 if((doc.expiresAt&&new Date(doc.expiresAt).getTime()<=now)||(shared.expiresAt&&new Date(shared.expiresAt).getTime()<=now))return {state:'stale'};
 return projectResult(row,doc,snapshot,now);
}
async function load(access,profile,catalog,documents){
 const out=new Map();if(!enabled()||!allowed(access,profile,catalog))return out;
 const current=documents.filter(d=>d.userDocumentId&&d.isActiveVersion===true&&PENDING.includes(d.status)&&same(d.serviceAccessId,access._id)&&same(d.providerId,profile._id));
 if(!current.length||current.length>100)return out;
 const ids=current.map(d=>d.userDocumentId), userId=profile.userId;
 const db=require('mongoose').connection;
 const [rows,evidence]=await Promise.all([
  db.collection('documentadvisories').find({_id:{$in:ids},userId,serviceCatalogId:catalog._id,expiresAt:{$gt:new Date()}},{projection:{userId:1,serviceCatalogId:1,serviceAccessId:1,evidenceSha256:1,ruleHash:1,nameHash:1,consentAt:1,expiresAt:1,state:1,result:1,finishedAt:1}}).maxTimeMS(2000).toArray(),
  db.collection('User_Documents').find({_id:{$in:ids},userId,serviceCatalogId:catalog._id,serviceAccessId:access._id,isActiveVersion:true},{projection:{userId:1,documentType:1,serviceCatalogId:1,serviceAccessId:1,isActiveVersion:1,status:1,evidenceSha256:1,storageProvider:1,storageKey:1,expiresAt:1}}).maxTimeMS(2000).toArray()
 ]);
 const rmap=new Map(rows.map(r=>[String(r._id),r])),emap=new Map(evidence.map(r=>[String(r._id),r])),snapshot=snapshotOf(catalog);
 for(const d of current){const key=String(d.userDocumentId),v=project(rmap.get(key),emap.get(key),d,access,profile,catalog,snapshot);if(v)out.set(String(d._id),v);}
 return out;
}
module.exports={enabled,snapshotOf,allowed,project,load};
