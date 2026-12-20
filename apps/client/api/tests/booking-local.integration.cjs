// Opt-in: TEST_MONGO_URI=mongodb://127.0.0.1:27017/?replicaSet=rs0 node --test tests/booking-local.integration.cjs
// Never uses MONGO_URI/.env; explicitly refuses remote hosts and uses a new isolated database.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const uri = process.env.TEST_MONGO_URI;
test('public request, booking, visit verification/completion, access control and chat on real MongoDB', {skip: !uri}, async () => {
  if (!/^mongodb:\/\/(?:127\.0\.0\.1|localhost):\d+\/(?:\?[^@]*|)$/.test(uri)) throw new Error('Only a loopback test replica set URI is allowed.');
  const mongoose = require('mongoose');
  const User = require('../src/models/User');
  const Patient = require('../src/models/PatientProfile');
  const Provider = require('../src/models/ProviderProfile');
  const Catalog = require('../src/models/ServiceCatalog');
  const Access = require('../src/models/ServiceAccess');
  const { PatientRequest } = require('../src/models/PatientRequest');
  const { Offer } = require('../src/models/Offer');
  const { Booking } = require('../src/models/Booking');
  const Conversation = require('../src/models/Conversation');
  const Notification = require('../src/models/Notification');
  const request = require('../src/services/request.service');
  const market = require('../src/services/marketplace.service');
  const booking = require('../src/services/booking.service');
  const chat = require('../src/services/chat.service');
  const dbName = `tabibi_booking_test_${randomUUID().replaceAll('-','')}`;
  try {
    await mongoose.connect(uri,{dbName,serverSelectionTimeoutMS:5000});
    assert.ok((await mongoose.connection.db.admin().command({hello:1})).setName,'Replica set required');
    for (const model of [User,Patient,Provider,Catalog,Access,PatientRequest,Offer,Booking,Conversation,Notification]) await model.init();
    const createUser = role => User.create({email:`${randomUUID()}@example.invalid`,googleId:randomUUID(),role,emailVerified:true,isActive:true});
    const patient=await createUser('patient'), outsider=await createUser('patient');
    await Patient.create({userId:patient._id,fullName:'Test patient',dateOfBirth:new Date('1990-01-01'),gender:'female',location:{governorate:'suez',city:'Suez'},identityStatus:'verified'});
    const catalog=await Catalog.create({code:randomUUID(),nameEn:'Test care',status:'published',isActive:true,pricing:{minPrice:100,currency:'EGP'},coverage:{governorates:['suez']}});
    const providers=[];
    for(let i=0;i<3;i++){const user=await createUser('provider');const profile=await Provider.create({userId:user._id,professionId:new mongoose.Types.ObjectId(),fullName:`Provider ${i}`,isApproved:true,serviceArea:[{governorate:'suez'}]});await Access.create({providerId:profile._id,providerUserId:user._id,catalogId:catalog._id,status:'approved',assessment:{result:'passed'}});providers.push(user);}
    const when=new Date(Date.now()+48*3600000);
    const {request:created}=await request.createServiceRequest(patient._id,{catalogId:catalog._id,description:'Test home care service',address:{governorate:'suez',city:'Suez',street:'Test address'},preferredTime:{from:when.toISOString()},budget:150});
    assert.ok((await market.getAvailableRequests(providers[0]._id)).requests.some(x=>String(x.id)===String(created._id)));
    const submitted=[];
    for(const p of providers) submitted.push(await market.applyToRequest(created._id,p._id,{price:150,availableAt:when.toISOString(),durationMinutes:60}));
    assert.equal((await market.getRequestOffers(created._id,patient._id)).offers.length,3);
    await assert.rejects(()=>market.getRequestOffers(created._id,outsider._id),e=>e.statusCode===404);
    await assert.rejects(()=>market.applyToRequest(created._id,providers[0]._id,{price:150,availableAt:when.toISOString(),durationMinutes:60}),e=>e.statusCode===409);
    const attempts=await Promise.allSettled(submitted.slice(0,2).map(s=>market.selectOffer(created._id,s.offer._id,patient._id)));
    assert.equal(attempts.filter(x=>x.status==='fulfilled').length,1);
    assert.equal(await Booking.countDocuments({requestId:created._id}),1);
    assert.equal(await Offer.countDocuments({requestId:created._id,status:'accepted'}),1);
    assert.equal(await Offer.countDocuments({requestId:created._id,status:'closed'}),2);
    const b=await Booking.findOne({requestId:created._id});const winner=providers.find(p=>String(p._id)===String(b.providerUserId));
    assert.equal(b.status,'pending_payment');
    await assert.rejects(()=>chat.getByBooking(patient,b._id),e=>e.code==='CHAT_UNAVAILABLE');
    process.env.PAYMENT_SIMULATION_ENABLED='true';
    const payment=require('../src/services/paymentSimulation.service');
    await require('../src/models/SimulationTransaction').init();
    const credentials={cardholder:'TABIBI GO TEST',expiry:'12/30',cvv:'123'};
    const declined=await payment.pay(patient._id,String(b._id),{...credentials,cardNumber:'4000000000000002',attemptId:randomUUID()});
    assert.equal(declined.transaction.result,'declined');
    assert.equal((await Booking.findById(b._id)).status,'pending_payment');
    const paid=await payment.pay(patient._id,String(b._id),{...credentials,cardNumber:'4111111111111111',attemptId:randomUUID()});
    assert.equal(paid.bookingStatus,'confirmed');
    assert.equal((await booking.getPatientBookings(patient._id)).bookings.length,1);
    assert.equal((await booking.getProviderBookings(winner._id)).bookings.length,1);
    await assert.rejects(()=>booking.getBookingDetails(outsider._id,b._id),e=>e.statusCode===403);
    const conversation=await chat.getByBooking(patient,b._id);
    await assert.rejects(()=>chat.getByBooking(outsider,b._id),e=>e.statusCode===404);
    await chat.sendMessage(patient,conversation.id,{body:'Test appointment message'});
    assert.ok((await chat.listMessages(winner,conversation.id)).messages.some(m=>m.body==='Test appointment message'));
    await assert.rejects(()=>booking.advanceBookingStatus(b._id,'completed',winner._id,'provider'),e=>e.code==='VISIT_COMPLETION_REQUIRED');
    const challenge = {
      challengeId: randomUUID(),
      tokenHash: randomUUID(),
      codeHash: randomUUID(),
      expiresAt: new Date(Date.now() + 5 * 60 * 1000)
    };
    await booking.issueStartChallenge(patient._id, b._id, challenge);
    const started = await booking.transitionVerifiedVisit({
      bookingId: b._id,
      providerUserId: winner._id,
      action: 'start',
      method: 'manual',
      credential: { challengeId: challenge.challengeId, field: 'codeHash', hash: challenge.codeHash }
    });
    assert.equal(started.status,'in_progress');
    const completed = await booking.completeVisit(winner._id,b._id);
    assert.equal(completed.status,'completed');
    assert.equal(completed.completionMethod,'provider_end_visit');
    assert.ok(completed.visitEndedAt);
    assert.ok(completed.actualVisitDurationSeconds >= 0);
    const completedRecord=await Booking.findById(b._id);
    assert.equal(completedRecord.paymentStatus,'paid_simulation');
    assert.ok(completedRecord.visitVerificationHistory.some(entry=>entry.action==='visit_completed'&&entry.method==='provider_end_visit'));
    // Selection notifications now commit with the booking transaction.
    for(let i=0;i<30&&await Notification.countDocuments({type:'booking_confirmed',referenceId:b._id})<2;i++) await new Promise(resolve=>setTimeout(resolve,100));
    assert.equal(await Notification.countDocuments({type:'booking_confirmed',referenceId:b._id}),2);
    const closed=await Offer.find({requestId:created._id,status:'closed'}).select('_id');
    assert.equal(await Notification.countDocuments({type:'offer_closed',referenceType:'offer',referenceId:{$in:closed.map(o=>o._id)}}),2);
    const replay=await market.selectOffer(created._id,b.offerId,patient._id);assert.equal(replay.replayed,true);assert.equal(await Booking.countDocuments({requestId:created._id}),1);assert.equal(await Notification.countDocuments({type:'booking_confirmed',referenceId:b._id}),2);
  } finally {
    if(mongoose.connection.readyState===1 && mongoose.connection.name===dbName) await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
  }
});
