'use strict';
// Optional live, cross-API SERVICE integration. No production URI, external storage,
// mail, web server or browser. Uses only a newly named loopback replica-set database.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {randomUUID,createHash}=require('node:crypto');
const {createRequire}=require('node:module');
const path=require('node:path');
const root=path.resolve(__dirname,'../..');
const opted=process.env.TABIBI_LOCAL_VERIFICATION_TEST==='1';
test('live patient submit, competing review, consent withdrawal and cross-API persistence',{skip:!opted,timeout:120000},async()=>{
 assert.notEqual(process.env.NODE_ENV,'production','Refusing production mode');
 for(const dir of ['apps/client/api','apps/admin/api'])assert.ok(!require('node:fs').existsSync(path.join(root,dir,'.env')),'Use a clean test copy without API .env files');
 const port=process.env.TABIBI_TEST_MONGO_PORT||'27017', repl=process.env.TABIBI_TEST_REPLICA_SET||'rs0';
 assert.match(port,/^[0-9]{1,5}$/);assert.ok(Number(port)>0&&Number(port)<=65535);assert.match(repl,/^[A-Za-z0-9_-]{1,40}$/);
 const uri=`mongodb://127.0.0.1:${port}/?replicaSet=${repl}&directConnection=true`;
 const name='tabibi_verification_test_'+randomUUID().replaceAll('-','');
 const c=require(path.join(root,'apps/client/api/src/services/patientVerificationPolicy'));
 const client=createRequire(path.join(root,'apps/client/api/package.json'));
 const admin=createRequire(path.join(root,'apps/admin/api/package.json'));
 const cm=client('mongoose'),am=admin('mongoose');assert.notEqual(cm,am,'Install the two APIs independently');
 const flags=['PATIENT_ID_BACK_REQUIRED','PATIENT_CAMERA_CAPTURE_REQUIRED','VERIFICATION_AI_ENABLED'];
 const prior=Object.fromEntries(flags.map(k=>[k,process.env[k]]));for(const k of flags)process.env[k]='true';
 let ownsDatabase=false;
 try{
  await cm.connect(uri,{dbName:name,serverSelectionTimeoutMS:5000,autoIndex:false,autoCreate:false});
  const hello=await cm.connection.db.admin().command({hello:1});assert.equal(hello.setName,repl);assert.equal(hello.isWritablePrimary,true);
  assert.equal((await cm.connection.db.listCollections().toArray()).length,0,'Refusing a nonempty fixture database');ownsDatabase=true;
  await am.connect(uri,{dbName:name,serverSelectionTimeoutMS:5000,autoIndex:false,autoCreate:false});
  assert.equal(cm.connection.name,name);assert.equal(am.connection.name,name);
  const Profile=client('./src/models/PatientProfile'),Verification=client('./src/models/PatientVerification'),{UserDocument}=client('./src/models/UserDocument');
  const User=client('./src/models/User'),Staff=admin('./src/models/staffModel'),Audit=admin('./src/models/auditLogModel'),Notification=admin('./src/models/notificationModel');
  const review=admin('./src/services/patientVerificationService'),submit=client('./src/services/patientVerificationSubmission.service').submitPatientVerification;
  const {withPatientDraft}=client('./src/services/patientIdentityMutation.service');const privacy=client('./src/verification-ai/privacy');
  for(const model of [User,Profile,Verification,UserDocument,Staff,Audit,Notification]){await model.createCollection();await model.createIndexes();}
  const user=await User.create({email:'synthetic@example.invalid',googleId:randomUUID(),role:'patient',emailVerified:true});
  const profile=await Profile.create({userId:user._id,fullName:'Synthetic Test',dateOfBirth:new Date('1990-01-01'),gender:'male',location:{governorate:'cairo',city:'synthetic'}});
  const password=randomUUID()+'Aa!';const staff=await Staff.create({name:'Synthetic reviewer',email:'reviewer@example.invalid',role:'admin',permissions:['patients'],password,passwordConfirm:password});
  const ctx={staff,ip:'127.0.0.1',userAgent:'isolated-integration'};
  const makeDoc=(type,owner=user._id,capture=false)=>UserDocument.create({userId:owner,documentType:type,originalFileName:'synthetic.png',storedFileName:'synthetic.png',mimeType:'image/png',fileSize:32,storageProvider:'r2',storageKey:'synthetic-fixture/'+randomUUID(),evidenceSha256:createHash('sha256').update(randomUUID()).digest('hex'),isActiveVersion:true,...(capture?{captureSessionId:'a'.repeat(32)}:{})});
  // References only; no fake identity image is uploaded or signed. Tests the real DB service boundary.
  const front=await makeDoc('national_id_front'),back=await makeDoc('national_id_back'),selfie=await makeDoc('profile_photo',user._id,true),ordinary=await makeDoc('profile_photo');
  const foreign=await makeDoc('national_id_front',new cm.Types.ObjectId());
  const body={idDocumentId:String(front._id),idBackDocumentId:String(back._id),selfieDocumentId:String(selfie._id),aiConsent:true};
  await assert.rejects(submit(user._id,{...body,idBackDocumentId:undefined}),{code:'ID_BACK_REQUIRED'});
  await assert.rejects(submit(user._id,{...body,idDocumentId:String(foreign._id)}),{code:'ID_DOCUMENT_NOT_FOUND'});
  await assert.rejects(submit(user._id,{...body,selfieDocumentId:String(ordinary._id)}),{code:'CAMERA_CAPTURE_REQUIRED'});
  const submitted=await Promise.allSettled([submit(user._id,body),submit(user._id,body)]);
  assert.equal(submitted.filter(x=>x.status==='fulfilled').length,1);const failure=submitted.find(x=>x.status==='rejected');assert.equal(failure.reason.code,'PENDING_EXISTS');
  const id=submitted.find(x=>x.status==='fulfilled').value._id;
  assert.equal(await Verification.countDocuments({patientId:profile._id,status:'pending'}),1);
  assert.equal((await Verification.findById(id)).ai.state,'queued');
  assert.equal(c.evaluatePatientEligibility(await Profile.findById(profile._id)).bookingEligible,false);
  await assert.rejects(withPatientDraft(user._id,async()=>assert.fail('must not mutate submitted evidence')),{code:'DOCUMENT_IN_REVIEW'});
  await privacy.withdraw({_id:user._id,role:'patient'});assert.equal((await Verification.findById(id)).ai,undefined);
  const decisions=await Promise.allSettled([review.approve(ctx,String(id)),review.reject(ctx,String(id),'Synthetic review rejection')]);
  assert.equal(decisions.filter(x=>x.status==='fulfilled').length,1);assert.ok([400,409].includes(decisions.find(x=>x.status==='rejected').reason.statusCode));
  const row=await Verification.findById(id),updated=await Profile.findById(profile._id);
  assert.equal(row.status,updated.identityStatus);assert.ok(['verified','rejected'].includes(row.status));
  assert.equal(c.evaluatePatientEligibility(updated).bookingEligible,row.status==='verified');
  assert.equal(await Audit.countDocuments({target:id}),1);assert.equal(await Notification.countDocuments({entityId:id,userId:user._id}),1);
 }finally{
  try{if(ownsDatabase&&cm.connection.readyState===1&&cm.connection.name===name&&/^tabibi_verification_test_[a-f0-9]{32}$/.test(name))await cm.connection.dropDatabase();}
  finally{await Promise.allSettled([cm.disconnect(),am.disconnect()]);for(const [k,v] of Object.entries(prior)){if(v===undefined)delete process.env[k];else process.env[k]=v;}}
 }
});
