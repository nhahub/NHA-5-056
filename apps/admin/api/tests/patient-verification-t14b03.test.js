const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),Module=require('node:module');
function harness({legacy=false, changed=false, duplicate=false, wrongOwner=false, profileStatus='pending', loseWrite=false, missing=false, v2=false, backMissing=false, backDuplicate=false}={}) {
  const session={}, uid='u', pid='p', id='v'; let writes=0, audits=0;
  const row={_id:id,patientId:pid,patientUserId:uid,status:'pending',submittedAt:new Date(Date.now()-1000),idDocumentKey:'id',selfieKey:'selfie',...(!legacy?{evidenceVersion:1,idDocumentSha256:'a'.repeat(64),selfieSha256:'b'.repeat(64),identitySnapshot:{fullName:'Synthetic',dateOfBirth:'1990-01-01'}}:{})};
  if(missing)row.selfieKey=null;
  if(v2) Object.assign(row,{evidenceVersion:2,idDocumentId:'front-id',selfieDocumentId:'selfie-id',idBackDocumentId:'back-id',idBackDocumentKey:backMissing?null:'back',idBackDocumentSha256:(backDuplicate?'a':'c').repeat(64)});
  const profile={_id:pid,userId:wrongOwner?'other':uid,fullName:changed?'Other':'Synthetic',dateOfBirth:'1990-01-01',identityStatus:profileStatus};
  const query=v=>({select(){return this;},session(s){assert.equal(s,session);return this;},lean:async()=>v,then(a,b){return Promise.resolve(v).then(a,b);}});
  const file=path.resolve(__dirname,'../src/services/patientVerificationService.js'),m=new Module(file,module);m.filename=file;m.paths=Module._nodeModulePaths(path.dirname(file));const original=m.require.bind(m);
  const mocks={mongoose:{trusted:x=>x},'../models/patientVerificationModel':{findById:()=>query(row),exists:()=>query(duplicate),findOneAndUpdate:(q,u,o)=>{assert.equal(o.session,session);writes++;return query({...row,...u.$set,populate:async()=>{}});}},'../models/patientProfileModel':{findById:()=>query(profile),updateOne:async(q,u,o)=>{assert.equal(o.session,session);assert.equal(q.identityStatus,'pending');assert.equal(u.$inc.verificationRevision,1);writes++;return {matchedCount:loseWrite?0:1};}},'../models/userModel':{},'../utils/inTransaction':async fn=>{const before=writes;try{return await fn(session);}catch(e){writes=before;throw e;}},'./auditService':{record:async()=>audits++},'./notificationService':{notifyPatient:async()=>{},eventKey:()=>''},'../utils/patientSearch':{},'./r2.service':{},'../constants':{CHANGED_MEANWHILE:'Conflict'}};
  m.require=n=>Object.hasOwn(mocks,n)?mocks[n]:original(n);m._compile(fs.readFileSync(file,'utf8'),file);
  return {approve:()=>m.exports.approve({staff:{_id:'admin'}},id),reject:(keepSlots)=>m.exports.reject({staff:{_id:'admin'}},id,'Resubmit evidence',keepSlots),counts:()=>({writes,audits})};
}
test('new and legacy pending submissions remain reviewable by staff',async()=>{for(const legacy of [false,true]){const h=harness({legacy});assert.equal((await h.approve()).status,'verified');assert.deepEqual(h.counts(),{writes:2,audits:1});}});
test('stale, duplicate, foreign and changed identity cannot be approved',async()=>{for(const o of [{changed:true},{duplicate:true},{wrongOwner:true},{profileStatus:'verified'},{loseWrite:true}]){const h=harness(o);await assert.rejects(h.approve(),{statusCode:409});assert.deepEqual(h.counts(),{writes:0,audits:0});}});
test('missing evidence cannot approve, but staff may reject and allow resubmission',async()=>{const h=harness({missing:true});await assert.rejects(h.approve(),{statusCode:400});assert.equal((await h.reject()).status,'rejected');});

test('v2 requires complete distinct front, back and selfie evidence',async()=>{const h=harness({v2:true});assert.equal((await h.approve()).status,'verified');for(const opts of [{backMissing:true},{backDuplicate:true}]){const x=harness({v2:true,...opts});await assert.rejects(x.approve(),{statusCode:409});assert.deepEqual(x.counts(),{writes:0,audits:0});}});

test('detail exposes a signed back image for v2 only, with missing evidence visible to reviewer',async()=>{
  const file=path.resolve(__dirname,'../src/services/patientVerificationService.js'),m=new Module(file,module);m.filename=file;m.paths=Module._nodeModulePaths(path.dirname(file));const original=m.require.bind(m);
  let row={_id:'v',patientId:'p',status:'pending',evidenceVersion:2,idDocumentKey:'front.jpg',selfieKey:'selfie.jpg',idBackDocumentKey:'back.jpg',idBackDocumentSha256:'c'.repeat(64)};
  const query=v=>({populate(){return this;},select(){return this;},sort(){return this;},lean:async()=>v});
  const mocks={mongoose:{trusted:x=>x},'../models/patientVerificationModel':{findById:()=>query(row),find:()=>query([])},'../models/patientProfileModel':{findById:()=>query(null)},'../models/userModel':{},'../utils/inTransaction':{},'./auditService':{},'./notificationService':{},'../utils/patientSearch':{},'./r2.service':{resolveDocumentUrl:async key=>({url:'https://signed.example/'+key,expiresIn:60})},'../constants':{}};
  m.require=n=>Object.hasOwn(mocks,n)?mocks[n]:original(n);m._compile(fs.readFileSync(file,'utf8'),file);
  const {verification:v2}=await m.exports.detail('v');assert.equal(v2.backRequired,true);assert.equal(v2.idBackDocument.url,'https://signed.example/back.jpg');assert.equal(v2.idBackDocumentKey,undefined);assert.equal(v2.idBackDocumentSha256,undefined);
  row={...row,idBackDocumentKey:null};assert.equal((await m.exports.detail('v')).verification.idBackDocument.unavailable,'missing');
  row={...row,evidenceVersion:1};const {verification:v1}=await m.exports.detail('v');assert.equal(v1.backRequired,false);assert.equal(v1.idBackDocument,null);
});


test('reviewer may retain specific complete slots but cannot retain every slot or changed identity',async()=>{
  const before=process.env.PATIENT_SELECTIVE_RESUBMISSION_ENABLED;process.env.PATIENT_SELECTIVE_RESUBMISSION_ENABLED='true';
  try {
    const h=harness({v2:true});const rejected=await h.reject(['idDocument','idBackDocument']);
    assert.equal(rejected.status,'rejected');assert.deepEqual(rejected.reusableEvidenceSlots,['idDocument','idBackDocument']);assert.deepEqual(h.counts(),{writes:2,audits:1});
    for(const [options,keep] of [[{v2:true},['idDocument','idDocument']],[{v2:true},['idDocument','idBackDocument','selfie']],[{v2:true,changed:true},['idDocument']],[{v2:true,backMissing:true},['idBackDocument']],[{legacy:true},['idDocument']]]){
      const bad=harness(options);await assert.rejects(bad.reject(keep));assert.deepEqual(bad.counts(),{writes:0,audits:0});
    }
    process.env.PATIENT_SELECTIVE_RESUBMISSION_ENABLED='false';const disabled=harness({v2:true});await assert.rejects(disabled.reject(['idDocument']),{statusCode:409});assert.deepEqual(disabled.counts(),{writes:0,audits:0});
  } finally {if(before===undefined)delete process.env.PATIENT_SELECTIVE_RESUBMISSION_ENABLED;else process.env.PATIENT_SELECTIVE_RESUBMISSION_ENABLED=before;}
});
