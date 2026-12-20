const mongoose=require('mongoose');
const {Booking}=require('../models/Booking');
const Journal=require('../models/SimulationTransaction');
const {simulate,allocation,toMinor}=require('../utils/paymentSimulation');
const {httpError,isObjectId,pageOf}=require('../utils/httpError');
const {sendNotification}=require('./notification.service');
const enabled=()=>{if(process.env.PAYMENT_SIMULATION_ENABLED!=='true')throw httpError(503,'Payment simulator is disabled.','SIMULATION_DISABLED');};
const tx=async work=>{const s=await mongoose.startSession();try{return await s.withTransaction(()=>work(s));}catch(e){if(e.code===20||e.codeName==='IllegalOperation')throw httpError(503,'Simulation requires a transaction-capable database.','TRANSACTIONS_REQUIRED');throw e;}finally{await s.endSession();}};
const refs=b=>({bookingId:b._id,patientUserId:b.patientUserId,providerUserId:b.providerUserId,providerId:b.providerId,offerId:b.offerId,currency:'EGP'});
async function pay(userId,id,body){
 enabled(); if(!isObjectId(id))throw httpError(404,'Booking not found.','NOT_FOUND');
 if(typeof body.attemptId!=='string'||!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(body.attemptId))throw httpError(400,'Invalid attempt reference.','VALIDATION_ERROR');
 const result=simulate(body); const key=`payment:${id.toLowerCase()}:${body.attemptId.toLowerCase()}`;
 const outcome=await tx(async s=>{
  const b=await Booking.findOne({_id:id,patientUserId:userId}).session(s);
  if(!b)throw httpError(404,'Booking not found.','NOT_FOUND');
  const prior=await Journal.findOne({key}).session(s).lean();
  if(prior)return {transaction:prior,bookingStatus:b.status};
  const paid=await Journal.findOne({bookingId:id,kind:'payment',result:'success'}).session(s).lean();
  if(paid)return {transaction:paid,bookingStatus:b.status};
  if(b.status!=='pending_payment'||b.paymentMethod!=='visa_simulation'||b.currencySnapshot!=='EGP'||new Date(b.scheduledAt)<=new Date())throw httpError(409,'Booking is not payable.','BOOKING_NOT_PAYABLE');
  if(result==='success') {
   const {provider}=await require('./marketplace.service').checkProviderEligibility(b.providerUserId,b.catalogId,s);
   const eligibility=require('./providerEligibility.service');
   if(String(provider._id)!==String(b.providerId)||!eligibility.coversGovernorate(provider,b.address?.governorate)||!eligibility.isAvailableAt(provider,b.scheduledAt))throw httpError(409,'Provider changed.','BOOKING_NOT_PAYABLE');
   // Serialize checkout with other checkout and withdrawal operations for this provider.
   await mongoose.connection.collection('providerprofiles').updateOne({_id:b.providerId},{$inc:{simulationFinanceVersion:1}},{session:s});
   const end=new Date(new Date(b.scheduledAt).getTime()+b.durationMinutes*60000);
   const overlap=await Booking.exists({providerId:b.providerId,_id:{$ne:b._id},status:{$in:['pending_provider','confirmed','upcoming','provider_on_the_way','arrived','in_progress']},$and:[{$or:[{status:{$ne:'in_progress'}},{visitEndedAt:null}]}],$expr:{$and:[{$lt:['$scheduledAt',end]},{$gt:[{$add:['$scheduledAt',{$multiply:['$durationMinutes',60000]}]},b.scheduledAt]}]}}).session(s);
   if(overlap)throw httpError(409,'Appointment no longer available.','SLOT_COLLISION');
  }
  const amount=toMinor(b.priceSnapshot);
  const setting=await mongoose.connection.collection('platformsettings').findOne({key:'commission_rate'},{session:s});
  // Existing Admin default contract is 10% when no setting exists.
  const split=allocation(amount,setting?setting.value:0.1);
  const now=new Date();
  // Serialize attempts, cancellations and all booking writes on the same document.
  const update=await Booking.updateOne({_id:id,status:'pending_payment'},result==='success'?{$set:{status:'confirmed',paymentStatus:'paid_simulation',commissionRateSnapshot:split.rate,commissionAmountSnapshot:split.commission/100},$inc:{paymentAttemptVersion:1},$push:{statusHistory:{from:'pending_payment',to:'confirmed',actor:'patient',actorId:userId,timestamp:now}}}:{$inc:{paymentAttemptVersion:1}},{session:s,runValidators:true});
  if(!update.modifiedCount)throw httpError(409,'Booking changed.','STATUS_CHANGED');
  const [transaction]=await Journal.create([{...refs(b),kind:'payment',result,key,...(result==='success'?split:{amount,commission:0,net:0,rate:split.rate})}],{session:s});
  if(result==='success')for(const [uid,role] of [[b.patientUserId,'patient'],[b.providerUserId,'provider']])await sendNotification({userId:uid,role,type:'booking_confirmed',title:'تم تأكيد الحجز',titleEn:'Booking confirmed',body:'تم تأكيد الدفع التجريبي',bodyEn:'Simulated payment confirmed',referenceType:'booking',referenceId:b._id},{session:s});
  return {transaction,bookingStatus:result==='success'?'confirmed':b.status};
 });
 // Strip internal identifiers and idempotency keys from the checkout response.
 const row=outcome.transaction;
 return {bookingStatus:outcome.bookingStatus,transaction:{_id:row._id,kind:row.kind,result:row.result,amount:row.amount,currency:row.currency,createdAt:row.createdAt}};
}
async function move(b,kind,s,reason){
 const payment=await Journal.findOne({bookingId:b._id,kind:'payment',result:'success'}).session(s).lean();
 if(!payment||b.paymentStatus!=='paid_simulation')throw httpError(409,'Missing payment allocation.','FINANCE_INCONSISTENT');
 if(await Journal.exists({bookingId:b._id,kind:{$in:['settlement','refund']},result:'success'}).session(s))throw httpError(409,'Payment already settled or refunded.','FINANCE_INCONSISTENT');
 await Journal.create([{...refs(b),kind,result:'success',key:`${kind}:${b._id}`,originalPaymentId:payment._id,amount:payment.amount,commission:payment.commission,net:payment.net,rate:payment.rate,reason}],{session:s});
}
async function history(userId,role,query){const {page,limit,skip}=pageOf(query);const filter={[`${role}UserId`]:userId};if(role==='provider')filter.result='success';else filter.kind={$in:['payment','refund']};const [rows,total]=await Promise.all([Journal.find(filter).select("bookingId kind result amount commission net rate currency originalPaymentId payoutMethod createdAt").sort({createdAt:-1,_id:-1}).skip(skip).limit(limit).lean(),Journal.countDocuments(filter)]);return {rows:role==='patient'?rows.map(({commission,net,rate,...row})=>row):rows,total,page,limit};}
async function totals(filter,session=null){
 const q=Journal.aggregate([{$match:filter},{$group:{_id:{kind:'$kind',result:'$result'},amount:{$sum:'$amount'},net:{$sum:'$net'},commission:{$sum:'$commission'},count:{$sum:1}}}]);
 return await (session?q.session(session):q);
}
function summarize(rows){
 const by=kind=>rows.find(r=>r._id.kind===kind&&r._id.result==='success')||{amount:0,net:0,commission:0,count:0};
 const p=by('payment'),s=by('settlement'),r=by('refund'),w=by('withdrawal');
 return {pending:p.net-s.net-r.net,available:s.net-w.amount,earnings:s.net,commission:s.commission,pendingCommission:p.commission-s.commission-r.commission,withdrawals:w.amount,refunds:r.amount,paymentVolume:p.amount,successCount:p.count,failedCount:rows.filter(r=>r._id.kind==='payment'&&r._id.result!=='success').reduce((n,r)=>n+r.count,0)};
}
async function wallet(userId){const provider=await require('../models/ProviderProfile').findOne({userId}).select('_id').lean();if(!provider)throw httpError(404,'Provider profile not found.','NOT_FOUND');return summarize(await totals({providerId:provider._id}));}
async function withdraw(userId,body){
 enabled();if(!Number.isSafeInteger(body.amountMinor)||body.amountMinor<=0||body.payoutMethod!=='test-visa-1234'||typeof body.attemptId!=='string'||!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(body.attemptId))throw httpError(400,'Invalid simulated withdrawal.','VALIDATION_ERROR');
 return tx(async s=>{
  const provider=await require('../models/ProviderProfile').findOne({userId}).session(s).lean();if(!provider)throw httpError(404,'Provider profile not found.','NOT_FOUND');
  await mongoose.connection.collection('providerprofiles').updateOne({_id:provider._id},{$inc:{simulationFinanceVersion:1}},{session:s});
  const key=`withdrawal:${provider._id}:${body.attemptId.toLowerCase()}`;const prior=await Journal.findOne({key}).session(s).lean();if(prior){if(prior.amount!==body.amountMinor)throw httpError(409,'Withdrawal attempt amount changed.','ATTEMPT_CONFLICT');return prior;}
  const balance=summarize(await totals({providerId:provider._id},s));if(balance.pending<0||balance.available<body.amountMinor)throw httpError(409,'Insufficient available simulated balance.','INSUFFICIENT_AVAILABLE');
  const [row]=await Journal.create([{providerId:provider._id,providerUserId:userId,kind:'withdrawal',result:'success',key,amount:body.amountMinor,net:0,commission:0,payoutMethod:'test-visa-1234'}],{session:s});return row;
 });
}
module.exports={pay,move,history,wallet,withdraw,summarize};
