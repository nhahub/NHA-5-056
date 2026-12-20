'use strict';
const VERSION='t14d-doc-v1';
const {httpError}=require('../utils/httpError');
const enabled=()=>process.env.PROVIDER_DOCUMENT_AI_ENABLED==='true' && process.env.VERIFICATION_AI_ENABLED==='true';
const unavailable=()=>({version:VERSION,quality:'unavailable',ocr:'not_checked',suggestedKey:null});
// Reasons the AI service may give for a photo it cannot accept (fixed codes, no personal data).
const ISSUES=['too_small','too_dark','too_bright','blurry','glare','too_far','cut_off'];
const issuesOf=raw=>Array.isArray(raw?.issues)?[...new Set(raw.issues.filter(i=>ISSUES.includes(i)))]:[];
const IDENTITY_VERSION='t14d-doc-v2';
function candidatesFor(requirements){
 return requirements.filter(r=>r.scope==='provider_type'&&r.status==='missing'&&/^[a-z0-9][a-z0-9_]{1,59}$/.test(r.documentType)).slice(0,60).map(r=>({key:r.documentType,labels:[...new Set([r.label,r.labelAr].filter(s=>typeof s==='string'&&s.trim()).map(s=>s.trim().slice(0,200)))].slice(0,2)})).filter(r=>r.labels.length);
}
const VALUES=['pass','review','unavailable','not_checked'];
// Values the AI read from a document. Each one is optional and kept only in its exact shape;
// the person (or staff) confirms it before it is used anywhere.
const ISO_DAY=/^\d{4}-\d{2}-\d{2}$/;
const isDay=v=>typeof v==='string'&&ISO_DAY.test(v)&&new Date(`${v}T00:00:00Z`).toISOString().startsWith(v);
function fieldsOf(raw,kind){
 const f=raw?.fields;if(!f||typeof f!=='object'||Array.isArray(f))return null;
 const out={};
 if(kind==='national_id'){
  if(typeof f.nationalId==='string'&&/^[23]\d{13}$/.test(f.nationalId))out.nationalId=f.nationalId;
  if(isDay(f.birthDate))out.birthDate=f.birthDate;
  if(['male','female'].includes(f.gender))out.gender=f.gender;
  if(isDay(f.cardExpiresAt))out.cardExpiresAt=f.cardExpiresAt;
 }else{
  if(typeof f.documentNumber==='string'&&/^\d{3,20}(\/\d{2,4})?$/.test(f.documentNumber))out.documentNumber=f.documentNumber;
  if(isDay(f.expiresAt))out.expiresAt=f.expiresAt;
 }
 return Object.keys(out).length?out:null;
}
function sanitize(raw,candidates){
 if(raw?.version!==VERSION||!VALUES.includes(raw.quality)||!VALUES.includes(raw.ocr))return unavailable();
 const issues=raw.quality==='review'?issuesOf(raw):[];
 const fields=raw.quality==='pass'&&raw.ocr==='pass'?fieldsOf(raw,'document'):null;
 return {version:VERSION,quality:raw.quality,ocr:raw.ocr,suggestedKey:raw.quality==='pass'&&raw.ocr==='pass'&&candidates.some(c=>c.key===raw.suggestedKey)?raw.suggestedKey:null,...(issues.length?{issues}:{}),...(fields?{fields}:{})};
}
// /v1/document-advisory answers with its own version; reading it as v1 made every ID look "unavailable".
function sanitizeIdentity(raw){
 if(raw?.version!==IDENTITY_VERSION||!VALUES.includes(raw.quality)||!VALUES.includes(raw.ocr))return unavailable();
 const issues=raw.quality==='review'?issuesOf(raw):[];
 const fields=raw.quality==='pass'&&raw.ocr==='pass'?fieldsOf(raw,'national_id'):null;
 return {version:IDENTITY_VERSION,quality:raw.quality,ocr:raw.ocr,...(issues.length?{issues}:{}),...(fields?{fields}:{})};
}
// Only a clear, fixable finding stops an ID upload. AI off, busy or down -> staff review it as before.
function identityProblem(check){
 if(check?.quality==='review')return {reason:'photo',issues:Array.isArray(check.issues)?check.issues.filter(i=>ISSUES.includes(i)):[]};
 if(check?.ocr==='review')return {reason:'unreadable',issues:[]};
 return null;
}
function makeLimiter({max=12,windowMs=600000,capacity=5000}={}){
 const buckets=new Map();let active=false;
 return (req,res,next)=>{
  if(!enabled())return next(httpError(404,'Document assistance unavailable.','DOCUMENT_AI_DISABLED'));
  const now=Date.now(),id=String(req.user._id);
  for(const [k,v] of buckets)if(v.until<=now)buckets.delete(k);
  const old=buckets.get(id);
  if(active||(!old&&buckets.size>=capacity)||old?.count>=max)return next(httpError(429,'Document assistance busy. Continue manually or retry later.','DOCUMENT_AI_BUSY'));
  buckets.set(id,{count:(old?.count||0)+1,until:old?.until||now+windowMs});active=true;
  let finished=false;const release=()=>{if(!finished){finished=true;active=false;}};
  res.once('finish',release);res.once('close',release);next();
 };
}
const ai=require('../verification-ai/client');
const IMAGE_TYPES=['image/jpeg','image/png','image/webp'];

async function analyze(file,candidates,{fetchImpl=fetch}={}){
 if(!file||!IMAGE_TYPES.includes(file.mimetype)||!candidates.length)return unavailable();
 try{
  const raw=await ai.post('/v1/document',{image:file.buffer.toString('base64'),candidates,extract:'document'},{maxBytes:8192,fetchImpl});
  return sanitize(raw,candidates);
 }catch{return unavailable();}
}

async function analyzeIdentityDocument(file, documentType, fullName = '', {fetchImpl=fetch}={}){
 if(!file||!IMAGE_TYPES.includes(file.mimetype)||!documentType)return unavailable();
 try{
  const candidates=[{key:documentType,labels:[documentType==='national_id_back'?'National ID back':'National ID front',documentType==='national_id_back'?'ظهر بطاقة الرقم القومي':'وش بطاقة الرقم القومي']}];
  const raw=await ai.post('/v1/document-advisory',{image:file.buffer.toString('base64'),mimeType:file.mimetype,candidates,fullName,extract:'national_id'},{maxBytes:8192,fetchImpl});
  return sanitizeIdentity(raw);
 }catch{return unavailable();}
}

// A professional document (image or PDF) against the requirement slots it could be: photo problems, readable
// text, which slot it looks like, whether the person's name is on it, and the number / expiry read from it.
const NAME_VALUES=['pass','review','not_checked'];
function sanitizeAdvisory(raw,candidates){
 if(raw?.version!==IDENTITY_VERSION||!VALUES.includes(raw.quality)||!VALUES.includes(raw.ocr))return {...unavailable(),version:IDENTITY_VERSION,nameMatch:'not_checked'};
 const clean=raw.quality==='pass'&&raw.ocr==='pass';
 const issues=raw.quality==='review'?issuesOf(raw):[];
 const fields=clean?fieldsOf(raw,'document'):null;
 return {version:IDENTITY_VERSION,quality:raw.quality,ocr:raw.ocr,
  suggestedKey:raw.ocr==='pass'&&candidates.some(c=>c.key===raw.suggestedKey)?raw.suggestedKey:null,
  nameMatch:NAME_VALUES.includes(raw.nameMatch)?raw.nameMatch:'not_checked',
  ...(issues.length?{issues}:{}),...(fields?{fields}:{})};
}
const DOCUMENT_TYPES=[...IMAGE_TYPES,'application/pdf'];
async function analyzeDocument(file,{candidates,fullName=''},{fetchImpl=fetch}={}){
 if(!file||!DOCUMENT_TYPES.includes(file.mimetype)||!candidates?.length)return sanitizeAdvisory(null,[]);
 try{
  const raw=await ai.post('/v1/document-advisory',{image:file.buffer.toString('base64'),mimeType:file.mimetype,candidates,fullName:String(fullName||'').slice(0,300),extract:'document'},{maxBytes:8192,timeoutMs:150000,fetchImpl});
  return sanitizeAdvisory(raw,candidates);
 }catch{return sanitizeAdvisory(null,[]);}
}

module.exports={enabled,candidatesFor,sanitize,sanitizeIdentity,sanitizeAdvisory,fieldsOf,identityProblem,ISSUES,makeLimiter,analyze,analyzeIdentityDocument,analyzeDocument,unavailable};
