const notificationService = require("../services/notification.service");

/**
 * GET /api/notifications
 * Signed-in user (both roles)
 */
const listNotifications = async (req, res, next) => {
  try {
    const result = await notificationService.getNotifications(req.user.id, req.query);
    res.status(200).json({
      success: true,
      data: result.notifications,
      unreadCount: result.unreadCount,
      pagination: result.pagination
    });
  } catch (error) {
    next(error);
  }
};

/**
 * PATCH /api/notifications/:id/read
 */
const markNotificationRead = async (req, res, next) => {
  try {
    const notification = await notificationService.markAsRead(req.user.id, req.params.id);
    res.status(200).json({
      success: true,
      message: "Notification marked as read.",
      data: notification
    });
  } catch (error) {
    next(error);
  }
};

/**
 * PATCH /api/notifications/read-all
 */
const markAllNotificationsRead = async (req, res, next) => {
  try {
    await notificationService.markAllAsRead(req.user.id);
    res.status(200).json({
      success: true,
      message: "All notifications marked as read."
    });
  } catch (error) {
    next(error);
  }
};

const waitForChanges = async (req,res,next) => {const controller=new AbortController();const close=()=>controller.abort();res.once('close',close);try{req.notificationChange=await notificationService.changes(req.user.id,req.query.since,controller.signal);if(!controller.signal.aborted)next();}catch(error){if(!controller.signal.aborted)next(error);}finally{res.off('close',close);}};
const changes = (req,res)=>res.status(200).json({success:true,data:req.notificationChange});
module.exports = {
  listNotifications,
  markNotificationRead,
  markAllNotificationsRead, waitForChanges, changes
};
