const Notification = require("../models/Notification");
const { shape, unreadFilter, categoryPattern } = require("../utils/notificationPolicy");
const { createHash } = require("node:crypto");
const { waitForChange } = require("../utils/chatChanges");
const { pageOf, isObjectId, httpError, readText, escapeRegex } = require("../utils/httpError");

/**
 * Send an in-app notification (best-effort, non-blocking)
 */
const sendNotification = async ({
  userId,
  role = "all",
  type,
  title,
  body,
  titleEn = null,
  bodyEn = null,
  referenceType = null,
  referenceId = null,
  eventKey = null
}, { session } = {}) => {
  const data = {
      userId,
      role,
      type,
      title,
      body,
      ...(titleEn ? { titleEn } : {}),
      ...(bodyEn ? { bodyEn } : {}),
      referenceType,
      referenceId,
      ...(eventKey ? { eventKey: `client:${userId}:${eventKey}` } : {})
  };
  if (eventKey) {
    try {
      return await Notification.findOneAndUpdate({eventKey:data.eventKey},{$setOnInsert:data},{upsert:true,returnDocument:'after',setDefaultsOnInsert:true,runValidators:true, ...(session?{session}:{})});
    } catch(error) { if(session) throw error; if(error.code===11000) return null; console.error('Notification creation failed:',error.code||error.name); return null; }
  }
  if (session) {
    const [notification] = await Notification.create([data], { session });
    return notification;
  }
  try {
    return await Notification.create(data);
  } catch (error) {
    console.error("Failed to create in-app notification:", error.message);
    return null;
  }
};

/**
 * List notifications for user
 */
const getNotifications = async (userId, queryParams = {}) => {
  const { unreadOnly, scope = 'all', category = 'all' } = queryParams;
  const { page, limit, skip } = pageOf(queryParams);
  if(!['all','unread','read'].includes(scope)) throw httpError(400,'Invalid notification filter.','VALIDATION_ERROR');
  const filter = { userId };
  if (unreadOnly === 'true' || unreadOnly === true || scope==='unread') Object.assign(filter,unreadFilter);
  else if(scope==='read') filter.$or=[{isRead:true},{readAt:{$ne:null}}];
  if(category!=='all'){ const pattern=categoryPattern(category);if(!pattern)throw httpError(400,'Invalid notification category.','VALIDATION_ERROR'); filter.type=new RegExp(pattern); }
  const search=readText(queryParams.search,'search',{max:100});
  if(search){const re=new RegExp(escapeRegex(search),'i');filter.$and=[{$or:[{title:re},{body:re},{titleEn:re},{bodyEn:re}]}];}

  const notifications = await Notification.find(filter)
    .sort({ createdAt: -1, _id: -1 })
    .skip(skip)
    .limit(limit).lean();

  const total = await Notification.countDocuments(filter);
  const unreadCount = await Notification.countDocuments({ userId, ...unreadFilter });

  return {
    notifications: notifications.map(shape),
    unreadCount,
    pagination: {
      total,
      page,
      limit,
      pages: Math.ceil(total / limit)
    }
  };
};

/**
 * Mark single notification as read
 */
const markAsRead = async (userId, notificationId) => {
  if (!isObjectId(notificationId)) throw httpError(404, "Notification not found.", "NOT_FOUND");
  const notification = await Notification.findOne({ _id: notificationId, userId });
  if (!notification) {
    const error = new Error("Notification not found.");
    error.statusCode = 404;
    throw error;
  }

  if (!notification.isRead && !notification.readAt) {notification.isRead = true;notification.readAt = new Date();await notification.save();}
  return shape(notification);
};

/**
 * Mark all notifications as read
 */
const markAllAsRead = async (userId) => {
  const now = new Date();
  await Notification.updateMany(
    { userId, ...unreadFilter },
    { $set: { isRead: true, readAt: now } }
  );
  return true;
};

async function revisionFor(userId){
  const [latest,unread,total]=await Promise.all([
    Notification.findOne({userId}).sort({updatedAt:-1,_id:-1}).select('_id updatedAt').lean(),
    Notification.countDocuments({userId,...unreadFilter}), Notification.countDocuments({userId})]);
  return createHash('sha256').update(JSON.stringify([latest,unread,total])).digest('hex');
}
async function changes(userId,since,signal){
  if(since!==undefined && (typeof since!=='string'||! /^[a-f0-9]{64}$/.test(since))) throw httpError(400,'Invalid change cursor.','VALIDATION_ERROR');
  return waitForChange(()=>revisionFor(userId),since,signal,{key:`notifications:${userId}`,interval:2500});
}
module.exports = {
  sendNotification,
  getNotifications,
  markAsRead,
  markAllAsRead,
  changes
};
