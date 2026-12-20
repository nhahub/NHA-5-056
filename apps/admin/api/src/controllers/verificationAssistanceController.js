const service=require('../services/verificationAssistanceService');
const catchAsync=require('../utils/catchAsync');
const context=require('../utils/requestContext');
exports.list=role=>catchAsync(async(req,res)=>res.json({status:'success',data:await service.list(context(req),role,req.query.page===undefined?1:Number(req.query.page))}));
exports.act=role=>catchAsync(async(req,res)=>res.json({status:'success',data:await service.act(context(req),role,req.params.id,req.body)}));
