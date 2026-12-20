// Opt-in real HTTP integration; no production connection or external mail is used.
// Run against a local replica set: TEST_MONGO_URI='mongodb://127.0.0.1:27017/?replicaSet=rs0' node --test tests/client-http.integration.cjs
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const uri = process.env.TEST_MONGO_URI;
test('real client HTTP login, profiles, marketplace, booking, chat and optional R2 photo', {skip: !uri, timeout: 180000}, async () => {
  if (!/^mongodb:\/\/(?:127\.0\.0\.1|localhost):\d+\/(?:\?[^@]*|)$/.test(uri)) throw new Error('A loopback test replica set is required');
  const useR2 = process.env.TEST_R2_ALLOW_WRITES === '1';
  if (useR2 && (!/^tabibi-test-[a-z0-9-]+$/.test(process.env.TEST_R2_BUCKET || '') || !/^https:\/\/[a-z0-9]+\.r2\.cloudflarestorage\.com\/?$/.test(process.env.TEST_R2_ENDPOINT || '') || !process.env.TEST_R2_ACCESS_KEY_ID || !process.env.TEST_R2_SECRET_ACCESS_KEY)) throw new Error('Explicit dedicated test R2 bucket and credentials required');
  Object.assign(process.env,{NODE_ENV:'test',PAYMENT_SIMULATION_ENABLED:'true',JWT_ACCESS_SECRET:randomUUID(),JWT_REFRESH_SECRET:randomUUID(),MONGO_URI:uri,SMTP_EMAIL:'',SMTP_APP_PASSWORD:'',R2_BUCKET:useR2?process.env.TEST_R2_BUCKET:'',R2_ENDPOINT:useR2?process.env.TEST_R2_ENDPOINT:'',R2_ACCESS_KEY_ID:useR2?process.env.TEST_R2_ACCESS_KEY_ID:'',R2_SECRET_ACCESS_KEY:useR2?process.env.TEST_R2_SECRET_ACCESS_KEY:'',R2_UPLOAD_TOKEN_SECRET:randomUUID()});
  const mongoose=require('mongoose');
  const {app}=require('../src/app');
  const User=require('../src/models/User'), Patient=require('../src/models/PatientProfile'), Provider=require('../src/models/ProviderProfile'), Profession=require('../src/models/Profession'), Catalog=require('../src/models/ServiceCatalog'), Access=require('../src/models/ServiceAccess');
  const {Booking}=require('../src/models/Booking'), {Offer}=require('../src/models/Offer'), {PatientRequest}=require('../src/models/PatientRequest');
  const Notification=require('../src/models/Notification'), Conversation=require('../src/models/Conversation');
  const Balance=require('../src/models/ProviderBalance'), Ledger=require('../src/models/Ledger'), Journal=require('../src/models/SimulationTransaction');
  const dbName='tabibi_http_test_'+randomUUID().replaceAll('-','');
  let server; const photoProfiles=[];
  try {
    await mongoose.connect(uri,{dbName,serverSelectionTimeoutMS:5000});
    assert.ok((await mongoose.connection.db.admin().command({hello:1})).setName);
    for(const model of [User,Patient,Provider,Profession,Catalog,Access,Booking,Offer,PatientRequest,Notification,Conversation,Balance,Ledger,Journal]) await model.init();
    server=await new Promise(resolve=>{const s=app.listen(0,'127.0.0.1',()=>resolve(s));});
    const base=`http://127.0.0.1:${server.address().port}`;
    const http=async(method,path,token,body)=>{const headers={};if(token)headers.Authorization=`Bearer ${token}`; if(body && !(body instanceof FormData))headers['Content-Type']='application/json';const r=await fetch(base+'/api'+path,{method,headers,body:body instanceof FormData?body:body===undefined?undefined:JSON.stringify(body)});return {status:r.status,body:await r.json()};};
    const ok=async(method,path,token,body,status=200)=>{const r=await http(method,path,token,body);assert.equal(r.status,status,`${method} ${path}: ${r.body.message||''}`);return r.body.data;};
    const password='Test-'+randomUUID()+'A1!';
    const login=async user=>(await ok('POST','/auth/login',null,{identifier:user.email,password})).tokens.accessToken;
    let phoneSequence=0;
    const account=async role=>{
      const email=randomUUID()+'@example.com';
      const phone='010'+String(++phoneSequence).padStart(8,'0');
      const registration=await ok('POST','/auth/register',null,{fullName:'Synthetic Test Account',email,phone,password,role},201);
      assert.equal(registration.user.emailVerified,false);
      assert.equal((await http('POST','/auth/login',null,{identifier:email,password})).status,403);
      // Explicit test fixture: mail delivery is not exercised; no external email is sent.
      const user=await User.findOneAndUpdate({email},{$set:{emailVerified:true}},{returnDocument:'after'});
      assert.ok(user);
      return {user,token:await login(user)};
    };
    const patient=await account('patient'), outsider=await account('patient');
    await ok('POST','/profiles/patient',patient.token,{fullName:'Test Patient',dateOfBirth:'1990-01-01',gender:'female',location:{governorate:'suez',city:'Suez'}});
    await ok('PUT','/profiles/me',patient.token,{fullName:'Updated Patient'});
    assert.equal((await ok('GET','/profiles/me',patient.token)).profile.fullName,'Updated Patient');
    // Admin approval/OTP delivery is outside this client test: explicitly seed approved fixture states.
    await Patient.updateOne({userId:patient.user._id},{$set:{identityStatus:'verified'}});
    const profession=await Profession.create({code:randomUUID(),name:'Test profession',nameEn:'Test profession',isActive:true,status:'active',visibleInRegistration:true});
    const catalog=await Catalog.create({code:randomUUID(),nameEn:'Test care',status:'published',isActive:true,pricing:{minPrice:100,currency:'EGP'},coverage:{governorates:['suez']}});
    const providers=[];
    for(let i=0;i<3;i++){const p=await account('provider');await ok('POST','/profiles/provider',p.token,{fullName:`Provider ${i}`,professionId:String(profession._id),serviceArea:[{governorate:'suez'}]});const profile=await Provider.findOneAndUpdate({userId:p.user._id},{$set:{isApproved:true}},{returnDocument:'after'});await Access.create({providerId:profile._id,providerUserId:p.user._id,catalogId:catalog._id,status:'approved',assessment:{result:'passed'}});await ok('PATCH','/provider/availability',p.token,{isAvailable:true});await Provider.updateOne({_id:profile._id},{$set:{balance:10000}});p.profile=profile;providers.push(p);}
    if(useR2){const p=providers[0];photoProfiles.push(p.profile._id);const sharp=require('sharp');const bytes=await sharp({create:{width:40,height:40,channels:3,background:'#0B4A4F'}}).png().toBuffer();const form=()=>{const f=new FormData();f.append('photo',new Blob([bytes],{type:'image/png'}),'avatar.png');return f;};await ok('POST','/profiles/me/photo',p.token,form());const first=await Provider.findById(p.profile._id).select('+photoKey');assert.ok(first.photoKey);const r2=require('../src/services/r2.service');assert.ok(await r2.headObject(first.photoKey));const image=await fetch(base+'/api/profiles/photo/'+p.profile._id);assert.equal(image.status,200);assert.match(image.headers.get('content-type'),/image\/webp/);await ok('POST','/profiles/me/photo',p.token,form());const second=await Provider.findById(p.profile._id).select('+photoKey');assert.notEqual(second.photoKey,first.photoKey);assert.equal(await r2.headObject(first.photoKey),null);assert.ok(await r2.headObject(second.photoKey));assert.equal((await ok('GET','/profiles/me',await login(p.user))).profile.photoUrl,second.photoUrl);const bad=new FormData();bad.append('photo',new Blob(['not an image'],{type:'image/png'}),'bad.png');assert.equal((await http('POST','/profiles/me/photo',p.token,bad)).status,400);assert.equal((await Provider.findById(p.profile._id).select('+photoKey')).photoKey,second.photoKey);}
    const when=new Date(Date.now()+48*3600000).toISOString();
    const {request}=await ok('POST','/requests',patient.token,{catalogId:String(catalog._id),description:'Test home care service',address:{governorate:'suez',city:'Suez',street:'Test address'},preferredTime:{from:when},budget:150},201);
    const id=String(request._id);assert.ok((await ok('GET','/marketplace/requests',providers[0].token)).requests.some(x=>String(x.id)===id));
    const submitted=[];for(const p of providers)submitted.push(await ok('POST',`/marketplace/requests/${id}/apply`,p.token,{price:150,availableAt:when,durationMinutes:60},201));
    assert.equal((await ok('GET',`/requests/${id}/offers`,patient.token)).offers.length,3);
    assert.equal((await http('GET',`/requests/${id}/offers`,outsider.token)).status,404);
    const attempts=await Promise.all(submitted.slice(0,2).map(s=>http('POST',`/requests/${id}/select`,patient.token,{offerId:String(s.offer._id)})));assert.equal(attempts.filter(r=>r.status===201).length,1);assert.ok(attempts.every(r=>[201,400,409].includes(r.status)));
    const b=await Booking.findOne({requestId:id});assert.ok(b);assert.equal(await Booking.countDocuments({requestId:id}),1);assert.equal(await Offer.countDocuments({requestId:id,status:'accepted'}),1);assert.equal(await Offer.countDocuments({requestId:id,status:'closed'}),2);
    const winner=providers.find(p=>String(p.user._id)===String(b.providerUserId));const bid=String(b._id);assert.ok(winner);assert.equal(String(b.patientUserId),String(patient.user._id));
    await ok('GET',`/bookings/${bid}`,patient.token);await ok('GET',`/provider/bookings/${bid}`,winner.token);assert.equal((await http('GET',`/bookings/${bid}`,outsider.token)).status,403);
    assert.equal(b.status,'pending_payment');
    assert.equal((await http('GET',`/chat/by-booking/${bid}`,patient.token)).status,409);
    const payPath=`/bookings/${bid}/payment`, credentials={cardholder:'TABIBI GO TEST',expiry:'12/30',cvv:'123'};
    const failure=await ok('POST',payPath,patient.token,{...credentials,cardNumber:'4000000000009995',attemptId:randomUUID()});
    assert.equal(failure.transaction.result,'insufficient_funds');assert.equal((await Booking.findById(bid)).status,'pending_payment');
    const success=await ok('POST',payPath,patient.token,{...credentials,cardNumber:'4111111111111111',attemptId:randomUUID()});
    assert.equal(success.bookingStatus,'confirmed');assert.equal(await Journal.countDocuments({bookingId:bid,kind:'payment',result:'success'}),1);
    const {conversation}=await ok('GET',`/chat/by-booking/${bid}`,patient.token);await ok('POST',`/chat/conversations/${conversation.id}/messages`,patient.token,{body:'Test appointment message'},201);assert.ok((await ok('GET',`/chat/conversations/${conversation.id}/messages`,winner.token)).messages.some(m=>m.body==='Test appointment message'));
    assert.equal((await http('GET',`/chat/by-booking/${bid}`,outsider.token)).status,404);
    const loser=providers.find(p=>p!==winner);
    assert.equal((await http('PATCH',`/provider/bookings/${bid}/complete`,winner.token)).status,400);
    assert.equal((await http('PATCH',`/provider/bookings/${bid}/on-the-way`,loser.token)).status,403);
    assert.equal((await http('PATCH',`/provider/bookings/${bid}/on-the-way`,patient.token)).status,403);
    await ok('PATCH',`/provider/bookings/${bid}/on-the-way`,winner.token);await ok('PATCH',`/provider/bookings/${bid}/arrive`,winner.token);await ok('PATCH',`/provider/bookings/${bid}/start`,winner.token);assert.equal((await Booking.findById(bid)).status,'in_progress');
    for(let i=0;i<30&&await Notification.countDocuments({type:'booking_confirmed',referenceId:b._id})<2;i++)await new Promise(resolve=>setTimeout(resolve,100));assert.equal(await Notification.countDocuments({type:'booking_confirmed',referenceId:b._id}),2);const closedOffers=await Offer.find({requestId:id,status:'closed'}).select('_id');assert.equal(await Notification.countDocuments({type:'offer_closed',referenceType:'offer',referenceId:{$in:closedOffers.map(o=>o._id)}}),2);await ok('GET','/notifications',winner.token);
    // Assert the new payment journal, not the legacy prepaid commission ledger.
    const allocation=await Journal.findOne({bookingId:bid,kind:'payment',result:'success'}).lean();
    assert.ok(allocation);assert.equal(allocation.amount,15000);
    assert.equal(allocation.net+allocation.commission,allocation.amount);
    assert.equal(await Journal.countDocuments({bookingId:bid,kind:'settlement'}),0);
    const completion=await Promise.all([0,1].map(()=>http('PATCH',`/provider/bookings/${bid}/complete`,winner.token)));
    assert.equal(completion.filter(r=>r.status===200).length,1);
    assert.ok(completion.every(r=>[200,400,409].includes(r.status)));
    const done=await Booking.findById(bid);
    assert.equal(done.status,'completed');assert.equal(done.paymentStatus,'paid_simulation');
    const settlement=await Journal.findOne({bookingId:bid,kind:'settlement',result:'success'}).lean();
    assert.ok(settlement);assert.equal(settlement.net,allocation.net);assert.equal(settlement.commission,allocation.commission);
    assert.equal(await Journal.countDocuments({bookingId:bid,kind:'settlement'}),1);
    assert.equal(await Ledger.countDocuments({idempotencyKey:`commission:${bid}`}),0);
    assert.equal((await Provider.findById(winner.profile._id)).balance,10000);
    assert.equal((await http('PATCH',`/provider/bookings/${bid}/complete`,winner.token)).status,400);
    assert.equal((await ok('GET','/bookings?scope=history',patient.token)).bookings.some(x=>String(x._id)===bid),true);
    assert.equal((await ok('GET','/bookings?scope=active',patient.token)).bookings.some(x=>String(x._id)===bid),false);
    for(let i=0;i<30&&!(await Notification.exists({type:'booking_completed',referenceId:bid}));i++)await new Promise(resolve=>setTimeout(resolve,100));
    const completionNotice=await Notification.findOne({userId:patient.user._id,type:'booking_completed',referenceId:bid});assert.ok(completionNotice);
    assert.equal((await http('PATCH',`/notifications/${completionNotice._id}/read`,loser.token)).status,404);
    assert.equal((await http('PATCH','/notifications/not-an-id/read',patient.token)).status,404);
    await ok('PATCH',`/notifications/${completionNotice._id}/read`,patient.token);
    assert.equal((await Notification.findById(completionNotice._id)).isRead,true);
    const notifications=await http('GET','/notifications?page=-1&limit=999',patient.token);
    assert.equal(notifications.status,200);assert.equal(notifications.body.pagination.page,1);assert.equal(notifications.body.pagination.limit,50);
  } finally {try{if(useR2&&mongoose.connection.readyState===1&&mongoose.connection.name===dbName){const r2=require('../src/services/r2.service');for(const id of photoProfiles){const p=await Provider.findById(id).select('+photoKey');if(p?.photoKey?.startsWith(`avatars/providers/${id}/`))await r2.deleteObject(p.photoKey);}}}finally{if(server)await new Promise(resolve=>server.close(resolve));if(mongoose.connection.readyState===1&&mongoose.connection.name===dbName)await mongoose.connection.dropDatabase();await mongoose.disconnect();}}
});
