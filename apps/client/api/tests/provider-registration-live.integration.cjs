// Real Client HTTP + shared MongoDB contract test, not a test of the absent Admin server.
// Requires an isolated loopback replica set. Real R2 upload additionally requires an explicitly dedicated test bucket.
const {test}=require('node:test');const assert=require('node:assert/strict');const {randomUUID,createHmac}=require('node:crypto');
const uri=process.env.TEST_MONGO_URI;
test('Feature 05 mounted Client API and shared Admin registration contract',{skip:!uri,timeout:120000},async()=>{
 if(!/^mongodb:\/\/(?:127\.0\.0\.1|localhost):\d+\/(?:\?[^@]*|)$/.test(uri))throw Error('A loopback test replica set is required.');
 const useR2=process.env.TEST_R2_ALLOW_WRITES==='1';
 if(useR2&&(!/^tabibi-test-[a-z0-9-]+$/.test(process.env.TEST_R2_BUCKET||'')||!/^https:\/\/[a-z0-9]+\.r2\.cloudflarestorage\.com\/?$/.test(process.env.TEST_R2_ENDPOINT||'')||!process.env.TEST_R2_ACCESS_KEY_ID||!process.env.TEST_R2_SECRET_ACCESS_KEY))throw Error('A dedicated test R2 bucket and credentials are required.');
 const dbName='tabibi_feature05_test_'+randomUUID().replaceAll('-','');const secret=randomUUID();
 Object.assign(process.env,{NODE_ENV:'test',MONGO_URI:uri,MONGO_DB_NAME:dbName,JWT_ACCESS_SECRET:randomUUID(),JWT_REFRESH_SECRET:randomUUID(),SESSION_IDLE_TIMEOUT:'30',INTERNAL_SERVICE_SECRET:secret,SMTP_EMAIL:'',SMTP_APP_PASSWORD:'',R2_BUCKET:useR2?process.env.TEST_R2_BUCKET:'',R2_ENDPOINT:useR2?process.env.TEST_R2_ENDPOINT:'',R2_ACCESS_KEY_ID:useR2?process.env.TEST_R2_ACCESS_KEY_ID:'',R2_SECRET_ACCESS_KEY:useR2?process.env.TEST_R2_SECRET_ACCESS_KEY:'',R2_UPLOAD_TOKEN_SECRET:randomUUID()});
 const mongoose=require('mongoose');const {app}=require('../src/app');const {issueSession}=require('../src/services/token.service');
 const User=require('../src/models/User'),Provider=require('../src/models/ProviderProfile'),Profession=require('../src/models/Profession'),Application=require('../src/models/ProviderApplication'),ProviderDocument=require('../src/models/ProviderDocument'),Interview=require('../src/models/Interview'),{UserDocument}=require('../src/models/UserDocument');
 let server;const ownerIds=[];
 try{
  await mongoose.connect(uri,{dbName,serverSelectionTimeoutMS:5000});assert.ok((await mongoose.connection.db.admin().command({hello:1})).setName);
  for(const model of [User,Provider,Profession,Application,ProviderDocument,Interview,UserDocument])await model.init();
  server=await new Promise(resolve=>{const s=app.listen(0,'127.0.0.1',()=>resolve(s));});const base=`http://127.0.0.1:${server.address().port}`;
  const http=async(method,path,token,body,extra={})=>{const headers={...extra};if(token)headers.Authorization=`Bearer ${token}`;if(body!==undefined&&!(body instanceof FormData))headers['Content-Type']='application/json';const r=await fetch(base+path,{method,headers,body:body instanceof FormData?body:body===undefined?undefined:JSON.stringify(body)});return {status:r.status,body:await r.json()};};
  const ok=async(method,path,token,body,status=200,extra={})=>{const r=await http(method,path,token,body,extra);assert.equal(r.status,status,`${method} ${path}`);assert.equal(r.body.success,true);return r.body.data;};
  const admin=async(method,path,body)=>{const timestamp=String(Date.now()),nonce=randomUUID(),caller='admin-backend',adminId=String(new mongoose.Types.ObjectId()),digest=body?require('node:crypto').createHash('sha256').update(JSON.stringify(body)).digest('hex'):'';return ok(method,path,null,body,200,{'x-admin-id':adminId,'x-internal-timestamp':timestamp,'x-internal-nonce':nonce,'x-internal-caller':caller,'x-internal-signature':createHmac('sha256',secret).update(`${method}:${path}:${timestamp}:${nonce}:${caller}:${adminId}:${digest}`).digest('hex')});};
  const account=async role=>{const user=await User.create({email:`${randomUUID()}@example.invalid`,googleId:randomUUID(),role,emailVerified:true,isActive:true});ownerIds.push(String(user._id));return {user,token:(await issueSession(user)).accessToken};};
  const profession=await Profession.create({code:randomUUID(),nameEn:'Synthetic test provider type',nameAr:'نوع اختباري',status:'active',isActive:true,visibleInRegistration:true,documentRequirements:[{key:'test_license',nameEn:'Test license',required:true,acceptedFormats:['pdf'],expiryRequired:true,maxSizeMb:1}],verification:{interviewRequired:true,allowRescheduling:true}});
  const a=await account('provider'),b=await account('provider'),patient=await account('patient');
  for(const x of [a,b])await ok('POST','/api/profiles/provider',x.token,{fullName:'Synthetic Provider',professionId:String(profession._id),bio:'Synthetic test profile only.',yearsOfExperience:2,education:[],certifications:[],serviceArea:[{governorate:'cairo'}]});
  const profile=await Provider.findOne({userId:a.user._id});const expiry=new Date(Date.now()+365*86400000).toISOString();const submission={licenseNumber:'SYNTHETIC-TEST',licenseExpiry:expiry};
  assert.equal((await http('POST','/api/provider-applications/submit',a.token,submission)).status,400);
  assert.equal((await http('POST','/api/provider-applications/submit',patient.token,submission)).status,403);
  let doc;
  if(useR2){const form=new FormData();form.append('documentType','test_license');form.append('expiresAt',expiry);form.append('file',new Blob(['%PDF-1.4\n% synthetic test only\n'],{type:'application/pdf'}),'synthetic.pdf');const uploaded=await ok('POST','/api/documents/upload',a.token,form,201);doc=await UserDocument.findById(uploaded.document.id);}
  else { // This is a database fixture, not a successful upload test. R2 persistence is separately gated.
   doc=await UserDocument.create({userId:a.user._id,documentType:'test_license',originalFileName:'synthetic.pdf',storedFileName:'synthetic.pdf',mimeType:'application/pdf',fileSize:20,storageProvider:'r2',storageKey:'synthetic-fixture-only',expiresAt:expiry,status:'pending_review',isActiveVersion:true});
  }
  const submitted=await ok('POST','/api/provider-applications/submit',a.token,submission,201);const id=String(submitted.application._id);
  assert.equal((await Application.findById(id)).status,'submitted');assert.equal(String((await ProviderDocument.findById(doc._id)).applicationId),id);
  assert.equal((await http('GET',`/api/documents/${doc._id}`,b.token)).status,404);assert.equal((await http('POST','/api/provider-applications/submit',a.token,submission)).status,409);
  const list=await admin('GET','/api/internal/reviews/applications');assert.ok(list.applications.some(x=>String(x._id)===id));
  await admin('PATCH',`/api/internal/reviews/documents/${doc._id}/review`,{decision:'approve'});
  const shared=await ProviderDocument.findById(doc._id);assert.equal(shared.status,'approved');
  const state=await ok('GET','/api/provider/verification',a.token);assert.equal(state.verification.documents.approved,1);
  // Admin-owned interview fixture: tests the shared collection contract, not an Admin scheduling API.
  const interview=await Interview.create({applicationId:id,providerId:profile._id,interviewType:'online',scheduledAt:new Date(Date.now()+86400000),status:'scheduled',result:'pending'});
  assert.equal((await http('POST',`/api/provider/interviews/${interview._id}/confirm`,b.token,{})).status,404);
  await ok('POST',`/api/provider/interviews/${interview._id}/confirm`,a.token,{});
  await Interview.updateOne({_id:interview._id},{$set:{status:'completed',result:'passed'}});
  await admin('PATCH',`/api/internal/reviews/applications/${id}/decide`,{decision:'approve'});
  const approved=await ok('GET','/api/provider/verification',a.token);assert.equal(approved.verification.application.status,'approved');assert.equal(approved.verification.verified,true);assert.equal(approved.verification.interview.latest.result,'passed');
  assert.equal((await Provider.findById(profile._id)).isApproved,true);
 }finally{
  if(server)await new Promise(resolve=>server.close(resolve));
  if(mongoose.connection.readyState===1&&mongoose.connection.name===dbName){if(useR2){const r2=require('../src/services/r2.service');for(const d of await UserDocument.find({userId:{$in:ownerIds}})){if(ownerIds.some(id=>String(d.storageKey).startsWith(`documents/providers/${id}/`)))await r2.deleteObject(d.storageKey);}}await mongoose.connection.dropDatabase();}await mongoose.disconnect();
 }
});
