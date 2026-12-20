const mongoose = require('mongoose');
const AdminNotification = require('../models/adminNotificationModel');
const AppError = require('../utils/appError');
const pageOf = require('../utils/paginate');
const {visibility,unread,isRead}=require('../utils/adminNotificationPolicy');
const {createHash}=require('node:crypto');
const {trusted}=mongoose;
const visibleFilter=staff=>visibility(staff,trusted);
const unreadFilter=staff=>unread(staff,trusted);
function combine(...conditions){return {$and:conditions};}
exports.list = async (staff, query = {}) => {
  const {page,limit,skip}=pageOf(query);
  const scope=query.unreadOnly==='true'?'unread':query.scope||'all';
  if(!['all','unread','read'].includes(scope)) throw new AppError('Invalid notification filter',400);
  const filters=[visibleFilter(staff)];
  if(scope==='unread')filters.push(unreadFilter(staff));
  if(scope==='read')filters.push({readBy:staff._id});
  if(query.permission){if(typeof query.permission!=='string'||!/^[a-z_-]{1,40}$/.test(query.permission))throw new AppError('Invalid category',400);filters.push({permission:query.permission});}
  if(query.search){if(typeof query.search!=='string'||query.search.length>100)throw new AppError('Invalid search',400);const re=new RegExp(query.search.replace(/[.*+?^${}()|[\]\\]/g,'\\$&'),'i');filters.push({$or:[{title:re},{body:re},{titleAr:re},{bodyAr:re}]});}
  const filter=combine(...filters);
  const [notifications, unreadCount,total] = await Promise.all([
    AdminNotification.find(filter).sort({ createdAt: -1, _id: -1 }).skip(skip).limit(limit).lean(),
    AdminNotification.countDocuments(combine(visibleFilter(staff),unreadFilter(staff))),AdminNotification.countDocuments(filter),
  ]);
  return {unreadCount,pagination:{page,limit,total,pages:Math.ceil(total/limit)},notifications:notifications.map(n=>({id:n._id,type:n.type,title:n.title,titleAr:n.titleAr||n.title,body:n.body,bodyAr:n.bodyAr||n.body,permission:n.permission,entityType:n.entityType,entityId:n.entityId||null,applicationId:n.applicationId||null,link:n.link||'/notifications',isRead:isRead(n,staff),createdAt:n.createdAt}))};
};
exports.markRead=async(staff,id)=>{
 const updated=await AdminNotification.findOneAndUpdate(combine({_id:id},visibleFilter(staff)),{$addToSet:{readBy:staff._id}},{returnDocument:'after'}).lean();
 if(!updated)throw new AppError('Notification not found',404);
 return {id:updated._id,isRead:true};
};
exports.markAllRead=async staff=>{const result=await AdminNotification.updateMany(combine(visibleFilter(staff),unreadFilter(staff)),{$addToSet:{readBy:staff._id}});return {modifiedCount:result.modifiedCount||0};};
async function revision(staff){const f=visibleFilter(staff);const [latest,total,unreadCount]=await Promise.all([AdminNotification.findOne(f).sort({updatedAt:-1,_id:-1}).select('_id updatedAt').lean(),AdminNotification.countDocuments(f),AdminNotification.countDocuments(combine(f,unreadFilter(staff)))]);return createHash('sha256').update(JSON.stringify([latest,total,unreadCount])).digest('hex');}
function wait(ms,signal){return new Promise(resolve=>{let timer;const done=()=>{clearTimeout(timer);signal?.removeEventListener('abort',done);resolve();};timer=setTimeout(done,ms);signal?.addEventListener('abort',done,{once:true});if(signal?.aborted)done();});}
exports.changes=async(staff,since,signal)=>{if(since!==undefined&&(typeof since!=='string'||!/^[a-f0-9]{64}$/.test(since)))throw new AppError('Invalid change cursor',400);const end=Date.now()+15000;let value=await revision(staff);while(value===since&&Date.now()<end&&!signal?.aborted){await wait(2500,signal);if(!signal?.aborted)value=await revision(staff);}return {revision:value,changed:value!==since};};
