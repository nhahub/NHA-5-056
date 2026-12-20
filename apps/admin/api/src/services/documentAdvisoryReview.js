'use strict';
// Read-only, advisory projection. Never participates in an approval decision.
const { createHash } = require('node:crypto');
const VERSION = 't14d-doc-v2';
const ACTIVE = ['submitted', 'under_review', 'interview_required'];
const VALUES = new Set(['pass', 'review', 'unavailable', 'not_checked']);
const PENDING = ['pending', 'pending_review', 'resubmitted_pending_review'];
const same = (a,b) => a != null && b != null && String(a) === String(b);
const digest = value => createHash('sha256').update(value).digest('hex');
const validDate = value => value != null && Number.isFinite(new Date(value).getTime());
const enabled = () => process.env.PROVIDER_DOCUMENT_ADVISORY_REVIEW_ENABLED === 'true';
// Exact T14D.2 configured-rule fingerprint contract. Legacy defaults have different descriptions
// in the Client config; fail safely to manual review rather than displaying unvalidated results.
function ruleSnapshot(profession) {
  if (!Array.isArray(profession?.documentRequirements) || !profession.documentRequirements.length) return null;
  const rules = profession.documentRequirements.map(r => ({
    key:r.key, label:r.nameEn || r.nameAr || r.key, labelAr:r.nameAr || r.nameEn || r.key,
    description:r.description || null, required:r.required !== false, expiryRequired:r.expiryRequired === true,
    formats:r.acceptedFormats?.length ? r.acceptedFormats : ['pdf','jpg','jpeg','png'], maxSizeMb:r.maxSizeMb || 5,
  })).sort((a,b)=>String(a.key).localeCompare(String(b.key)));
  return { hash:digest(JSON.stringify(rules)), keys:new Set(rules.map(r=>r.key)) };
}
function project(row, doc, shared, application, profile, snapshot, now = Date.now()) {
  if (!row) return null;
  const userId = profile?.userId?._id || profile?.userId;
  if (!validDate(row.expiresAt) || new Date(row.expiresAt).getTime() <= now || !validDate(row.consentAt) || new Date(row.consentAt).getTime() > now) return null;
  if (!same(row.userId,userId) || !same(doc?.userId,userId) || !same(row._id,doc?._id) || !same(shared?._id,doc?._id) || !same(shared.applicationId,application._id) || !same(shared.providerId,profile._id)) return null;
  if (profile.isApproved || !ACTIVE.includes(application.status) || !same(application.professionId,profile.professionId) || !same(application.providerId?._id || application.providerId,profile._id) || shared.serviceAccessId || doc.serviceAccessId || doc.serviceCatalogId || shared.isActiveVersion === false || doc.isActiveVersion !== true || !PENDING.includes(shared.status) || !PENDING.includes(doc.status)) return null;
  if (!snapshot || row.ruleHash !== snapshot.hash || row.nameHash !== digest(profile.fullName || '') || !snapshot.keys.has(doc.documentType) || shared.requirementKey !== doc.documentType || !/^[a-f0-9]{64}$/.test(doc.evidenceSha256 || '') || row.evidenceSha256 !== doc.evidenceSha256 || doc.storageProvider !== 'r2' || typeof doc.storageKey !== 'string' || !doc.storageKey.startsWith(`documents/providers/${userId}/${doc.documentType.slice(0,40)}/`) || shared.fileUrl !== doc.storageKey || (shared.userDocumentId && !same(shared.userDocumentId,doc._id))) return { state:'stale' };
  return projectResult(row,doc,snapshot,now);
}
function projectResult(row,doc,snapshot,now) {
  if (['queued','processing'].includes(row.state)) return { state:now-new Date(row.consentAt).getTime() >= 86400000 ? 'unavailable' : row.state };
  if (row.state === 'stale') return { state:'stale' };
  if (row.state !== 'completed') return { state:'unavailable' };
  const result = row.result;
  if (result?.version !== VERSION || !['quality','ocr','nameMatch','classification'].every(k=>VALUES.has(result[k]))) return { state:'unavailable' };
  const suggestedKey = result.ocr === 'pass' && ['pass','not_checked'].includes(result.quality) && snapshot.keys.has(result.suggestedKey) ? result.suggestedKey : null;
  return {state:'completed', checks:{quality:result.quality,ocr:result.ocr,nameMatch:result.nameMatch,classification:suggestedKey ? (suggestedKey===doc.documentType?'pass':'review'):'not_checked',authenticity:'not_checked'},suggestedKey,finishedAt:validDate(row.finishedAt)?new Date(row.finishedAt).toISOString():null};
}
async function loadDocumentAdvisories(application, profile, profession, documents) {
  const out = new Map();
  if (!enabled() || !ACTIVE.includes(application.status) || !profile?._id || profile.isApproved || !same(application.professionId,profile.professionId)) return out;
  const userId = profile.userId?._id || profile.userId;
  if (!userId) return out;
  const current = documents.filter(d => d.isActiveVersion !== false && PENDING.includes(d.status) && !d.serviceAccessId);
  // Bound the read; unusual legacy applications still work through the existing manual path.
  if (!current.length || current.length > 100) return out;
  const ids = current.map(d=>d._id);
  const mongoose = require('mongoose');
  const db = mongoose.connection;
  const [rows, evidence] = await Promise.all([
    db.collection('documentadvisories').find({_id:{$in:ids},userId,expiresAt:{$gt:new Date()}},{projection:{userId:1,evidenceSha256:1,ruleHash:1,nameHash:1,consentAt:1,expiresAt:1,state:1,result:1,finishedAt:1}}).maxTimeMS(2000).toArray(),
    db.collection('User_Documents').find({_id:{$in:ids},userId,isActiveVersion:true,serviceAccessId:null,serviceCatalogId:null},{projection:{userId:1,documentType:1,isActiveVersion:1,serviceAccessId:1,serviceCatalogId:1,status:1,evidenceSha256:1,storageProvider:1,storageKey:1}}).maxTimeMS(2000).toArray(),
  ]);
  const byId = new Map(rows.map(r=>[String(r._id),r]));
  const evidenceById = new Map(evidence.map(r=>[String(r._id),r]));
  const snapshot = same(profession?._id,profile.professionId) ? ruleSnapshot(profession) : null;
  for (const shared of current) {
    const id=String(shared._id);
    const result=project(byId.get(id),evidenceById.get(id),shared,application,profile,snapshot);
    if(result) out.set(id,result);
  }
  return out;
}
module.exports={enabled,ruleSnapshot,project,projectResult,loadDocumentAdvisories};
