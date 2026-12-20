const express=require('express');
const {protect}=require('../middlewares/authenticate');
const {requirePermission}=require('../middlewares/authorize');
const {checkIdParam}=require('../validators/common');
const catchAsync=require('../utils/catchAsync');
const paginate=require('../utils/paginate');
const AppError=require('../utils/appError');
const ProviderApplication=require('../models/providerApplicationModel');
const Interview=require('../models/interviewModel');
const router=express.Router();
router.use(protect,requirePermission('interviews'));
router.use((req,res,next)=>{res.set('Cache-Control','private, no-store');next();});
router.param('id',checkIdParam);
const filter={status:'interview_required'};
function shape(app){return {id:app._id,status:app.status,submittedAt:app.submittedAt,providerName:app.providerId?.fullName||null};}
router.get('/',catchAsync(async(req,res)=>{
 const {page,limit,skip}=paginate(req.query);
 const [rows,total]=await Promise.all([ProviderApplication.find(filter).select('_id providerId status submittedAt').populate('providerId','fullName').sort({submittedAt:1,_id:1}).skip(skip).limit(limit).lean(),ProviderApplication.countDocuments(filter)]);
 res.json({status:'success',data:{items:rows.map(shape),page,total,limit}});
}));
router.get('/:id',catchAsync(async(req,res)=>{
 const app=await ProviderApplication.findOne({...filter,_id:req.params.id}).select('_id providerId status submittedAt').populate('providerId','fullName').lean();
 if(!app)throw new AppError('Interview application not found',404);
 const items=await Interview.find({applicationId:app._id}).select('_id interviewType scheduledAt meetingUrl location description durationMinutes status result notes rescheduleRequest').sort({scheduledAt:-1,_id:-1}).limit(50).lean();
 res.json({status:'success',data:{application:shape(app),interviews:items}});
}));
module.exports=router;
