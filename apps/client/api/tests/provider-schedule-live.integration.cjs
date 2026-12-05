const {test}=require('node:test');const assert=require('node:assert/strict');const {randomUUID}=require('node:crypto');
const uri=process.env.TEST_MONGO_URI;
test('live MongoDB schedule ranges, eligibility, unscheduled, ownership and reschedule placement',{skip:!uri},async()=>{
  // Reject production/remote connections. Always use a fresh test database.
  if (!/^mongodb:\/\/(?:127\.0\.0\.1|localhost):\d+\/(?:\?[^@]*|)$/.test(uri)) throw Error('Only a loopback test replica set URI is allowed.');
  const mongoose=require('mongoose');const User=require('../src/models/User');const Provider=require('../src/models/ProviderProfile');const Patient=require('../src/models/PatientProfile');const Catalog=require('../src/models/ServiceCatalog');const Access=require('../src/models/ServiceAccess');const {PatientRequest}=require('../src/models/PatientRequest');const {Booking}=require('../src/models/Booking');const {Offer}=require('../src/models/Offer');const market=require('../src/services/marketplace.service');const booking=require('../src/services/booking.service');const {cairoParts}=require('../src/utils/cairoTime');
  const dbName=`tabibi_schedule_test_${randomUUID().replaceAll('-','')}`;
  try{
    await mongoose.connect(uri,{dbName,serverSelectionTimeoutMS:5000});assert.ok((await mongoose.connection.db.admin().command({hello:1})).setName,'Replica set required');
    await Promise.all([User,Provider,Patient,Catalog,Access,PatientRequest,Booking,Offer].map(m=>m.init()));
    const user=role=>User.create({email:`${randomUUID()}@example.invalid`,googleId:randomUUID(),role,emailVerified:true,isActive:true});
    const [patientUser,providerUser,otherUser]=await Promise.all([user('patient'),user('provider'),user('provider')]);
    const patient=await Patient.create({userId:patientUser._id,fullName:'Schedule test patient',dateOfBirth:new Date('1990-01-01'),gender:'female',location:{governorate:'suez',city:'Suez'},identityStatus:'verified'});
    const makeProvider=u=>Provider.create({userId:u._id,professionId:new mongoose.Types.ObjectId(),fullName:'Schedule test provider',isApproved:true,isAvailable:true,serviceArea:[{governorate:'suez'}]});
    const [provider,other]=await Promise.all([makeProvider(providerUser),makeProvider(otherUser)]);
    const catalog=await Catalog.create({code:randomUUID(),nameEn:'Schedule test care',status:'published',isActive:true,pricing:{minPrice:100,currency:'EGP',deliveryType:'home_visit'},coverage:{governorates:['suez']}});
    await Access.create({providerId:provider._id,providerUserId:providerUser._id,catalogId:catalog._id,status:'approved',assessment:{result:'passed'}});
    const now=Date.now(),dateFrom=cairoParts(now+86400000).date,dateTo=new Date(Date.parse(`${dateFrom}T00:00:00Z`)+30*86400000).toISOString().slice(0,10);
    const range={dateFrom,dateTo,limit:50};
    const inRange=new Date(now+3*86400000),outOfRange=new Date(now+40*86400000);
    const requestBase={patientId:patient._id,patientUserId:patientUser._id,catalogId:catalog._id,type:'public',status:'open',description:'Schedule test request',address:{governorate:'suez',city:'Suez',street:'Private test address'},expiresAt:new Date(now+86400000)};
    const [inside,outside]=await Promise.all([PatientRequest.create({...requestBase,preferredTime:{from:inRange}}),PatientRequest.create({...requestBase,preferredTime:{from:outOfRange}})]);
    // Simulate a legacy missing preferred date, without changing production validation or schema.
    const unscheduled=await PatientRequest.collection.insertOne({...requestBase,preferredTime:{from:null},createdAt:new Date(),updatedAt:new Date()});
    const feed=await market.getAvailableRequests(providerUser._id,range);
    assert.deepEqual(feed.requests.map(r=>String(r.id)),[String(inside._id)]);assert.equal(feed.requests[0].address,undefined);assert.equal(feed.requests[0].patientUserId,undefined);assert.equal(feed.requests[0].service.deliveryType,'home_visit');
    assert.equal((await market.getAvailableRequests(otherUser._id,range)).requests.length,0);
    assert.deepEqual((await market.getAvailableRequests(providerUser._id,{unscheduled:'true'})).requests.map(r=>String(r.id)),[String(unscheduled.insertedId)]);
    assert.equal(String((await market.getRequestDetailForProvider(inside._id,providerUser._id)).request.id),String(inside._id));await assert.rejects(market.getRequestDetailForProvider(inside._id,otherUser._id),{statusCode:403});
    const bookingBase={patientId:patient._id,patientUserId:patientUser._id,catalogId:catalog._id,durationMinutes:60,address:requestBase.address,priceSnapshot:150,currencySnapshot:'EGP',status:'confirmed',bookingType:'from_offer'};
    const [own,otherBooking]=await Promise.all([Booking.create({...bookingBase,providerId:provider._id,providerUserId:providerUser._id,scheduledAt:inRange}),Booking.create({...bookingBase,providerId:other._id,providerUserId:otherUser._id,scheduledAt:inRange})]);
    assert.deepEqual((await booking.getProviderBookings(providerUser._id,range)).bookings.map(r=>String(r._id)),[String(own._id)]);
    await assert.rejects(booking.getBookingDetails(providerUser._id,otherBooking._id),{statusCode:403});
    // Fixture update emulates a committed reschedule; it does not assert the actual proposal workflow.
    await Booking.updateOne({_id:own._id},{$set:{scheduledAt:outOfRange}});assert.equal((await booking.getProviderBookings(providerUser._id,range)).bookings.length,0);
    await Booking.updateOne({_id:own._id},{$set:{scheduledAt:inRange,status:'cancelled'}});assert.equal((await booking.getProviderBookings(providerUser._id,range)).bookings[0].status,'cancelled');
    assert.ok(outside._id);
  }finally{if(mongoose.connection.readyState===1&&mongoose.connection.name===dbName)await mongoose.connection.dropDatabase();await mongoose.disconnect();}
});
