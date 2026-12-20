// Opt-in, isolated real MongoDB replica-set + Express HTTP integration. Never reads production database settings.
const {test}=require('node:test');const assert=require('node:assert/strict');const {randomUUID,randomBytes}=require('node:crypto');
const uri=process.env.TEST_MONGO_URI;
test('real booking-scoped messaging, cross-role HTTP, receipts, long poll, reschedule and terminal closure', {skip:!uri,timeout:120000},async()=>{
  if(!/^mongodb:\/\/(?:127\.0\.0\.1|localhost):\d+\/(?:\?[^@]*|)$/.test(uri))throw Error('Only a loopback isolated MongoDB replica set is permitted.');
  process.env.NODE_ENV='test';process.env.JWT_ACCESS_SECRET=randomBytes(32).toString('hex');
  const mongoose=require('mongoose');const dbName=`tabibi_chat_test_${randomUUID().replaceAll('-','')}`;
  const User=require('../src/models/User');const Patient=require('../src/models/PatientProfile');const Provider=require('../src/models/ProviderProfile');const Catalog=require('../src/models/ServiceCatalog');const {Booking}=require('../src/models/Booking');const Conversation=require('../src/models/Conversation');const Message=require('../src/models/ChatMessage');const Notification=require('../src/models/Notification');const TimeProposal=require('../src/models/TimeProposal');const RefreshToken=require('../src/models/RefreshToken');const {issueSession}=require('../src/services/token.service');const {app}=require('../src/app');
  let server;
  try{
    await mongoose.connect(uri,{dbName,serverSelectionTimeoutMS:5000});assert.ok((await mongoose.connection.db.admin().command({hello:1})).setName,'Replica set required');
    for(const Model of [User,Patient,Provider,Catalog,Booking,Conversation,Message,Notification,TimeProposal,RefreshToken])await Model.init();
    const user=role=>User.create({email:`${randomUUID()}@example.invalid`,googleId:randomUUID(),role,emailVerified:true,isActive:true});
    const [patient,provider,outsider]=await Promise.all([user('patient'),user('provider'),user('patient')]);
    const pp=await Patient.create({userId:patient._id,fullName:'Test patient',dateOfBirth:new Date('1990-01-01'),gender:'female',location:{governorate:'suez',city:'Suez'},identityStatus:'verified'});
    const vp=await Provider.create({userId:provider._id,professionId:new mongoose.Types.ObjectId(),fullName:'Test provider',isApproved:true,serviceArea:[{governorate:'suez'}]});
    const catalog=await Catalog.create({code:randomUUID(),nameEn:'Test care',status:'published',isActive:true,pricing:{minPrice:100,currency:'EGP'},coverage:{governorates:['suez']}});
    const createBooking=status=>Booking.create({patientId:pp._id,patientUserId:patient._id,providerId:vp._id,providerUserId:provider._id,catalogId:catalog._id,status,scheduledAt:new Date(Date.now()+86400000),durationMinutes:60,address:{governorate:'suez',city:'Suez',street:'Test street'},priceSnapshot:150,currencySnapshot:'EGP',bookingType:'from_offer'});
    const b=await createBooking('confirmed'),pending=await createBooking('pending_provider'),cancelled=await createBooking('confirmed');
    const [ps,vs,xs]=await Promise.all([issueSession(patient),issueSession(provider),issueSession(outsider)]);
    server=app.listen(0,'127.0.0.1');await new Promise((resolve,reject)=>{server.once('listening',resolve);server.once('error',reject);});const base=`http://127.0.0.1:${server.address().port}/api`;
    async function req(token,path,method='GET',body,status=200){const response=await fetch(base+path,{method,headers:{...(token?{Authorization:`Bearer ${token.accessToken}`}:{ }),...(body?{'Content-Type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{})});const json=await response.json();assert.equal(response.status,status,`Unexpected response for ${method} ${path}: ${json.code||''}`);return json.data||json;}
    const endpoint='/chat';
    await req(null,`${endpoint}/conversations`,'GET',null,401);
    await req(xs,`${endpoint}/by-booking/${b._id}`,'GET',null,404);await req(ps,`${endpoint}/by-booking/${pending._id}`,'GET',null,409);
    const [a,z]=await Promise.all([req(ps,`${endpoint}/by-booking/${b._id}`),req(vs,`${endpoint}/by-booking/${b._id}`)]);const cid=a.conversation.id;assert.equal(cid,z.conversation.id);assert.equal(await Conversation.countDocuments({bookingId:b._id}),1);
    const thread=`${endpoint}/conversations/${cid}`;assert.ok((await req(ps,`${endpoint}/conversations?search=Test`)).conversations.some(c=>c.id===cid));assert.equal((await req(xs,`${endpoint}/unread-count`)).unread,0);
    await req(xs,`${thread}/messages`,'GET',null,404);await req(xs,`${thread}/messages`,'POST',{body:'Unauthorized'},404);
    const change=await req(vs,`${endpoint}/changes`);const awaiting=req(vs,`${endpoint}/changes?since=${change.revision}`);const key=randomUUID();const first=await req(ps,`${thread}/messages`,'POST',{body:'Patient message',clientMessageId:key},201);assert.equal((await awaiting).changed,true);
    const retry=await req(ps,`${thread}/messages`,'POST',{body:'Patient message',clientMessageId:key});assert.equal(retry.message.id,first.message.id);assert.equal(await Message.countDocuments({conversationId:cid}),1);assert.equal((await req(vs,`${endpoint}/unread-count`)).unread,1);
    const received=await req(vs,`${thread}/messages`);assert.equal(received.messages[0].body,'Patient message');assert.equal(received.messages[0].mine,false);
    await req(vs,`${thread}/delivered`,'POST',{messageIds:[first.message.id]});assert.ok((await req(ps,`${thread}/messages`)).messages[0].deliveredAt);assert.equal((await req(vs,`${endpoint}/unread-count`)).unread,1);
    await req(vs,`${thread}/read`,'POST',{messageIds:[first.message.id]});assert.ok((await req(ps,`${thread}/messages`)).messages[0].readAt);assert.equal((await req(vs,`${endpoint}/unread-count`)).unread,0);
    const reply=await req(vs,`${thread}/messages`,'POST',{body:'Provider reply',clientMessageId:randomUUID()},201);assert.equal((await req(ps,`${thread}/messages?limit=1`)).messages[0].id,reply.message.id);assert.equal((await req(ps,`${thread}/messages?before=${reply.message.id}`)).messages[0].id,first.message.id);
    assert.equal(await Notification.countDocuments({type:'chat_message',referenceId:b._id}),2);
    // Existing time proposal does not alter booking status. Exercise its actual API contract via service.
    const bookingService=require('../src/services/booking.service');const proposedAt=new Date(Date.now()+3*86400000);await bookingService.proposeTime(provider._id,b._id,proposedAt);assert.equal((await req(ps,thread)).conversation.canSend,true);
    await Booking.updateOne({_id:b._id},{$set:{scheduledAt:proposedAt,timeProposalId:null}});assert.equal((await req(vs,thread)).conversation.canSend,true);
    // Isolate the terminal-status integration from financial ledger rules: direct fixture status update, not full Feature 09 completion E2E.
    await Booking.updateOne({_id:b._id},{$set:{status:'completed',completedAt:new Date()}});assert.equal((await req(vs,thread)).conversation.canSend,false);for(const token of [ps,vs])await req(token,`${thread}/messages`,'POST',{body:'Forbidden',clientMessageId:randomUUID()},409);assert.equal((await req(ps,`${thread}/messages`)).messages.length,2);
    const cc=(await req(ps,`${endpoint}/by-booking/${cancelled._id}`)).conversation.id;await req(ps,`/chat/conversations/${cc}/messages`,'POST',{body:'Before cancellation',clientMessageId:randomUUID()},201);await bookingService.cancelBooking(patient._id,cancelled._id,'Test cancellation','patient');assert.equal((await req(vs,`/chat/conversations/${cc}`)).conversation.canSend,false);await req(vs,`/chat/conversations/${cc}/messages`,'POST',{body:'Forbidden'},409);assert.equal((await req(vs,`/chat/conversations/${cc}/messages`)).messages.length,1);
    const fresh=await issueSession(patient);assert.equal((await req(fresh,`${thread}/messages`)).messages.length,2);
  }finally{if(server)await new Promise(resolve=>server.close(resolve));if(mongoose.connection.readyState===1&&mongoose.connection.name===dbName)await mongoose.connection.dropDatabase();await mongoose.disconnect();}
});
