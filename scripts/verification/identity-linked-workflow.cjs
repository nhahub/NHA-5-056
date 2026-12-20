'use strict';
// Production capture/submission/worker code with in-memory DB, sharp and storage
// doubles. HTTP inference remains real. Never load live DB/queue connections.
const assert=require('node:assert/strict');
const Module=require('node:module');const path=require('node:path');const fs=require('node:fs');const crypto=require('node:crypto');
const root=path.resolve(__dirname,'../../apps/client/api/src');
function load(relative,stubs,extra=''){
 const f=path.join(root,relative),m=new Module(f,module);m.filename=f;m.paths=Module._nodeModulePaths(path.dirname(f));const original=m.require.bind(m);m.require=n=>Object.hasOwn(stubs,n)?stubs[n]:original(n);m._compile(fs.readFileSync(f,'utf8')+extra,f);return m.exports;
}
const hash=b=>crypto.createHash('sha256').update(b).digest('hex');
async function linkedWorkflow({front,selfie,endpoint,secret,consent=true,storageFault=false,closeBeforeInference=false}){
 const userId='1'.repeat(24),frontId='2'.repeat(24),selfieId='3'.repeat(24),submissionId='4'.repeat(24);
 const session={withTransaction:async fn=>fn(),endSession:async()=>{}};
 let capture,row,profileState='none',job,claims=0,aiWrites=0,downloads=0;
 const q=value=>({session(s){assert.equal(s,session);return this;},lean:async()=>value,then(a,b){return Promise.resolve(value).then(a,b);}});
 const docs=new Map(),objects=new Map();
 function store(id,type,bytes,cap){const key='private/'+id;objects.set(key,bytes);docs.set(id,{_id:id,documentType:type,mimeType:'image/png',storageProvider:'r2',storageKey:key,evidenceSha256:hash(bytes),captureSessionId:cap});}
 store(frontId,'national_id_front',front);
 const Capture={findById:id=>q(id===userId?capture:null),findOne:f=>q(f._id===userId&&f.captureId===capture?.captureId?capture:null),updateOne:async(f,u,o)=>{assert.equal(o.session,session);if(f._id!==userId||f.captureId&&f.captureId!==capture?.captureId||f.state&&f.state!==capture?.state)return {matchedCount:0};capture={...capture,...u.$set};return {matchedCount:1};}};
 const service=load('services/patientCapture.service.js',{'../models/PatientCaptureSession':Capture,'./patientIdentityMutation.service':{withPatientDraft:async(id,fn)=>{assert.equal(id,userId);return fn(session);}},'./document.service':{saveUserDocumentToR2:async(u,o)=>{await o.beforePersist(session);store(selfieId,'profile_photo',o.file.buffer,o.captureSessionId);await o.afterPersist({_id:selfieId},session);return {_id:selfieId};}},sharp:()=>({metadata:async()=>({format:'jpeg',width:640,height:480}),rotate(){return this;},resize(){return this;},jpeg(){return this;},toBuffer:async()=>selfie})});
 const profile={_id:userId,userId,fullName:'Synthetic Test',dateOfBirth:new Date('1990-01-01'),gender:'male',location:{governorate:'cairo',city:'synthetic'}};
 const submit=load('services/patientVerificationSubmission.service.js',{mongoose:{startSession:async()=>session},'../models/PatientProfile':{findOne:f=>q({...profile,identityStatus:profileState}),updateOne:async(f,u)=>{profileState=u.$set.identityStatus;return {matchedCount:1};}},'../models/PatientVerification':{exists:f=>q(f.status==='pending'&&Boolean(row)),create:async([r])=>{row={...r,_id:submissionId};return [row];}},'../models/UserDocument':{UserDocument:{findOne:f=>q(f.userId===userId?docs.get(f._id):null)}}});
 const issued=await service.issue(userId);await assert.rejects(service.inspect('foreign',issued),{code:'CAPTURE_UNAVAILABLE'});
 const captured=await service.upload({_id:userId,role:'patient'},issued,{mimetype:'image/jpeg',buffer:selfie});assert.equal(captured.documentId,selfieId);
 await assert.rejects(service.upload({_id:userId,role:'patient'},issued,{mimetype:'image/jpeg',buffer:selfie}),{code:'CAPTURE_UNAVAILABLE'});
 const result=await submit.submitPatientVerification(userId,{idDocumentId:frontId,selfieDocumentId:selfieId,aiConsent:consent});assert.equal(result.status,'pending');assert.equal(profileState,'pending');assert.equal(row.selfieSha256,hash(selfie));assert.equal(row.selfieDocumentId,selfieId);
 const contract=require(path.join(root,'verification-ai/contract'));const recovery=require(path.join(root,'verification-ai/recovery'));
 const admin=require(path.resolve(root,'../../../admin/api/src/services/patientAiReview.js'));
 const eligible=require(path.join(root,'services/patientVerificationPolicy')).evaluatePatientEligibility;
 assert.equal(eligible({...profile,identityStatus:profileState}).bookingEligible,false);
 if(!consent){assert.equal(row.ai,undefined);assert.equal(admin.publicAiReview(row),null);return {state:'no-consent',downloads};}
 await recovery.deliver({getJobCounts:async()=>({wait:0}),add:async(n,d)=>{job=d;}},[{kind:'patient',find:async()=>[{_id:row._id}]}]);assert.deepEqual(job,{id:submissionId,kind:'patient'});
 const matches=f=>row.status==='pending'&&row.ai?.lease===f['ai.lease']&&row.ai.state==='processing';
 function apply(update){for(const [k,v] of Object.entries(update.$set||{}))row.ai[k.slice(3)]=v;for(const k of Object.keys(update.$unset||{}))delete row.ai[k.slice(3)];}
 const Model={findOneAndUpdate:(f,u)=>{assert.equal(f._id,submissionId);if(row.ai.state!=='queued'||row.status!=='pending')return q(null);claims++;apply(u);row.ai.attempts++;return q(structuredClone(row));},exists:async f=>{if(closeBeforeInference){row.status='verified';return false;}return matches(f);},updateOne:async(f,u)=>{const ok=matches(f);if(ok){apply(u);aiWrites++;}return {matchedCount:ok?1:0};}};
 const evidence=require(path.join(root,'verification-ai/evidence'));
 const worker=load('verification-ai/worker.js',{dotenv:{config(){}},mongoose:{},bullmq:{},ioredis:{},'../models/PatientVerification':Model,'../models/ProviderIdentityCheck':{},'./providerPolicy':{enabled:()=>false},'./providerEvidence':{},'../services/r2.service':{createDownloadUrl:async()=> 'https://storage.invalid/fixture'},'./evidence':{downloadEvidence:async(k,d,o)=>{downloads++;return evidence.downloadEvidence(k,d,{...o,fetchImpl:async()=>new Response(storageFault?Buffer.from('wrong'):objects.get(k))});}},'../document-ai/background':{},'../config/operationalHealth':{}},'\nmodule.exports={processRow};');
 await worker.processRow(job.id,{endpoint:new URL('/v1/identity',endpoint),secret},job.kind);
 assert.equal(claims,1);
 if(closeBeforeInference){assert.equal(aiWrites,0);assert.equal(admin.publicAiReview(row).state,'closed');return {state:'closed',downloads};}
 if(storageFault){assert.equal(row.ai.state,'queued');assert.equal(row.ai.result,undefined);assert.equal(downloads,1);return {state:'retry',downloads};}
 assert.equal(row.ai.state,'completed');assert.equal(row.ai.result.version,contract.VERSION);assert.equal(row.ai.result.recommendation,'manual_review');const view=admin.publicAiReview(row);assert.equal(view.state,'completed');assert.equal(view.checks.selfie_quality,'pass');assert.equal(view.checks.face_match,'not_checked');assert.equal(view.checks.active_liveness,'not_checked');assert.equal(view.lease,undefined);assert.equal(row.status,'pending');assert.equal(eligible({...profile,identityStatus:profileState}).bookingEligible,false);
 await worker.processRow(job.id,{endpoint:new URL('/v1/identity',endpoint),secret},job.kind);assert.equal(claims,1);
 return {state:'completed',downloads};
}
module.exports={linkedWorkflow};
