'use strict';
const KEYS=['front_quality','back_quality','selfie_quality','face_match','anti_spoof','ocr','name_match','birth_match','document_authenticity','active_liveness'];
const VALUES=['pass','review','unavailable','not_checked'];
function publicAiReview(row){
 const ai=row.ai;
 if(!ai||ai.consentVersion!=='t14b-ai-v1')return null;
 const consentAt = ai.consentAt == null ? NaN : new Date(ai.consentAt).getTime();
 const now = Date.now();
 if(!Number.isFinite(consentAt)||consentAt>now||now-consentAt>=30*24*60*60*1000)return null;
 if(!['queued','processing','completed','unavailable'].includes(ai.state))return null;
 if(row.status!=='pending'&&['queued','processing'].includes(ai.state))return {state:'closed'};
 if(ai.state!=='completed')return {state:ai.state};
 if(ai.result?.version!=='t14b-ai-v1'||!KEYS.every(k=>VALUES.includes(ai.result?.checks?.[k])))return {state:'unavailable'};
 const checks=Object.fromEntries(KEYS.map(k=>[k,ai.result.checks[k]]));
 checks.document_authenticity=checks.active_liveness='not_checked';
 const expected=['front_quality','selfie_quality','face_match','anti_spoof','ocr','name_match','birth_match',...(row.evidenceVersion===2?['back_quality']:[])];
 const recommendation=expected.some(k=>['unavailable','not_checked'].includes(checks[k]))?'manual_review':expected.some(k=>checks[k]==='review')?'additional_review':'prechecks_passed';
 return {state:'completed',recommendation,checks,finishedAt:ai.finishedAt||null};
}
module.exports={publicAiReview};
