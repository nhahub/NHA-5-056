const mongoose = require('mongoose');
const Case = require('../models/verificationAssistanceModel');
const AuditLog = require('../models/auditLogModel');
const AppError = require('../utils/appError');
const inTransaction = require('../utils/inTransaction');
const enabled = () => process.env.VERIFICATION_ASSISTANCE_ENABLED === 'true';
const view = row => ({ reference:String(row._id),state:row.state,revision:row.revision,requestedAt:row.requestedAt });
function authorize(ctx, role) {
  const permission = role==='patient'?'patients':role==='provider'?'provider_applications':null;
  if (!permission || !ctx.staff?.hasPermission(permission)) throw new AppError('Access denied',403);
}
async function list(ctx,role,page) {
  authorize(ctx,role);
  if (!enabled()) return {enabled:false,requests:[],hasMore:false};
  if(!Number.isSafeInteger(page)||page<1||page>10000) throw new AppError('Invalid page',400);
  const rows=await Case.find({role,state:mongoose.trusted({$in:['requested','acknowledged']})}).sort({requestedAt:1,_id:1}).skip((page-1)*20).limit(21).lean();
  return {enabled:true,requests:rows.slice(0,20).map(view),hasMore:rows.length>20};
}
async function act(ctx,role,id,body={}) {
  authorize(ctx,role);
  if (!enabled()) throw new AppError('Assistance is disabled',404);
  const {action,revision}=body||{};
  if(!['acknowledge','close'].includes(action)||!Number.isSafeInteger(revision)||revision<1) throw new AppError('Invalid assistance action',400);
  const previousStatus=action==='acknowledge'?'requested':'acknowledged',status=action==='acknowledge'?'acknowledged':'closed';
  return inTransaction(async session=>{
    const row=await Case.findOneAndUpdate({_id:id,role,state:previousStatus,revision},{$set:{state:status,handledAt:new Date(),handledBy:ctx.staff._id},$inc:{revision:1}},{returnDocument:'after',session,runValidators:true});
    if(!row)throw new AppError('Assistance request changed; refresh',409);
    // Audit and case transition commit together. Never change profile, evidence or approval state.
    await AuditLog.create([{action:`verification_assistance.${action}`,actor:ctx.staff._id,target:row._id,targetModel:'VerificationAssistance',meta:{status,previousStatus,role},ip:ctx.ip,userAgent:ctx.userAgent}],{session});
    return view(row);
  });
}
module.exports={list,act};
