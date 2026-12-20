const catchAsync = require('../utils/catchAsync');
const adminNotificationService = require('../services/adminNotificationService');

exports.list = catchAsync(async (req, res) => {
  const data = await adminNotificationService.list(req.staff, req.query);
  res.status(200).json({ status: 'success', data });
});

exports.markRead = catchAsync(async (req, res) => {
  const notification = await adminNotificationService.markRead(req.staff, req.params.id);
  res.status(200).json({ status: 'success', data: { notification } });
});

exports.markAllRead = catchAsync(async (req, res) => {
  const result = await adminNotificationService.markAllRead(req.staff);
  res.status(200).json({ status: 'success', data: result });
});

exports.waitForChanges=catchAsync(async(req,res,next)=>{const controller=new AbortController();const close=()=>controller.abort();res.once('close',close);try{req.notificationChange=await adminNotificationService.changes(req.staff,req.query.since,controller.signal);if(!controller.signal.aborted)next();}finally{res.off('close',close);}});
exports.changes=(req,res)=>res.json({status:'success',data:req.notificationChange});
