const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),Module=require('node:module');
function load(file,overrides){const full=path.resolve(__dirname,'../src',file);const m=new Module(full,module);m.filename=full;m.paths=Module._nodeModulePaths(path.dirname(full));const req=m.require.bind(m);m.require=n=>Object.hasOwn(overrides,n)?overrides[n]:req(n);m._compile(fs.readFileSync(full,'utf8'),full);return m.exports;}
const future=new Date(Date.now()+86400000);const past=new Date(Date.now()-86400000);
function harness({requirements=[],status=null,approved=false,failBridge=false,loseRace=false,profile=true}={}){
 let app=status?{_id:'app',providerId:'p',status}:null, transitions=0, bridge=0, audit=0;const session={};
 const service=load('services/providerApplication.service.js',{
 '../models/ProviderProfile':{}, './providerEvidenceMutation.service':{lockProviderEvidence:async(uid,s)=>{assert.equal(uid,'u');assert.equal(s,session);if(!profile)throw Object.assign(Error('missing'),{statusCode:404});return {_id:'p',fullName:'Test Provider',professionId:'profession',isApproved:approved};},transaction:async fn=>{const before=app;const t=transitions,a=audit;try{return await fn(session);}catch(e){app=before;transitions=t;audit=a;throw e;}}},
 '../models/ProviderApplication':{findOne:q=>({session:async s=>{assert.equal(s,session);return app&&q.status?.$in?.includes(app.status)?app:null;}}),findOneAndUpdate:async(q,u,o)=>{assert.equal(o.session,session);assert.equal(q.providerId,'p');if(u.$setOnInsert){if(!app)app={_id:'app',...u.$setOnInsert};return app;}assert.deepEqual(q.status.$in,['draft','rejected']);if(loseRace||!q.status.$in.includes(app.status))return null;transitions++;app={...app,...u.$set};return app;}},
 '../models/ProviderVerification':{ProviderVerification:{findOneAndUpdate:async()=>{}}},'../models/DocumentAuditLog':{DocumentAuditLog:{create:async()=>{audit++;}}},
 './notification.service':{sendNotification:async n=>assert.equal(n.userId,'u')},'./staffNotification.service':{notifyStaff:async n=>assert.equal(n.permission,'providers')},
 './document.service':{getRequiredDocumentsStatus:async (user,s)=>{assert.equal(s,session);assert.deepEqual(user,{_id:'u',role:'provider'});return requirements;}},
 './providerDocument.service':{syncProviderDocuments:async (q,s)=>{assert.equal(s,session);assert.deepEqual(q,{providerId:'p',applicationId:'app',userId:'u'});bridge++;return {failed:failBridge?[{}]:[],reviewRevision:0};}}
 });return {service, submit:(overrides={})=>service.createProviderApplication({userId:'u',licenseNumber:'LIC-1',licenseExpiry:future,...overrides}), state:()=>({app,transitions,bridge,audit})};
}
const req=(status,extra={})=>({documentType:'license',required:true,scope:'provider_type',status,documentId:status==='missing'?null:'doc',...extra});
test('draft and rejected applications reuse the same record; pending docs can be submitted',async()=>{for(const status of [null,'draft','rejected']){const h=harness({status,requirements:[req('pending_review')]});const a=await h.submit();assert.equal(a._id,'app');assert.equal(a.status,'submitted');assert.equal(a.professionId,'profession');assert.equal(h.state().transitions,1);assert.equal(h.state().bridge,1);await assert.rejects(h.submit(),{statusCode:409});}});
test('general readiness ignores service scoped requirements and permits no configured mandatory docs',async()=>{const h=harness({requirements:[req('missing',{scope:'service'})]});assert.equal((await h.submit()).status,'submitted');});
test('missing, rejected and expired required docs block before writes',async()=>{for(const r of [req('missing'),req('rejected'),req('approved',{expiresAt:past}),req('approved',{expiryRequired:true}),req('approved',{documents:[{expiresAt:future},{expiresAt:past}]})]){const h=harness({requirements:[r]});await assert.rejects(h.submit(),{statusCode:400});assert.equal(h.state().transitions,0);assert.equal(h.state().bridge,0);}});
test('invalid license, missing profile, approved provider and active application are rejected',async()=>{for(const o of [{licenseNumber:123},{licenseNumber:' '},{licenseNumber:'DRAFT_PENDING'},{licenseExpiry:past},{licenseExpiry:'invalid'}])await assert.rejects(harness().submit(o),{statusCode:400});await assert.rejects(harness({profile:false}).submit(),{statusCode:404});await assert.rejects(harness({approved:true}).submit(),{statusCode:409});await assert.rejects(harness({status:'interview_required'}).submit(),{statusCode:409});});
test('bridge failure does not submit; compare-and-set conflict does not report success',async()=>{const h=harness({failBridge:true});await assert.rejects(h.submit(),{statusCode:503});assert.equal(h.state().app,null);assert.equal(h.state().audit,0);const race=harness({loseRace:true});await assert.rejects(race.submit(),{statusCode:409});assert.equal(race.state().audit,0);});
function chain(value){return {sort(){return this},select(){return this},session(){return this},lean:async()=>value,then(a,b){return Promise.resolve(value).then(a,b)}};}
function docsHarness({decisions=[],docs=[],ruleList=[]}={}){
 let created=0;const service=load('services/document.service.js',{
 '../models/UserDocument':{UserDocument:{find:q=>{assert.equal(q.serviceAccessId,null);assert.equal(q.serviceCatalogId,null);return chain(docs);},findOne:q=>chain(docs.find(d=>d.userId===q.userId&&(q._id?d._id===q._id:q.documentType?.$in?.includes(d.documentType)&&d.isActiveVersion!==false))||null),create:async()=>{created++;throw Error('unexpected write');}}},
 '../models/DocumentAuditLog':{DocumentAuditLog:{}},'../models/ProviderProfile':{},'../models/ProviderApplication':{findOne:()=>chain(null)},'./providerEvidenceMutation.service':{lockProviderEvidence:async()=>({_id:'p'}),transaction:fn=>fn({})},'../models/PatientProfile':{},'../models/PatientVerification':{},'./providerDocument.service':{mapDocumentType:type=>type},'./r2.service':{},'../config/r2':{},'../config/documentRequirements':{},'../models/ProviderDocument':{find:()=>chain(decisions),findById:id=>chain(decisions.find(d=>d._id===id)||null),exists:q=>chain(decisions.find(d=>d._id===q._id)||null)},'./documentRules.service':{getProviderDocumentRules:async()=>ruleList,fileProblem:()=>null}
 });return {service,created:()=>created};
}
test('shared Admin decision overrides local pending status and multi-file rejection is preserved',async()=>{const h=docsHarness({ruleList:[{type:'license',required:true}],docs:[{_id:'one',documentType:'license',status:'pending_review'},{_id:'two',documentType:'license',status:'pending_review'}],decisions:[{_id:'one',status:'accepted'},{_id:'two',status:'replacement_required',rejectionReason:'Replace this document'}]});const [r]=await h.service.getRequiredDocumentsStatus({_id:'u',role:'provider'});assert.equal(r.status,'rejected');assert.equal(r.documents[0].status,'approved');assert.equal(r.documents[1].status,'rejected');assert.equal(r.documents[1].rejectionReason,'Replace this document');assert.equal(r.documents[0].canDelete,false);});
test('approved shared document cannot be deleted or replaced even if local status is pending',async()=>{const h=docsHarness({docs:[{_id:'one',userId:'u',documentType:'license',status:'pending_review'}],decisions:[{_id:'one',status:'approved'}]});await assert.rejects(h.service.deleteUserDocument('one','u','provider'),{statusCode:409});await assert.rejects(h.service.persistUserDocument({_id:'u',role:'provider'},{matchedRule:{documentType:'license'},fileMeta:{originalFileName:'a.pdf',fileSize:10},replaceDocumentId:'one'}),{code:'DOCUMENT_APPROVED'});assert.equal(h.created(),0);});
test('explicit replacement is ownership scoped, invalid ids are not silently inserted',async()=>{const h=docsHarness();await assert.rejects(h.service.persistUserDocument({_id:'u',role:'provider'},{matchedRule:{documentType:'license'},fileMeta:{originalFileName:'a.pdf',fileSize:10},replaceDocumentId:'other'}),{statusCode:404});assert.equal(h.created(),0);});
test('service-specific documents cannot be submitted as unscoped general uploads',async()=>{const h=docsHarness();await assert.rejects(h.service.persistUserDocument({_id:'u',role:'provider'},{matchedRule:{documentType:'license',scope:'service'},fileMeta:{originalFileName:'a.pdf',fileSize:10}}),{code:'INVALID_SCOPE'});});

function adminHarness({required=true,passed=false,docs=[],document,shared}={}) {
 const writes=[],audits=[],queries=[];
 const service=load('services/internalReview.service.js',{
 '../models/ProviderApplication':{},'../models/ProviderProfile':{},'../models/ProviderVerification':{ProviderVerification:{}},
 '../models/UserDocument':{UserDocument:{findById:async()=>document}},'../models/DocumentAuditLog':{DocumentAuditLog:{create:async a=>audits.push(a)}},
 './document.service':{getRequiredDocumentsStatus:async u=>{assert.deepEqual(u,{_id:'u',role:'provider'});return docs;},getDocumentFileForDownload:async(id,owner)=>{assert.equal(id,'doc');assert.equal(owner,'u');return {provider:'r2',url:'https://example.invalid/signed'};}},
 '../models/ProviderDocument':{findOne:async q=>{assert.equal(q.serviceAccessId,null);return shared;},updateOne:async(q,u)=>{writes.push({q,u});return {matchedCount:1};}},
 '../models/Profession':{findById:()=>chain({verification:{interviewRequired:required}})},'../models/Interview':{exists:async q=>{queries.push(q);return passed;}},
 '../models/Service':{},'../models/ServiceAuditLog':{},'../models/ExceptionalCancellationRequest':{},'../models/ServiceRequest':{}
 });
 return {service,writes,audits,queries};
}
const provider={_id:'p',userId:'u',professionId:'profession'},application={_id:'app',professionId:'profession',status:'under_review'};
test('Admin approval uses approved general requirements and the shared interview, never a practical exam',async()=>{
 const h=adminHarness({passed:true,docs:[req('approved'),req('missing',{scope:'service'})]});
 assert.equal((await h.service.validateProviderApprovalPrerequisites(provider,application)).isEligible,true);
 assert.deepEqual(h.queries,[{applicationId:'app',status:'completed',result:'passed'}]);
 const noInterview=adminHarness({required:false,docs:[req('approved')]});
 assert.equal((await noInterview.service.validateProviderApprovalPrerequisites(provider,application)).isEligible,true);assert.equal(noInterview.queries.length,0);
});
test('Admin approval rejects missing or pending docs, failed interview and non-submitted applications',async()=>{
 for(const docs of [[req('missing')],[req('pending_review')],[req('rejected')],[req('approved',{expiresAt:past})]]){
  const h=adminHarness({passed:true,docs});assert.equal((await h.service.validateProviderApprovalPrerequisites(provider,application)).isEligible,false);
 }
 const h=adminHarness({passed:false,docs:[req('approved')]});assert.equal((await h.service.validateProviderApprovalPrerequisites(provider,application)).isEligible,false);
 assert.equal((await h.service.validateProviderApprovalPrerequisites(provider,{...application,status:'draft'})).isEligible,false);
});
test('legacy general review service refuses all mutations; read-only download remains',async()=>{
 const doc={_id:'doc',userId:'u',status:'pending_review',isActiveVersion:true,save:async()=>{throw Error('unexpected write');}};
 const h=adminHarness({document:doc,shared:{_id:'doc',status:'pending',isActiveVersion:true}});
 for(const fn of ['reviewDocument','updateVerificationStage','decideProviderApplication']) await assert.rejects(h.service[fn]({documentId:'doc',decision:'approve'}),{statusCode:410,code:'GENERAL_REVIEW_RETIRED'});
 assert.equal(h.writes.length,0);assert.equal(h.audits.length,0);assert.equal((await h.service.getDocumentFileForAdmin('doc')).provider,'r2');
});
test('general document bridge atomically inserts active evidence and supersedes old versions without touching review fields',async()=>{
 const writes=[],session={};let revision=0;const existing=[{_id:'old',userDocumentId:'old',status:'rejected',isActiveVersion:true}];
 const q=v=>({session(s){assert.equal(s,session);return this},lean:async()=>v,select(){return this},then(a,b){return Promise.resolve(v).then(a,b)}});
 const service=load('services/providerDocument.service.js',{
 'mongoose':{connection:{transaction:async fn=>fn(session)}},
 '../models/ProviderApplication':{updateOne:async(q,u,o)=>{assert.equal(o.session,session);revision+=u.$inc.reviewRevision;return {matchedCount:1}},findOne:()=>q({reviewRevision:revision})},
 '../models/ProviderDocument':{find:()=>q(existing),create:async(rows,o)=>{assert.equal(o.session,session);writes.push({create:rows[0]});return rows},updateOne:async(filter,u,o)=>{assert.equal(o.session,session);writes.push({filter,u});return {matchedCount:1}}},
 '../models/UserDocument':{UserDocument:{find:filter=>{assert.deepEqual(filter,{userId:'u',isActiveVersion:true,serviceAccessId:null,serviceCatalogId:null});return q([{_id:'new',documentType:'license',storageProvider:'r2',storageKey:'opaque-key',originalFileName:'test.pdf',status:'pending_review',version:2,previousDocumentId:'old'},{_id:'svc',documentType:'service_only',storageProvider:'r2',storageKey:'other',originalFileName:'test.pdf'}]);},findOne:filter=>{assert.equal(filter._id,'old');return q({isActiveVersion:false})}}},
 '../utils/localFileUrl':{localFileUrl:()=>null},'./documentRules.service':{getProviderDocumentRules:async()=>[{type:'license',scope:'provider_type'},{type:'service_only',scope:'service'}]}
 });
 const result=await service.syncProviderDocuments({providerId:'p',applicationId:'app',userId:'u'});
 assert.equal(result.failed.length,0);assert.equal(result.reviewRevision,1);assert.equal(writes.length,2);assert.equal(writes[0].create._id,'new');assert.equal(writes[0].create.applicationId,'app');assert.equal(writes[0].create.status,'pending');assert.equal(writes[1].filter._id,'old');assert.deepEqual(writes[1].u.$set,{isActiveVersion:false});
});
test('Admin service authentication requires configured credentials and rejects replay',()=>{
 const crypto=require('node:crypto');const {verifyInternalService}=require('../src/middleware/internalAuth.middleware');
 const names=['INTERNAL_SERVICE_SECRET','ADMIN_SERVICE_SECRET','INTERNAL_API_KEY','NODE_ENV','ALLOW_INSECURE_INTERNAL_API_KEY'];
 const saved=Object.fromEntries(names.map(n=>[n,process.env[n]]));
 const invoke=headers=>{let status=200,allowed=false;const req={headers,method:'GET',originalUrl:'/api/internal/reviews/applications',body:{}};const res={status(n){status=n;return this},json(){return this}};verifyInternalService(req,res,()=>{allowed=true});return {status,allowed};};
 try{
  names.forEach(n=>delete process.env[n]);
  assert.equal(invoke({'x-admin-id':'reviewer','x-internal-api-key':'default_internal_api_key_change_in_production'}).allowed,false);
  assert.equal(invoke({'x-admin-id':'reviewer','x-internal-signature':'x','x-internal-timestamp':String(Date.now())}).status,503);
  process.env.INTERNAL_SERVICE_SECRET='isolated-test-secret-not-a-deployment-value';process.env.NODE_ENV='development';
  const ts=String(Date.now()),nonce=crypto.randomUUID(),caller='admin-backend',admin='reviewer';
  const sig=crypto.createHmac('sha256',process.env.INTERNAL_SERVICE_SECRET).update(`GET:/api/internal/reviews/applications:${ts}:${nonce}:${caller}:${admin}:`).digest('hex');
  const headers={'x-admin-id':admin,'x-internal-signature':sig,'x-internal-timestamp':ts,'x-internal-nonce':nonce,'x-internal-caller':caller};
  assert.equal(invoke(headers).allowed,true);assert.equal(invoke(headers).status,401);
  process.env.NODE_ENV='production';process.env.INTERNAL_API_KEY='isolated-test-key';process.env.ALLOW_INSECURE_INTERNAL_API_KEY='false';assert.equal(invoke({'x-admin-id':admin,'x-internal-api-key':process.env.INTERNAL_API_KEY}).status,403);
 }finally{for(const n of names){if(saved[n]===undefined)delete process.env[n];else process.env[n]=saved[n];}}
});
test('T14D missing-only batch refuses an occupied or changed slot without replacing it',async()=>{
 const h=docsHarness({docs:[{_id:'one',userId:'u',documentType:'license',status:'pending_review'}]});
 await assert.rejects(h.service.persistUserDocument({_id:'u',role:'provider'},{matchedRule:{documentType:'license',status:'missing'},fileMeta:{originalFileName:'a.pdf',fileSize:10},missingOnly:true}),{code:'DOCUMENT_SLOT_CHANGED'});
 assert.equal(h.created(),0);
 const h2=docsHarness();await assert.rejects(h2.service.persistUserDocument({_id:'u',role:'provider'},{matchedRule:{documentType:'license',status:'pending_review'},fileMeta:{originalFileName:'a.pdf',fileSize:10},missingOnly:true}),{code:'DOCUMENT_SLOT_CHANGED'});assert.equal(h2.created(),0);
});
