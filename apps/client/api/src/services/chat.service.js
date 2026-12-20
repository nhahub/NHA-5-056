// One booking = one conversation. Booking is the authoritative lifecycle, never a second mutable chat status.
const mongoose = require('mongoose');
const { createHash } = require('node:crypto');
const Conversation = require('../models/Conversation');
const ChatMessage = require('../models/ChatMessage');
const { Booking } = require('../models/Booking');
const PatientProfile = require('../models/PatientProfile');
const ProviderProfile = require('../models/ProviderProfile');
const ServiceCatalog = require('../models/ServiceCatalog');
const { sendNotification } = require('./notification.service');
const { httpError, isObjectId, readText, pageOf, escapeRegex } = require('../utils/httpError');
const { ACTIVE_CHAT_STATUSES, HISTORICAL_CHAT_STATUSES, canSend, wasConfirmed, participantField, assertParticipant, receiptIds, validateClientId, cursorFilter } = require('../utils/chatPolicy');
const { waitForChange, signalChange } = require('../utils/chatChanges');
const objectId = id => new mongoose.Types.ObjectId(String(id));
const opposite = role => role === 'patient' ? 'provider' : 'patient';
// Never return a raw patient storage URL; the first-party route rechecks the booking relationship.
const protectedPatientPhoto = (profile) => {
  if (!profile?.photoUrl || !isObjectId(String(profile._id))) return null;
  try {
    const url = new URL(profile.photoUrl, 'https://tabibi.invalid');
    const route = `/api/profiles/patient-photo/${profile._id}`;
    if (url.pathname !== route || !['http:', 'https:'].includes(url.protocol)) return null;
    const version = url.searchParams.get('v');
    return `${route}${version && /^[a-zA-Z0-9-]{1,64}$/.test(version) ? `?v=${version}` : ''}`;
  } catch { return null; }
};
const publicMessage = (m, role) => ({ id: m._id, body: m.body, senderRole: m.senderRole, mine: m.senderRole === role, createdAt: m.createdAt, deliveredAt: m.deliveredAt || null, readAt: m.readAt || null, clientMessageId: m.senderRole === role ? m.clientMessageId : undefined });

async function transaction(work) {
  const session = await mongoose.startSession();
  try { return await session.withTransaction(() => work(session)); }
  catch (error) {
    if (error.code === 20 || error.codeName === 'IllegalOperation') throw httpError(503,'Chat requires a transaction-capable database.','TRANSACTIONS_REQUIRED');
    throw error;
  } finally { await session.endSession(); }
}

// Lazy repair covers pre-existing confirmed bookings and missed post-commit creation. No invented messages.
async function ensureConversation(booking) {
  const existing = await Conversation.findOne({bookingId:booking._id}).lean();
  if (existing) return existing;
  if (!wasConfirmed(booking) || (!canSend(booking) && !HISTORICAL_CHAT_STATUSES.includes(booking.status))) throw httpError(409,'Chat is not available for this booking.','CHAT_UNAVAILABLE');
  try {
    return await Conversation.findOneAndUpdate({bookingId:booking._id}, {$setOnInsert:{bookingId:booking._id,patientUserId:booking.patientUserId,providerUserId:booking.providerUserId,patientId:booking.patientId,providerId:booking.providerId,catalogId:booking.catalogId,lastMessageAt:booking.createdAt || new Date()}}, {upsert:true,returnDocument:'after',setDefaultsOnInsert:true}).lean();
  } catch (error) {
    if (error.code === 11000) return Conversation.findOne({bookingId:booking._id}).lean();
    throw error;
  }
}
async function loadConversation(user,id,session=null) {
  participantField(user);
  if (!isObjectId(id)) throw httpError(404,'Conversation not found.','NOT_FOUND');
  const conversation = await Conversation.findById(id).session(session).lean();
  const booking = conversation && await Booking.findById(conversation.bookingId).session(session).lean();
  const role = assertParticipant(user,conversation,booking);
  return {conversation,booking,role};
}
// This lookup is restricted by booking participants BEFORE matching conversations, and rejects stale participant mappings.
function ownedBookings(user) { return { [participantField(user)]:objectId(user._id) }; }
function bookingInboxPipeline(user) {
  return [{$match:ownedBookings(user)},{$lookup:{from:'conversations',localField:'_id',foreignField:'bookingId',as:'conversation'}},{$set:{conversation:{$first:'$conversation'}}},{$match:{$or:[
    {status:{$in:[...ACTIVE_CHAT_STATUSES,'completed']}},
    {status:{$in:HISTORICAL_CHAT_STATUSES},$or:[{bookingType:'from_offer',paymentMethod:{$ne:'visa_simulation'}},{'statusHistory.from':{$in:ACTIVE_CHAT_STATUSES}},{'statusHistory.to':{$in:ACTIVE_CHAT_STATUSES}},{'conversation._id':{$exists:true}}]}
  ]}},{$match:{$or:[{'conversation._id':{$exists:false}},{$expr:{$and:[{$eq:['$conversation.patientUserId','$patientUserId']},{$eq:['$conversation.providerUserId','$providerUserId']}]}}]}},{$set:{chatSortAt:{$ifNull:['$conversation.lastMessageAt','$createdAt']}}}];
}
async function shapeConversations(entries,role) {
  if (!entries.length) return [];
  const conversations=entries.map(x=>x.conversation);
  const [patients,providers,catalogs,unread]=await Promise.all([
    PatientProfile.find({_id:{$in:entries.map(x=>x.booking.patientId).filter(Boolean)}}).select('fullName photoUrl').lean(),
    ProviderProfile.find({_id:{$in:entries.map(x=>x.booking.providerId).filter(Boolean)}}).select('fullName photoUrl').lean(),
    ServiceCatalog.find({_id:{$in:entries.map(x=>x.booking.catalogId).filter(Boolean)}}).select('nameAr nameEn').lean(),
    ChatMessage.aggregate([{$match:{conversationId:{$in:conversations.map(c=>c._id)},senderRole:opposite(role),readAt:null}},{$group:{_id:'$conversationId',count:{$sum:1}}}])
  ]);
  const map=rows=>new Map(rows.map(r=>[String(r._id),r]));
  const p=map(patients),v=map(providers),s=map(catalogs),u=map(unread);
  return entries.map(({conversation:c,booking:b})=>{
    const profile=role==='patient'?v.get(String(b.providerId)):p.get(String(b.patientId));
    const catalog=s.get(String(b.catalogId));
    return {id:c._id,bookingId:b._id,other:{name:profile?.fullName||null,photoUrl:role==='patient'?profile?.photoUrl||null:protectedPatientPhoto(profile)},service:catalog?{nameAr:catalog.nameAr,nameEn:catalog.nameEn}:null,booking:{status:b.status,scheduledAt:b.scheduledAt},canSend:canSend(b),lastMessage:c.lastMessage||null,lastMessageAt:c.lastMessageAt,unread:u.get(String(c._id))?.count||0};
  });
}
async function listConversations(user,query={}) {
  const {page,limit,skip}=pageOf(query);
  const filter=String(query.scope||'all');
  if (!['all','active','closed'].includes(filter)) throw httpError(400,'Invalid chat filter.','VALIDATION_ERROR');
  const pipeline=bookingInboxPipeline(user);
  if(filter!=='all')pipeline.push({$match:{status:{$in:filter==='active'?ACTIVE_CHAT_STATUSES:HISTORICAL_CHAT_STATUSES}}});
  const search=readText(query.search,'search',{max:100});
  if(search){
    const re=new RegExp(escapeRegex(search),'i');
    pipeline.push({$lookup:{from:user.role==='patient'?'providerprofiles':'patientprofiles',localField:user.role==='patient'?'providerId':'patientId',foreignField:'_id',as:'otherProfile',pipeline:[{$project:{fullName:1}}]}},{$lookup:{from:'servicecatalogs',localField:'catalogId',foreignField:'_id',as:'serviceLabel',pipeline:[{$project:{nameAr:1,nameEn:1}}]}},{$match:{$or:[{'otherProfile.fullName':re},{'serviceLabel.nameAr':re},{'serviceLabel.nameEn':re}]}});
  }
  const [result]=await Booking.aggregate([...pipeline,{$facet:{rows:[{$sort:{chatSortAt:-1,_id:-1}},{$skip:skip},{$limit:limit},{$project:{_id:1,status:1,statusHistory:1,bookingType:1,paymentMethod:1,patientUserId:1,providerUserId:1,patientId:1,providerId:1,catalogId:1,scheduledAt:1,createdAt:1,conversation:1}}],count:[{$count:'total'}]}}]);
  const entries=await Promise.all((result?.rows||[]).map(async booking=>({booking,conversation:booking.conversation?._id?booking.conversation:await ensureConversation(booking)})));
  const total=result?.count?.[0]?.total||0;
  return {conversations:await shapeConversations(entries,user.role),pagination:{page,limit,total,pages:Math.ceil(total/limit)}};
}
async function unreadCount(user) {
  const [row]=await Booking.aggregate([...bookingInboxPipeline(user),{$match:{'conversation._id':{$exists:true}}},{$lookup:{from:'chatmessages',let:{cid:'$conversation._id'},pipeline:[{$match:{$expr:{$eq:['$conversationId','$$cid']},senderRole:opposite(user.role),readAt:null}},{$count:'n'}],as:'counts'}},{$group:{_id:null,n:{$sum:{$ifNull:[{$first:'$counts.n'},0]}}}}]);
  return row?.n||0;
}
async function getConversation(user,id) {const {conversation,booking,role}=await loadConversation(user,id);return (await shapeConversations([{conversation,booking}],role))[0];}
async function getByBooking(user,id) {
  if(!isObjectId(id))throw httpError(404,'Booking not found.','NOT_FOUND');
  const booking=await Booking.findOne({_id:id,[participantField(user)]:user._id}).lean();
  if(!booking)throw httpError(404,'Booking not found.','NOT_FOUND');
  const conversation=await ensureConversation(booking);
  return getConversation(user,String(conversation._id));
}
async function listMessages(user,id,query={}) {
  const {conversation,role}=await loadConversation(user,id);
  const limit=Math.min(Math.max(parseInt(query.limit,10)||50,1),100);
  if ((query.before && !isObjectId(query.before)) || (query.after && !isObjectId(query.after)) || (query.before&&query.after))throw httpError(400,'Invalid message cursor.','VALIDATION_ERROR');
  const filter={conversationId:conversation._id};
  if(query.before||query.after){
    const cursor=await ChatMessage.findOne({conversationId:conversation._id,_id:query.before||query.after}).select('_id sequence').lean();
    if(!cursor)throw httpError(400,'Invalid message cursor.','VALIDATION_ERROR');
    Object.assign(filter,cursorFilter(cursor,!!query.after));
  }
  const order=query.after?1:-1;
  const rows=await ChatMessage.find(filter).sort({sequence:order,_id:order}).limit(limit+1).lean();
  const more=rows.length>limit;const page=rows.slice(0,limit);if(!query.after)page.reverse();
  return {messages:page.map(m=>publicMessage(m,role)),hasMore:more,nextBefore:more&&!query.after?String(page[0]._id):null,nextAfter:more&&query.after?String(page.at(-1)._id):null,unread:await ChatMessage.countDocuments({conversationId:conversation._id,senderRole:opposite(role),readAt:null})};
}
async function sendMessage(user,id,{body,clientMessageId}={}) {
  const text=readText(body,'body',{min:1,max:2000,required:true});const key=validateClientId(clientMessageId);
  const result=await transaction(async session=>{
    const {conversation,booking,role}=await loadConversation(user,id,session);
    if(key){const old=await ChatMessage.findOne({conversationId:conversation._id,senderUserId:user._id,clientMessageId:key}).session(session).lean();if(old){if(old.body!==text)throw httpError(409,'Message reference was already used.','MESSAGE_CONFLICT');return {message:publicMessage(old,role),replayed:true};}}
    // Writing the same Booking row as completion/cancellation forces a transaction write conflict if racing.
    const fence=await Booking.findOneAndUpdate({_id:booking._id,[participantField(user)]:user._id,patientUserId:conversation.patientUserId,providerUserId:conversation.providerUserId,status:{$in:ACTIVE_CHAT_STATUSES}},{$inc:{chatWriteVersion:1}},{session,timestamps:false,returnDocument:'after'}).select('+chatWriteVersion').lean();
    if(!fence)throw httpError(409,'This conversation is closed.','CHAT_CLOSED');
    const [message]=await ChatMessage.create([{conversationId:conversation._id,senderUserId:user._id,senderRole:role,body:text,sequence:fence.chatWriteVersion,...(key?{clientMessageId:key}:{})}],{session});
    await Conversation.updateOne({_id:conversation._id},{$set:{lastMessage:{body:text.slice(0,140),senderRole:role,at:message.createdAt},lastMessageAt:message.createdAt},$inc:{revision:1,[`unread.${opposite(role)}`]:1}},{session});
    // No message body in notification; only recipient and booking link. Atomic with send, replay creates none.
    await sendNotification({userId:booking[`${opposite(role)}UserId`],role:opposite(role),type:'chat_message',title:'رسالة جديدة',titleEn:'New message',body:'لديك رسالة جديدة بخصوص حجزك.',bodyEn:'You have a new message about your booking.',referenceType:'booking',referenceId:booking._id},{session});
    return {message:publicMessage(message,role),replayed:false,participants:[booking.patientUserId,booking.providerUserId]};
  });
  if(!result.replayed)signalChange(result.participants);
  return {message:result.message,replayed:result.replayed};
}
async function markReceipt(user,id,body={},read=false) {
  const ids=receiptIds(body.messageIds);
  const result=await transaction(async session=>{
    const {conversation,role}=await loadConversation(user,id,session);
    const base={conversationId:conversation._id,_id:{$in:ids},senderRole:opposite(role)};
    const now=new Date();
    const delivered=await ChatMessage.updateMany({...base,deliveredAt:null},{$set:{deliveredAt:now}},{session});
    const seen=read?await ChatMessage.updateMany({...base,readAt:null},{$set:{readAt:now}},{session}):{modifiedCount:0};
    const unread=await ChatMessage.countDocuments({conversationId:conversation._id,senderRole:opposite(role),readAt:null}).session(session);
    if(delivered.modifiedCount||seen.modifiedCount)await Conversation.updateOne({_id:conversation._id},{$set:{[`unread.${role}`]:unread},$inc:{revision:1}},{session});
    return {ok:true,unread,changed:!!(delivered.modifiedCount||seen.modifiedCount),participants:[conversation.patientUserId,conversation.providerUserId]};
  });
  if(result.changed)signalChange(result.participants);
  return {ok:result.ok,unread:result.unread,changed:result.changed};
}
// No message content in the change signal. Cross-process/Admin changes picked up from MongoDB as well.
async function revisionFor(user) {
  const [row]=await Booking.aggregate([...bookingInboxPipeline(user),{$group:{_id:null,n:{$sum:1},revision:{$sum:{$ifNull:['$conversation.revision',0]}},conversations:{$sum:{$cond:[{$ne:[{$ifNull:['$conversation._id',null]},null]},1,0]}},changed:{$max:'$updatedAt'},chatChanged:{$max:'$conversation.updatedAt'}}}]);
  return createHash('sha256').update(JSON.stringify(row||{})).digest('hex');
}
async function changes(user,since,signal) {
  if(since !== undefined && (typeof since!=='string'||! /^[a-f0-9]{64}$/.test(since)))throw httpError(400,'Invalid change cursor.','VALIDATION_ERROR');
  return waitForChange(()=>revisionFor(user),since,signal,{key:String(user._id)});
}
module.exports={ensureConversation,listConversations,unreadCount,getConversation,getByBooking,listMessages,sendMessage,markRead:(u,id,b)=>markReceipt(u,id,b,true),markDelivered:(u,id,b)=>markReceipt(u,id,b,false),changes};
