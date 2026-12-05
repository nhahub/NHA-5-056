const express=require('express');
const mongoose=require('mongoose');
const {protect}=require('../middlewares/authenticate');
const {requirePermission}=require('../middlewares/authorize');
const catchAsync=require('../utils/catchAsync');
const router=express.Router();
router.use(protect,requirePermission('balance'));
router.get('/',catchAsync(async(req,res)=>{
 const collection=mongoose.connection.collection('simulationtransactions');
 const page=Math.max(1,Math.min(100000,parseInt(req.query.page,10)||1));const limit=25;
 const filter={};if(['payment','settlement','refund','withdrawal'].includes(req.query.kind))filter.kind=req.query.kind;
 if(['success','declined','insufficient_funds','expired_card'].includes(req.query.result))filter.result=req.query.result;
 for(const k of ['bookingId','providerId','patientUserId','_id'])if(typeof req.query[k]==='string'&&/^[a-f0-9]{24}$/i.test(req.query[k]))filter[k]=new mongoose.Types.ObjectId(req.query[k]);
 const [totals,rows,total]=await Promise.all([collection.aggregate([{$group:{_id:{kind:'$kind',result:'$result'},amount:{$sum:'$amount'},net:{$sum:'$net'},commission:{$sum:'$commission'},count:{$sum:1}}}]).toArray(),collection.find(filter,{projection:{bookingId:1,providerId:1,patientUserId:1,kind:1,result:1,amount:1,net:1,commission:1,rate:1,createdAt:1,originalPaymentId:1}}).sort({createdAt:-1,_id:-1}).skip((page-1)*limit).limit(limit).toArray(),collection.countDocuments(filter)]);
 res.json({status:'success',data:{totals,rows,total,page,limit}});
}));
module.exports=router;
