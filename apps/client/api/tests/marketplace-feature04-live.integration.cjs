// Explicitly opt in to a local MongoDB replica set. Creates/drops ONLY its own random database.
// No production accounts, login changes, external mail or R2. Feature 08 extends the test through initial booking selection.
const {test}=require('node:test');const assert=require('node:assert/strict');const {randomUUID}=require('node:crypto');
const uri=process.env.TEST_MONGO_URI;
test('actual mounted HTTP marketplace and selection, three providers, role/owner isolation and duplicate races',{skip:!uri,timeout:90000},async()=>{
 if(!/^mongodb:\/\/(?:127\.0\.0\.1|localhost):\d+\/(?:\?[^@]*|)$/.test(uri))throw Error('A loopback test replica set is required.');
 const dbName='tabibi_feature04_test_'+randomUUID().replaceAll('-','');
 Object.assign(process.env,{NODE_ENV:'test',MONGO_URI:uri,MONGO_DB_NAME:dbName,JWT_ACCESS_SECRET:randomUUID(),JWT_REFRESH_SECRET:randomUUID(),SESSION_IDLE_TIMEOUT:'30',SMTP_EMAIL:'',SMTP_APP_PASSWORD:'',R2_BUCKET:'',R2_ENDPOINT:'',R2_ACCESS_KEY_ID:'',R2_SECRET_ACCESS_KEY:'',R2_UPLOAD_TOKEN_SECRET:randomUUID()});
 const mongoose=require('mongoose');const {app}=require('../src/app');const {issueSession}=require('../src/services/token.service');
 const User=require('../src/models/User'),Patient=require('../src/models/PatientProfile'),Provider=require('../src/models/ProviderProfile'),Catalog=require('../src/models/ServiceCatalog'),Access=require('../src/models/ServiceAccess'),Refresh=require('../src/models/RefreshToken'),Notification=require('../src/models/Notification'),{PatientRequest}=require('../src/models/PatientRequest'),{Offer}=require('../src/models/Offer'),{Booking}=require('../src/models/Booking');
 let server;
 try{
  await mongoose.connect(uri,{dbName,serverSelectionTimeoutMS:5000});assert.ok((await mongoose.connection.db.admin().command({hello:1})).setName,'Replica set required');
  for(const model of [User,Patient,Provider,Catalog,Access,Refresh,Notification,PatientRequest,Offer,Booking])await model.init();
  server=await new Promise(resolve=>{const s=app.listen(0,'127.0.0.1',()=>resolve(s));});
  const base=`http://127.0.0.1:${server.address().port}/api`;
  const http=async(method,path,token,body)=>{const headers={};if(token)headers.Authorization=`Bearer ${token}`;if(body!==undefined)headers['Content-Type']='application/json';const r=await fetch(base+path,{method,headers,body:body===undefined?undefined:JSON.stringify(body)});return {status:r.status,body:await r.json()};};
  const ok=async(method,path,token,body,status=200)=>{const r=await http(method,path,token,body);assert.equal(r.status,status,`${method} ${path}: ${r.body.code||''}`);assert.equal(r.body.success,true);return r.body.data;};
  const account=async role=>{const user=await User.create({email:`${randomUUID()}@example.invalid`,googleId:randomUUID(),role,emailVerified:true,isActive:true});return {user,token:(await issueSession(user)).accessToken};};
  const patient=await account('patient'),outsider=await account('patient');
  const patientProfile=await Patient.create({userId:patient.user._id,fullName:'Synthetic Patient',dateOfBirth:new Date('1990-01-01'),gender:'female',location:{governorate:'suez',city:'Suez'},identityStatus:'verified'});
  const catalog=await Catalog.create({code:randomUUID(),nameEn:'Synthetic home care',nameAr:'رعاية اختبارية',status:'published',isActive:true,pricing:{minPrice:100,currency:'EGP',deliveryType:'home_visit'},coverage:{governorates:['suez']}});
  const providers=[];for(let i=0;i<4;i++){const p=await account('provider');const profile=await Provider.create({userId:p.user._id,professionId:new mongoose.Types.ObjectId(),fullName:`Synthetic Provider ${i}`,isApproved:true,isAvailable:true,serviceArea:[{governorate:'suez'}]});if(i<3)await Access.create({providerId:profile._id,providerUserId:p.user._id,catalogId:catalog._id,status:'approved',assessment:{result:'passed'}});providers.push(p);}
  const when=new Date(Date.now()+48*3600000);
  const {request}=await ok('POST','/requests',patient.token,{catalogId:String(catalog._id),description:'Synthetic care request',notes:'Synthetic care notes',address:{governorate:'suez',city:'Suez',street:'Private synthetic street'},preferredTime:{from:when.toISOString(),to:new Date(when.getTime()+7200000).toISOString()},budget:200},201);
  const id=String(request._id),applyPath=`/marketplace/requests/${id}/apply`,proposal={price:150,availableAt:when.toISOString(),durationMinutes:30,message:'Synthetic proposal'};
  const feed=await ok('GET','/marketplace/requests?search=synthetic&governorate=suez',providers[0].token);assert.equal(feed.requests.length,1);assert.equal(feed.requests[0].patientUserId,undefined);assert.equal(feed.requests[0].address,undefined);
  assert.equal((await ok('GET','/marketplace/requests',providers[3].token)).requests.length,0);assert.equal((await http('GET',`/marketplace/requests/${id}`,providers[3].token)).status,403);
  assert.equal((await http('POST',applyPath,null,proposal)).status,401);assert.equal((await http('POST',applyPath,patient.token,proposal)).status,403);assert.equal((await http('POST',applyPath,providers[3].token,proposal)).status,403);
  const attempts=await Promise.all([http('POST',applyPath,providers[0].token,proposal),http('POST',applyPath,providers[0].token,proposal)]);assert.deepEqual(attempts.map(r=>r.status).sort(),[201,409]);
  const first=attempts.find(r=>r.status===201).body.data;const second=await ok('POST',applyPath,providers[1].token,{...proposal,price:160,availableAt:new Date(when.getTime()+3600000).toISOString()},201);await ok('POST',applyPath,providers[2].token,{...proposal,price:170},201);
  assert.equal(await Offer.countDocuments({requestId:request._id}),3);const current=await PatientRequest.findById(request._id);assert.equal(current.offersCount,3);assert.equal(current.status,'open');assert.equal(current.preferredTime.from.toISOString(),when.toISOString());assert.equal(await Booking.countDocuments({requestId:request._id}),0);
  const detail=await ok('GET',`/marketplace/applications/${first.offer._id}`,providers[0].token);assert.equal(detail.price,150);assert.equal(detail.request.description,'Synthetic care request');assert.equal(detail.request.preferredTime.from,when.toISOString());assert.equal(detail.request.address,undefined);
  assert.equal((await http('GET',`/marketplace/applications/${second.offer._id}`,providers[0].token)).status,404);assert.equal((await http('GET',`/marketplace/applications/${first.offer._id}`,patient.token)).status,403);
  const list=await ok('GET','/marketplace/applications?marketplaceOnly=true&status=sent',providers[0].token);assert.equal(list.applications.length,1);assert.equal(list.applications[0].id,String(first.offer._id));
  assert.equal((await ok('GET','/marketplace/requests',providers[0].token)).requests.length,0);const schedule=await ok('GET','/marketplace/requests?applicationState=all',providers[0].token);assert.equal(schedule.requests[0].alreadyApplied,true);assert.equal(schedule.requests[0].application.id,String(first.offer._id));assert.equal(schedule.requests[0].application.price,undefined);
  assert.equal((await ok('GET',`/requests/${id}/offers`,patient.token)).offers.length,3);assert.equal((await http('GET',`/requests/${id}/offers`,outsider.token)).status,404);
  // Offer notifications are now transactional; retain the bounded verification for regression compatibility.
  for(let i=0;i<30&&await Notification.countDocuments({userId:patient.user._id,type:'offer_received',referenceId:request._id})<3;i++)await new Promise(resolve=>setTimeout(resolve,100));
  assert.equal(await Notification.countDocuments({userId:patient.user._id,type:'offer_received',referenceId:request._id}),3);
  // Public withdrawal/resubmission: verify owner, feed, historical detail, counters and one-row invariant.
  const withdrawPath=`/provider/offers/${first.offer._id}/withdraw`;
  assert.equal((await http('PATCH',withdrawPath,providers[1].token,{})).status,404);
  assert.equal((await ok('PATCH',withdrawPath,providers[0].token,{})).offer.status,'withdrawn');
  assert.equal((await http('PATCH',withdrawPath,providers[0].token,{})).status,409);
  assert.equal((await PatientRequest.findById(id)).offersCount,2);
  assert.equal((await ok('GET',`/marketplace/requests/${id}`,providers[0].token)).alreadyApplied,false);
  assert.equal((await ok('GET','/marketplace/requests?applicationState=new',providers[0].token)).requests.length,1);
  assert.equal((await ok('GET','/marketplace/requests?applicationState=applied',providers[0].token)).requests.length,0);
  assert.equal((await ok('GET',`/marketplace/applications/${first.offer._id}`,providers[0].token)).canResubmit,true);
  const resendRace=await Promise.all([http('POST',applyPath,providers[0].token,proposal),http('POST',applyPath,providers[0].token,proposal)]);
  assert.deepEqual(resendRace.map(r=>r.status).sort(),[201,409]);
  const resubmitted=resendRace.find(r=>r.status===201).body.data;
  assert.equal(String(resubmitted.offer._id),String(first.offer._id));
  assert.equal(await Offer.countDocuments({requestId:id}),3);
  assert.equal((await PatientRequest.findById(id)).offersCount,3);
  assert.equal(await Notification.countDocuments({userId:patient.user._id,type:'offer_withdrawn',referenceId:request._id}),1);
  const options=await ok('GET',`/requests/${id}/offers`,patient.token);assert.equal(options.request.availableOffersCount,3);assert.equal((await ok('GET','/requests',patient.token)).requests[0].availableOffersCount,3);
  const selectedId=String(second.offer._id),otherId=String(first.offer._id),selectPath=`/requests/${id}/select`;
  assert.equal((await ok('GET',`/requests/${id}/offers/${selectedId}`,patient.token)).offer.id,selectedId);
  assert.equal((await http('GET',`/requests/${id}/offers/${selectedId}`,outsider.token)).status,404);
  assert.equal((await http('POST',selectPath,outsider.token,{offerId:selectedId})).status,404);
  assert.equal((await http('POST',selectPath,providers[0].token,{offerId:selectedId})).status,403);
  const race=await Promise.all([http('POST',selectPath,patient.token,{offerId:selectedId}),http('POST',selectPath,patient.token,{offerId:otherId})]);assert.deepEqual(race.map(r=>r.status).sort(),[201,409]);
  const won=race.find(r=>r.status===201).body.data;const winner=won.request.assignedOfferId,bookingId=won.request.bookingId;
  const assigned=await PatientRequest.findById(id).lean();assert.equal(assigned.status,'assigned');assert.equal(String(assigned.assignedOfferId),winner);assert.equal(String(assigned.assignedBookingId),bookingId);assert.equal(assigned.preferredTime.from.toISOString(),when.toISOString());
  const persisted=await Booking.findById(bookingId).lean(),winningOffer=await Offer.findById(winner).lean();assert.equal(String(persisted.providerId),String(winningOffer.providerId));assert.equal(persisted.scheduledAt.toISOString(),winningOffer.availableAt.toISOString());assert.equal(await Booking.countDocuments({requestId:id}),1);
  assert.equal(await Offer.countDocuments({requestId:id,status:'closed'}),2);assert.equal((await ok('GET',`/requests/${id}/offers`,patient.token)).request.availableOffersCount,0);
  const replay=await ok('POST',selectPath,patient.token,{offerId:winner});assert.equal(replay.replayed,true);assert.equal(replay.request.bookingId,bookingId);
  assert.equal((await Booking.findById(bookingId)).status,'pending_payment');
  assert.equal(await Notification.countDocuments({type:'booking_confirmed',referenceId:bookingId}),0);
  assert.equal(await Notification.countDocuments({type:'offer_accepted',referenceType:'booking',referenceId:bookingId}),2);
  const losers=await Offer.find({requestId:id,status:'closed'}).lean();for(const loser of losers){const account=providers.find(p=>String(p.user._id)===String(loser.providerUserId));assert.equal((await ok('GET',`/marketplace/applications/${loser._id}`,account.token)).status,'closed');assert.equal(await Notification.countDocuments({userId:loser.providerUserId,type:'offer_closed',referenceId:loser._id}),1);}
  const winningAccount=providers.find(p=>String(p.user._id)===String(winningOffer.providerUserId));assert.equal((await ok('GET',`/marketplace/applications/${winner}`,winningAccount.token)).status,'accepted');assert.equal((await ok('GET','/marketplace/requests?applicationState=all',winningAccount.token)).requests.length,0);

 }finally{if(server)await new Promise(resolve=>server.close(resolve));if(mongoose.connection.readyState===1&&mongoose.connection.name===dbName)await mongoose.connection.dropDatabase();await mongoose.disconnect();}
});
